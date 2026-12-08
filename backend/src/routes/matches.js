const express = require('express');
const { z } = require('zod');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');
const { FACTOR_NAMES, calcScore, explainFactors } = require('../utils/domain');

const router = express.Router();
router.use(requireAuth);

const weightsSchema = z.object({
  weights: z.array(z.coerce.number().min(0).max(100)).length(6),
});

router.get('/', async (req, res, next) => {
  try {
    const [weightRow, myProfile, allPeers, teamRows, firstProject] = await Promise.all([
      prisma.matchingWeights.findUnique({ where: { userId: req.auth.userId } }),
      prisma.studentProfile.findUnique({
        where: { userId: req.auth.userId },
        include: { skills: true },
      }),
      prisma.studentProfile.findMany({
        where: {
          userId: { not: req.auth.userId },
          user: { role: 'student' },
        },
        include: { skills: true },
      }),
      prisma.teamMember.findMany({ where: { ownerId: req.auth.userId } }),
      prisma.project.findFirst({ orderBy: { createdAt: 'asc' } }),
    ]);

    let weights = [35, 20, 15, 15, 10, 5];
    if (weightRow?.weightsJson) {
      try {
        const parsed = JSON.parse(weightRow.weightsJson);
        if (Array.isArray(parsed) && parsed.length === 6) weights = parsed;
      } catch {
        // Keep defaults
      }
    }

    const teamSet = new Set(teamRows.map((t) => t.memberProfileId));

    const candidates = allPeers
      .map((p) => {
        let factors = [75, 75, 75, 75, 75, 75];
        try {
          const parsed = JSON.parse(p.factorScoresJson || '[]');
          if (Array.isArray(parsed) && parsed.length === 6) factors = parsed;
        } catch {
          // fallback
        }
        const score = Math.round(calcScore(factors, weights));
        return {
          profileId: p.id,
          name: p.name,
          role: p.roles,
          skills: p.skills.map((s) => s.name),
          factors,
          score,
          explanation: explainFactors(factors),
          inTeam: teamSet.has(p.id),
        };
      })
      .sort((a, b) => b.score - a.score);

    const neededSkills = ['Python', 'React', 'Figma', 'PostgreSQL', 'NLP'];
    const covered = new Set([
      ...(myProfile?.skills.map((s) => s.name) || []),
      ...candidates.filter((c) => c.inTeam).flatMap((c) => c.skills),
    ]);

    return res.json({
      projectTitle: firstProject?.title || 'Team Project',
      factorNames: FACTOR_NAMES,
      weights,
      candidates,
      coverage: {
        needed: neededSkills,
        covered: neededSkills.filter((n) => covered.has(n)),
        missing: neededSkills.filter((n) => !covered.has(n)),
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.put('/weights', async (req, res, next) => {
  try {
    const parsed = weightsSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: '6 numeric weights are required' });
    }
    await prisma.matchingWeights.upsert({
      where: { userId: req.auth.userId },
      update: { weightsJson: JSON.stringify(parsed.data.weights) },
      create: {
        userId: req.auth.userId,
        weightsJson: JSON.stringify(parsed.data.weights),
      },
    });
    return res.json({ ok: true, weights: parsed.data.weights });
  } catch (err) {
    return next(err);
  }
});

router.post('/team', async (req, res, next) => {
  try {
    const profileId = String(req.body?.profileId || '').trim();
    if (!profileId) return res.status(400).json({ error: 'profileId is required' });

    const targetProfile = await prisma.studentProfile.findUnique({
      where: { id: profileId },
      include: { user: { select: { role: true } } },
    });
    if (!targetProfile || targetProfile.user.role !== 'student') {
      return res.status(404).json({ error: 'Candidate student profile not found' });
    }
    if (targetProfile.userId === req.auth.userId) {
      return res.status(400).json({ error: 'You cannot add yourself as a teammate' });
    }

    const existing = await prisma.teamMember.findUnique({
      where: {
        ownerId_memberProfileId: {
          ownerId: req.auth.userId,
          memberProfileId: profileId,
        },
      },
    });

    if (existing) {
      await prisma.teamMember.delete({ where: { id: existing.id } });
      return res.json({ inTeam: false });
    }

    await prisma.teamMember.create({
      data: {
        ownerId: req.auth.userId,
        memberProfileId: profileId,
      },
    });
    return res.json({ inTeam: true });
  } catch (err) {
    return next(err);
  }
});

router.post('/invite', async (req, res, next) => {
  try {
    const team = await prisma.teamMember.findMany({
      where: { ownerId: req.auth.userId },
      include: { memberProfile: true },
    });
    if (!team.length) {
      return res.status(400).json({ error: 'Pick at least one teammate first' });
    }

    const myProfile = await prisma.studentProfile.findUnique({
      where: { userId: req.auth.userId },
    });
    const fromName = myProfile?.name || req.auth.email;
    const firstProj = await prisma.project.findFirst({ orderBy: { createdAt: 'asc' } });
    const projectName = firstProj?.title || 'TeamMatch Build';

    await prisma.$transaction([
      ...team.map((tm) =>
        prisma.invitation.create({
          data: {
            fromName,
            fromUserId: req.auth.userId,
            toUserId: tm.memberProfile.userId,
            projectName,
            projectId: firstProj?.id || null,
            done: false,
          },
        })
      ),
      prisma.auditLog.create({
        data: {
          userId: req.auth.userId,
          message: `Invited ${team.map((t) => t.memberProfile.name).join(', ')}`,
        },
      }),
    ]);

    return res.status(201).json({ ok: true, count: team.length });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
