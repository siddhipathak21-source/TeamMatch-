const express = require('express');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

router.get('/mentors', async (req, res, next) => {
  try {
    const mentors = await prisma.mentor.findMany({
      include: {
        requests: {
          where: { studentId: req.auth.userId },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return res.json({
      mentors: mentors.map((m) => ({
        id: m.id,
        name: m.name,
        expertise: m.expertise,
        requested: m.requests.length > 0,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/mentors/:id/request', async (req, res, next) => {
  try {
    const mentor = await prisma.mentor.findUnique({ where: { id: req.params.id } });
    if (!mentor) return res.status(404).json({ error: 'Mentor not found' });

    const existing = await prisma.mentorshipRequest.findUnique({
      where: {
        mentorId_studentId: {
          mentorId: mentor.id,
          studentId: req.auth.userId,
        },
      },
    });
    if (existing) return res.json({ ok: true, requested: true });

    await prisma.$transaction([
      prisma.mentorshipRequest.create({
        data: {
          mentorId: mentor.id,
          studentId: req.auth.userId,
          status: 'pending',
        },
      }),
      prisma.auditLog.create({
        data: {
          userId: req.auth.userId,
          message: `Mentorship requested: ${mentor.name}`,
        },
      }),
    ]);

    return res.status(201).json({ ok: true, requested: true });
  } catch (err) {
    return next(err);
  }
});

router.get('/portfolio', async (req, res, next) => {
  try {
    const [profile, evidences, completedTasksCount] = await Promise.all([
      prisma.studentProfile.findUnique({
        where: { userId: req.auth.userId },
        include: { skills: { orderBy: { createdAt: 'asc' } } },
      }),
      prisma.skillEvidence.findMany({
        where: { userId: req.auth.userId },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.task.count({ where: { ownerId: req.auth.userId, status: 2 } }),
    ]);

    if (!profile || profile.userId !== req.auth.userId) {
      return res.status(409).json({ error: 'Profile record mismatch for authenticated user' });
    }

    const STAGES = [
      'Self-declared',
      'Evidence submitted',
      'Evidence reviewed',
      'Practically assessed',
      'Human confirmed',
    ];

    return res.json({
      profile: {
        userId: profile.userId,
        email: req.auth.email,
        name: profile.name,
        dept: profile.dept,
        graduationYear: profile.graduationYear,
        cgpa: profile.cgpa,
        consent: profile.consent,
        skills: profile.skills.map((s) => ({ id: s.id, name: s.name, tier: s.tier })),
      },
      evidences: evidences.map((e) => ({
        id: e.id,
        artifact: e.artifact,
        stage: e.stage,
        stageLabel: STAGES[e.stage] || STAGES[0],
      })),
      completedTasksCount,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
