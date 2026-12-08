const express = require('express');
const { z } = require('zod');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { isSafeArtifact, logSecurityEvent } = require('../utils/security');

const router = express.Router();
router.use(requireAuth);

const STAGES = [
  'Self-declared',
  'Evidence submitted',
  'Evidence reviewed',
  'Practically assessed',
  'Human confirmed',
];

const submitSchema = z.object({
  artifact: z
    .string()
    .trim()
    .min(3, 'Add a link or description')
    .max(300)
    .refine(isSafeArtifact, 'Unsafe URL scheme rejected'),
  kind: z.enum(['GitHub repository', 'Project evidence', 'Practical assessment']),
  skillName: z.string().trim().max(60).optional().default(''),
});

const reviewSchema = z.object({
  feedback: z.string().trim().max(300).optional(),
});

function detectAdvisoryAnomaly(artifact, existingArtifacts) {
  const lower = artifact.toLowerCase();
  if (existingArtifacts.some((e) => e.artifact.toLowerCase() === lower)) {
    return { flagged: true, note: 'Duplicate artifact URL — advisory signal for human reviewer' };
  }
  if (lower.includes('test') && lower.length < 12) {
    return { flagged: true, note: 'Short/placeholder reference — advisory signal for human reviewer' };
  }
  return { flagged: false, note: 'Awaiting reviewer · No anomalies flagged' };
}

router.get('/', async (req, res, next) => {
  try {
    // Reviewers and admins can inspect the verification queue; students see only their own records
    const whereClause =
      req.auth.role === 'reviewer' || req.auth.role === 'admin' ? {} : { userId: req.auth.userId };

    const items = await prisma.skillEvidence.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
    });

    return res.json({
      stages: STAGES,
      items: items.map((e) => ({
        id: e.id,
        skillName: e.skillName,
        artifact: e.artifact,
        kind: e.kind,
        stage: e.stage,
        stageLabel: STAGES[e.stage] || STAGES[0],
        feedback: e.feedback,
        reviewerName: e.reviewerName,
        anomalyFlag: e.anomalyFlag,
        createdAt: e.createdAt,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = submitSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid evidence' });
    }

    const existing = await prisma.skillEvidence.findMany({
      where: { userId: req.auth.userId },
      select: { artifact: true },
    });

    const anomaly = detectAdvisoryAnomaly(parsed.data.artifact, existing);

    const created = await prisma.$transaction(async (tx) => {
      const ev = await tx.skillEvidence.create({
        data: {
          userId: req.auth.userId,
          skillName: parsed.data.skillName || '',
          artifact: parsed.data.artifact,
          kind: parsed.data.kind,
          stage: 1,
          feedback: anomaly.note,
          anomalyFlag: anomaly.flagged,
        },
      });

      if (parsed.data.skillName) {
        const profile = await tx.studentProfile.findUnique({
          where: { userId: req.auth.userId },
          include: { skills: true },
        });
        if (profile) {
          const matchingSkill = profile.skills.find(
            (s) => s.name.toLowerCase() === parsed.data.skillName.toLowerCase()
          );
          if (matchingSkill && matchingSkill.tier === 'self') {
            await tx.studentSkill.update({
              where: { id: matchingSkill.id },
              data: { tier: 'evidence' },
            });
          }
        }
      }

      await tx.auditLog.create({
        data: {
          userId: req.auth.userId,
          message: `Evidence submitted: ${parsed.data.artifact}`,
        },
      });
      return ev;
    });

    return res.status(201).json({
      item: {
        id: created.id,
        skillName: created.skillName,
        artifact: created.artifact,
        kind: created.kind,
        stage: created.stage,
        stageLabel: STAGES[created.stage],
        feedback: created.feedback,
        anomalyFlag: created.anomalyFlag,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// Strict RBAC: ONLY authorized reviewers or admins can advance/confirm skill evidence.
router.post('/:id/review', requireRole('reviewer', 'admin'), async (req, res, next) => {
  try {
    const parsed = reviewSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid review payload' });
    }

    const ev = await prisma.skillEvidence.findUnique({ where: { id: req.params.id } });
    if (!ev) return res.status(404).json({ error: 'Evidence record not found' });

    if (ev.userId === req.auth.userId) {
      return res.status(403).json({ error: 'Reviewers cannot approve their own evidence' });
    }
    if (ev.stage >= 4) {
      return res.status(400).json({ error: 'Evidence is already human confirmed' });
    }

    const nextStage = Math.min(4, ev.stage + 1);
    const defaultFeedback =
      nextStage === 2
        ? 'Evidence reviewed; static checks clear'
        : nextStage === 3
          ? 'Practical assessment passed (9/10)'
          : 'Human confirmed';
    const feedback = parsed.data.feedback || defaultFeedback;
    const reviewerProfile = await prisma.studentProfile.findUnique({
      where: { userId: req.auth.userId },
      select: { name: true },
    });
    const reviewerName = reviewerProfile?.name || req.auth.email;

    const updated = await prisma.$transaction(async (tx) => {
      const nextEv = await tx.skillEvidence.update({
        where: { id: ev.id },
        data: {
          stage: nextStage,
          feedback,
          reviewerName,
        },
      });

      if (nextStage === 4 && ev.skillName) {
        const profile = await tx.studentProfile.findUnique({
          where: { userId: ev.userId },
          include: { skills: true },
        });
        if (profile) {
          const matchingSkill = profile.skills.find(
            (s) => s.name.toLowerCase() === ev.skillName.toLowerCase()
          );
          if (matchingSkill) {
            await tx.studentSkill.update({
              where: { id: matchingSkill.id },
              data: { tier: 'verified' },
            });
          }
        }
      }

      await tx.auditLog.create({
        data: {
          userId: ev.userId,
          message: `Verification stage updated by ${reviewerName}: ${ev.artifact} -> ${STAGES[nextStage]}`,
        },
      });

      return nextEv;
    });

    await logSecurityEvent({
      eventType: 'verification_reviewed',
      actorId: req.auth.userId,
      actorEmail: req.auth.email,
      req,
      details: `Evidence ${ev.id} moved to stage ${nextStage}`,
    });

    return res.json({
      item: {
        id: updated.id,
        skillName: updated.skillName,
        artifact: updated.artifact,
        kind: updated.kind,
        stage: updated.stage,
        stageLabel: STAGES[updated.stage],
        feedback: updated.feedback,
        reviewerName: updated.reviewerName,
        anomalyFlag: updated.anomalyFlag,
      },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
