const express = require('express');
const { z } = require('zod');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');
const { loadUserBundle } = require('./auth');
const { cleanText } = require('../utils/security');

const router = express.Router();

const updateProfileSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120).optional(),
  dept: z.string().trim().min(1, 'Department is required').max(120).optional(),
  graduationYear: z.coerce.number().int().min(2020).max(2035).optional(),
  roles: z.string().trim().max(120).optional(),
  availability: z.string().trim().max(80).optional(),
  newSkill: z.string().trim().max(60).optional(),
});

const addSkillSchema = z.object({
  name: z.string().trim().min(1, 'Skill name is required').max(60),
});

const consentSchema = z.object({
  consent: z.boolean(),
});

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const bundle = await loadUserBundle(req.auth.userId);
    if (!bundle) return res.status(404).json({ error: 'Profile not found' });
    return res.json(bundle);
  } catch (err) {
    return next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile data' });
    }

    const name = parsed.data.name !== undefined ? cleanText(parsed.data.name, 120) : undefined;
    const dept = parsed.data.dept !== undefined ? cleanText(parsed.data.dept, 120) : undefined;
    const graduationYear = parsed.data.graduationYear;
    const roles = parsed.data.roles !== undefined ? cleanText(parsed.data.roles, 120) : undefined;
    const availability =
      parsed.data.availability !== undefined ? cleanText(parsed.data.availability, 80) : undefined;
    const newSkill =
      parsed.data.newSkill !== undefined ? cleanText(parsed.data.newSkill, 60) : undefined;

    const existingProfile = await prisma.studentProfile.findUnique({
      where: { userId: req.auth.userId },
      include: { skills: true },
    });

    if (!existingProfile) {
      return res.status(404).json({ error: 'Student profile not found' });
    }

    await prisma.$transaction(async (tx) => {
      await tx.studentProfile.update({
        where: { id: existingProfile.id },
        data: {
          ...(name !== undefined ? { name } : {}),
          ...(dept !== undefined ? { dept } : {}),
          ...(graduationYear !== undefined ? { graduationYear } : {}),
          ...(roles !== undefined ? { roles } : {}),
          ...(availability !== undefined ? { availability } : {}),
        },
      });

      if (newSkill) {
        const duplicate = existingProfile.skills.some(
          (s) => s.name.toLowerCase() === newSkill.toLowerCase()
        );
        if (!duplicate) {
          await tx.studentSkill.create({
            data: {
              studentId: existingProfile.id,
              name: newSkill,
              tier: 'self',
            },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          userId: req.auth.userId,
          message: newSkill ? `Profile updated (+${newSkill})` : 'Profile updated',
        },
      });
    });

    const bundle = await loadUserBundle(req.auth.userId);
    return res.json(bundle);
  } catch (err) {
    return next(err);
  }
});

router.post('/skills', async (req, res, next) => {
  try {
    const parsed = addSkillSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid skill' });
    }

    const profile = await prisma.studentProfile.findUnique({
      where: { userId: req.auth.userId },
      include: { skills: true },
    });
    if (!profile) return res.status(404).json({ error: 'Profile not found' });

    const duplicate = profile.skills.some(
      (s) => s.name.toLowerCase() === parsed.data.name.toLowerCase()
    );
    if (duplicate) {
      return res.status(409).json({ error: 'Skill already exists on your profile' });
    }

    await prisma.$transaction([
      prisma.studentSkill.create({
        data: {
          studentId: profile.id,
          name: parsed.data.name,
          tier: 'self',
        },
      }),
      prisma.auditLog.create({
        data: {
          userId: req.auth.userId,
          message: `Added self-declared skill: ${parsed.data.name}`,
        },
      }),
    ]);

    const bundle = await loadUserBundle(req.auth.userId);
    return res.status(201).json(bundle);
  } catch (err) {
    return next(err);
  }
});

router.delete('/skills/:skillId', async (req, res, next) => {
  try {
    const profile = await prisma.studentProfile.findUnique({
      where: { userId: req.auth.userId },
    });
    if (!profile) return res.status(404).json({ error: 'Profile not found' });

    const skill = await prisma.studentSkill.findFirst({
      where: { id: req.params.skillId, studentId: profile.id },
    });
    if (!skill) return res.status(404).json({ error: 'Skill not found' });

    await prisma.$transaction([
      prisma.studentSkill.delete({ where: { id: skill.id } }),
      prisma.auditLog.create({
        data: {
          userId: req.auth.userId,
          message: `Removed skill: ${skill.name}`,
        },
      }),
    ]);

    const bundle = await loadUserBundle(req.auth.userId);
    return res.json(bundle);
  } catch (err) {
    return next(err);
  }
});

router.patch('/consent', async (req, res, next) => {
  try {
    const parsed = consentSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'consent boolean is required' });
    }

    const profile = await prisma.studentProfile.findUnique({
      where: { userId: req.auth.userId },
    });
    if (!profile) return res.status(404).json({ error: 'Profile not found' });

    await prisma.$transaction([
      prisma.studentProfile.update({
        where: { id: profile.id },
        data: { consent: parsed.data.consent },
      }),
      prisma.auditLog.create({
        data: {
          userId: req.auth.userId,
          message: `Recruiter consent ${parsed.data.consent ? 'granted' : 'revoked'}`,
        },
      }),
    ]);

    const bundle = await loadUserBundle(req.auth.userId);
    return res.json(bundle);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
