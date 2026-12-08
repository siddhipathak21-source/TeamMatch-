const express = require('express');
const { z } = require('zod');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');
const { analyseIdea } = require('../utils/domain');
const { cleanText } = require('../utils/security');

const router = express.Router();
router.use(requireAuth);

const createProjectSchema = z.object({
  title: z.string().trim().min(1, 'Add a title first').max(140),
  category: z.string().trim().max(60).optional().default('General'),
  description: z.string().trim().max(1000).optional().default(''),
  roles: z.array(z.string().trim().min(1).max(60)).max(12).optional().default([]),
  skills: z.array(z.string().trim().min(1).max(60)).max(20).optional().default([]),
});

function serializeProject(p, userId) {
  let roles = [];
  let skills = [];
  try {
    roles = JSON.parse(p.rolesJson || '[]');
  } catch {
    roles = [];
  }
  try {
    skills = JSON.parse(p.skillsJson || '[]');
  } catch {
    skills = [];
  }
  return {
    id: p.id,
    title: p.title,
    category: p.category,
    description: p.description,
    ownerName: p.ownerName,
    roles,
    skills,
    applied: Array.isArray(p.applications)
      ? p.applications.some((a) => a.applicantId === userId)
      : false,
    createdAt: p.createdAt,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim();

    const projects = await prisma.project.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        applications: {
          where: { applicantId: req.auth.userId },
          select: { applicantId: true },
        },
      },
    });

    const mapped = projects
      .map((p) => serializeProject(p, req.auth.userId))
      .filter((p) => {
        const catOk = !category || p.category === category;
        const hay = `${p.title} ${p.category} ${p.ownerName} ${p.roles.join(' ')} ${p.skills.join(' ')}`.toLowerCase();
        return catOk && (!q || hay.includes(q));
      });

    return res.json({ projects: mapped });
  } catch (err) {
    return next(err);
  }
});

router.post('/analyze', (req, res) => {
  const description = String(req.body?.description || '');
  const analysis = analyseIdea(description);
  const suggestedTitle = description.trim()
    ? description.trim().split(/[.\n]/)[0].slice(0, 50)
    : 'Untitled Project';
  return res.json({ ...analysis, suggestedTitle });
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = createProjectSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid project' });
    }

    const profile = await prisma.studentProfile.findUnique({
      where: { userId: req.auth.userId },
    });
    const ownerName = profile?.name || req.auth.email;

    const created = await prisma.$transaction(async (tx) => {
      const proj = await tx.project.create({
        data: {
          ownerId: req.auth.userId,
          ownerName,
          title: cleanText(parsed.data.title, 140),
          category: cleanText(parsed.data.category || 'General', 60) || 'General',
          description: cleanText(parsed.data.description || '', 1000),
          rolesJson: JSON.stringify(parsed.data.roles.map((r) => cleanText(r, 60)).filter(Boolean)),
          skillsJson: JSON.stringify(parsed.data.skills.map((s) => cleanText(s, 60)).filter(Boolean)),
        },
        include: { applications: true },
      });
      await tx.auditLog.create({
        data: {
          userId: req.auth.userId,
          message: `Created project ${parsed.data.title}`,
        },
      });
      return proj;
    });

    return res.status(201).json({ project: serializeProject(created, req.auth.userId) });
  } catch (err) {
    return next(err);
  }
});

router.post('/:id/apply', async (req, res, next) => {
  try {
    const project = await prisma.project.findUnique({ where: { id: req.params.id } });
    if (!project) return res.status(404).json({ error: 'Project not found' });

    if (project.ownerId === req.auth.userId) {
      return res.status(400).json({ error: 'Project owners cannot apply to their own project' });
    }

    const existing = await prisma.projectApplication.findUnique({
      where: {
        projectId_applicantId: {
          projectId: project.id,
          applicantId: req.auth.userId,
        },
      },
    });
    if (existing) {
      return res.status(409).json({ error: 'Already applied to this project' });
    }

    await prisma.$transaction([
      prisma.projectApplication.create({
        data: {
          projectId: project.id,
          applicantId: req.auth.userId,
          status: 'pending',
        },
      }),
      prisma.auditLog.create({
        data: {
          userId: req.auth.userId,
          message: `Applied to ${project.title}`,
        },
      }),
    ]);

    return res.status(201).json({ ok: true, projectId: project.id });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
