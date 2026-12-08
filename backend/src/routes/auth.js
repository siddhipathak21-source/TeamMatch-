const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../db');
const { signToken, requireAuth } = require('../middleware/auth');
const { createRateLimiter } = require('../middleware/rateLimit');
const { formatProfileResponse } = require('../utils/profile');
const { logSecurityEvent } = require('../utils/security');
const {
  getSessionCookieName,
  getSessionCookieOptions,
} = require('../../../connection/corsConfig');
const {
  deriveDisplayNameFromEmail,
  validateUserProfileLink,
} = require('../../../connection/identityBridge');

const router = express.Router();
const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 15, label: 'auth' });

const signupSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
  password: z.string().min(8, 'Password needs at least 8 characters').max(128),
  studentCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{2,32}$/, 'Student ID must be 2-32 letters, numbers, - or _')
    .optional(),
  name: z.string().trim().min(1, 'Name is required').max(120).optional(),
  dept: z.string().trim().max(120).optional(),
  graduationYear: z.coerce.number().int().min(2020).max(2035).optional(),
  roles: z.string().trim().max(120).optional(),
  availability: z.string().trim().max(80).optional(),
});

const loginSchema = z.object({
  // Accepts either email or studentCode in `identifier` (or `email` for compatibility)
  identifier: z.string().trim().min(2, 'Enter your email or Student ID').max(254).optional(),
  email: z.string().trim().min(2).max(254).optional(),
  password: z.string().min(1, 'Password is required').max(128),
});

const resetRequestSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').toLowerCase(),
});

const resetPasswordSchema = z.object({
  token: z.string().trim().min(10),
  newPassword: z.string().min(8, 'Password needs at least 8 characters').max(128),
});

async function loadUserBundle(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      profile: { include: { skills: { orderBy: { createdAt: 'asc' } } } },
      auditLogs: { orderBy: { createdAt: 'desc' }, take: 10 },
    },
  });
  if (!user) return null;

  const linkCheck = validateUserProfileLink(user);
  if (!linkCheck.ok) {
    throw Object.assign(new Error(linkCheck.reason), { status: 409 });
  }

  const [appliedProjectsCount, openTasksCount, pendingInvitationsCount, evidenceCount, teamCount] =
    await Promise.all([
      prisma.projectApplication.count({ where: { applicantId: userId } }),
      prisma.task.count({ where: { ownerId: userId, status: { lt: 2 } } }),
      prisma.invitation.count({ where: { toUserId: userId, done: false } }),
      prisma.skillEvidence.count({ where: { userId } }),
      prisma.teamMember.count({ where: { ownerId: userId } }),
    ]);

  const base = formatProfileResponse(user, {
    appliedProjectsCount,
    openTasksCount,
    pendingInvitationsCount,
    evidenceCount,
    teamCount,
  });
  base.user.emailVerified = user.emailVerified;
  return base;
}

function setSessionCookie(res, token) {
  res.cookie(getSessionCookieName(), token, getSessionCookieOptions());
}

router.post('/signup', authLimiter, async (req, res, next) => {
  try {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
    }

    const { email, password, studentCode, name, dept, graduationYear, roles, availability } =
      parsed.data;

    const existingEmail = await prisma.user.findUnique({ where: { email } });
    if (existingEmail) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const normalizedCode = (
      studentCode || `TM-${graduationYear || 2027}-${crypto.randomInt(1000, 9999)}`
    ).toUpperCase();

    const existingCode = await prisma.studentProfile.findUnique({
      where: { studentCode: normalizedCode },
    });
    if (existingCode) {
      return res.status(409).json({ error: `Student ID "${normalizedCode}" is already registered` });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const verifyToken = crypto.randomBytes(24).toString('hex');
    const displayName = name || deriveDisplayNameFromEmail(email);

    // Security invariant: self-registration ALWAYS creates a student account.
    const created = await prisma.user.create({
      data: {
        email,
        passwordHash,
        role: 'student',
        emailVerified: false,
        verifyToken,
        matchingWeights: {
          create: { weightsJson: JSON.stringify([35, 20, 15, 15, 10, 5]) },
        },
        profile: {
          create: {
            studentCode: normalizedCode,
            name: displayName,
            dept: dept || 'Computer Engineering',
            graduationYear: graduationYear || 2027,
            cgpa: 8.0,
            roles: roles || 'Backend, ML',
            availability: availability || '10 hrs/week',
            consent: false,
          },
        },
        auditLogs: {
          create: { message: `Account created (${normalizedCode})` },
        },
      },
    });

    const token = signToken(created);
    setSessionCookie(res, token);
    const bundle = await loadUserBundle(created.id);
    return res.status(201).json(bundle);
  } catch (err) {
    return next(err);
  }
});

