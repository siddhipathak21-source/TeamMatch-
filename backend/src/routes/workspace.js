const express = require('express');
const { z } = require('zod');
const prisma = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const createTaskSchema = z.object({
  title: z.string().trim().min(1, 'Type a task name').max(160),
});

const updateTaskSchema = z.object({
  status: z.coerce.number().int().min(0).max(2),
});

router.get('/', async (req, res, next) => {
  try {
    const [tasks, teamRows, invitations] = await Promise.all([
      prisma.task.findMany({
        where: { ownerId: req.auth.userId },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.teamMember.findMany({
        where: { ownerId: req.auth.userId },
        include: { memberProfile: true },
      }),
      prisma.invitation.findMany({
        where: { toUserId: req.auth.userId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return res.json({
      tasks: tasks.map((t) => ({ id: t.id, title: t.title, status: t.status })),
      team: teamRows.map((t) => t.memberProfile.name),
      invitations: invitations.map((i) => ({
        id: i.id,
        fromName: i.fromName,
        projectName: i.projectName,
        done: i.done,
        createdAt: i.createdAt,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/tasks', async (req, res, next) => {
  try {
    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid task' });
    }

    const task = await prisma.$transaction(async (tx) => {
      const created = await tx.task.create({
        data: {
          ownerId: req.auth.userId,
          title: parsed.data.title,
          status: 0,
        },
      });
      await tx.auditLog.create({
        data: {
          userId: req.auth.userId,
          message: `Added task: ${parsed.data.title}`,
        },
      });
      return created;
    });

    return res.status(201).json({ task: { id: task.id, title: task.title, status: task.status } });
  } catch (err) {
    return next(err);
  }
});

router.patch('/tasks/:id', async (req, res, next) => {
  try {
    const parsed = updateTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Valid status (0..2) is required' });
    }

    const existing = await prisma.task.findFirst({
      where: { id: req.params.id, ownerId: req.auth.userId },
    });
    if (!existing) return res.status(404).json({ error: 'Task not found' });

    const updated = await prisma.$transaction(async (tx) => {
      const nextTask = await tx.task.update({
        where: { id: existing.id },
        data: { status: parsed.data.status },
      });
      await tx.auditLog.create({
        data: {
          userId: req.auth.userId,
          message: `Task moved: ${existing.title}`,
        },
      });
      return nextTask;
    });

    return res.json({ task: { id: updated.id, title: updated.title, status: updated.status } });
  } catch (err) {
    return next(err);
  }
});

router.delete('/tasks/:id', async (req, res, next) => {
  try {
    const existing = await prisma.task.findFirst({
      where: { id: req.params.id, ownerId: req.auth.userId },
    });
    if (!existing) return res.status(404).json({ error: 'Task not found' });

    await prisma.$transaction([
      prisma.task.delete({ where: { id: existing.id } }),
      prisma.auditLog.create({
        data: {
          userId: req.auth.userId,
          message: `Removed task: ${existing.title}`,
        },
      }),
    ]);

    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

router.post('/invitations/:id/accept', async (req, res, next) => {
  try {
    const inv = await prisma.invitation.findFirst({
      where: { id: req.params.id, toUserId: req.auth.userId },
    });
    if (!inv) return res.status(404).json({ error: 'Invitation not found' });

    await prisma.$transaction([
      prisma.invitation.update({
        where: { id: inv.id },
        data: { done: true },
      }),
      prisma.auditLog.create({
        data: {
          userId: req.auth.userId,
          message: `Accepted invitation to ${inv.projectName}`,
        },
      }),
    ]);

    return res.json({ ok: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
