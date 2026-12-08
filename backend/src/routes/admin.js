const express = require('express');
const { z } = require('zod');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { logSecurityEvent } = require('../utils/security');

const router = express.Router();
router.use(requireAuth, requireRole('admin'));

const updateRoleSchema = z.object({
  role: z.enum(['student', 'recruiter', 'reviewer', 'admin']),
});

router.get('/security-events', async (_req, res, next) => {
  try {
    const events = await prisma.securityEvent.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return res.json({ events });
  } catch (err) {
    return next(err);
  }
});

router.get('/users', async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        role: true,
        emailVerified: true,
        createdAt: true,
        profile: { select: { name: true, dept: true } },
      },
    });
    return res.json({ users });
  } catch (err) {
    return next(err);
  }
});

router.patch('/users/:id/role', async (req, res, next) => {
  try {
    const parsed = updateRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid role specified' });
    }
    if (req.params.id === req.auth.userId && parsed.data.role !== 'admin') {
      return res.status(400).json({ error: 'Admin cannot downgrade their own active role' });
    }

    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: { role: parsed.data.role },
      select: { id: true, email: true, role: true },
    });

    await logSecurityEvent({
      eventType: 'admin_role_change',
      actorId: req.auth.userId,
      actorEmail: req.auth.email,
      req,
      details: `Updated ${updated.email} role to ${updated.role}`,
    });

    return res.json({ user: updated });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