router.post('/login', authLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials' });
    }

    const rawIdentifier = (parsed.data.identifier || parsed.data.email || '').trim();
    if (!rawIdentifier) {
      return res.status(400).json({ error: 'Enter your email or Student ID' });
    }

    let user = null;
    if (rawIdentifier.includes('@')) {
      user = await prisma.user.findUnique({ where: { email: rawIdentifier.toLowerCase() } });
    } else {
      const profile = await prisma.studentProfile.findUnique({
        where: { studentCode: rawIdentifier.toUpperCase() },
        include: { user: true },
      });
      user = profile?.user || null;
    }

    if (!user) {
      await logSecurityEvent({
        eventType: 'failed_login',
        actorEmail: rawIdentifier,
        req,
        details: 'Unknown email/ID login attempt',
      });
      return res.status(401).json({ error: 'Invalid email/ID or password' });
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      await logSecurityEvent({
        eventType: 'failed_login',
        actorId: user.id,
        actorEmail: user.email,
        req,
        details: 'Invalid password login attempt',
      });
      return res.status(401).json({ error: 'Invalid email/ID or password' });
    }

    const token = signToken(user);
    setSessionCookie(res, token);
    const bundle = await loadUserBundle(user.id);
    return res.json(bundle);
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (_req, res) => {
  res.clearCookie(getSessionCookieName(), { path: '/' });
  return res.json({ ok: true });
});

// 1-click general evaluator sign-in (enabled when ENABLE_DEMO_LOGIN !== 'false')
router.post('/demo-login', async (req, res, next) => {
  try {
    if (process.env.ENABLE_DEMO_LOGIN === 'false') {
      return res.status(403).json({ error: 'Demo login is disabled in this environment' });
    }
    const requestedRole = String(req.body?.role || 'general').toLowerCase();
    const roleEmailMap = {
      general: 'demo@teammatch.edu',
      student: 'aarav@college.edu',
      recruiter: 'recruiter@campus.edu',
      reviewer: 'reviewer@campus.edu',
      admin: 'admin@campus.edu',
    };
    const email = roleEmailMap[requestedRole] || 'demo@teammatch.edu';
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(404).json({ error: 'Demo user not seeded yet. Run npm run db:seed.' });
    }
    const token = signToken(user);
    setSessionCookie(res, token);
    const bundle = await loadUserBundle(user.id);
    return res.json(bundle);
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const bundle = await loadUserBundle(req.auth.userId);
    if (!bundle) {
      return res.status(404).json({ error: 'Account not found' });
    }
    return res.json(bundle);
  } catch (err) {
    return next(err);
  }
});

router.post('/verify-email', requireAuth, async (req, res, next) => {
  try {
    const token = String(req.body?.token || '').trim();
    const user = await prisma.user.findUnique({ where: { id: req.auth.userId } });
    if (!user) return res.status(404).json({ error: 'Account not found' });
    if (user.emailVerified) return res.json({ ok: true, emailVerified: true });

    if (!token || user.verifyToken !== token) {
      return res.status(400).json({ error: 'Invalid verification token' });
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { emailVerified: true, verifyToken: null },
      }),
      prisma.auditLog.create({
        data: { userId: user.id, message: 'Email address verified' },
      }),
    ]);

    return res.json({ ok: true, emailVerified: true });
  } catch (err) {
    return next(err);
  }
});

router.post('/request-password-reset', authLimiter, async (req, res, next) => {
  try {
    const parsed = resetRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Valid email is required' });
    }
    const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
    if (user) {
      const resetToken = crypto.randomBytes(24).toString('hex');
      const resetExpires = new Date(Date.now() + 30 * 60 * 1000);
      await prisma.user.update({
        where: { id: user.id },
        data: { resetToken, resetExpires },
      });
    }
    return res.json({
      ok: true,
      message: 'If an account exists for that email, a reset link has been issued.',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/reset-password', authLimiter, async (req, res, next) => {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reset request' });
    }
    const user = await prisma.user.findFirst({
      where: {
        resetToken: parsed.data.token,
        resetExpires: { gt: new Date() },
      },
    });
    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired reset token' });
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash, resetToken: null, resetExpires: null },
      }),
      prisma.auditLog.create({
        data: { userId: user.id, message: 'Password reset completed' },
      }),
    ]);

    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = { router, loadUserBundle };
