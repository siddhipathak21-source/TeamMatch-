const express = require('express');
const { z } = require('zod');
const prisma = require('../db');
const { requireAuth, requireRole } = require('../middleware/auth');
const { evaluateEligibility } = require('../utils/domain');

const router = express.Router();
router.use(requireAuth);

const createJobSchema = z.object({
  title: z.string().trim().min(1, 'Add a job title').max(140),
  skills: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  minCgpa: z.coerce.number().min(0).max(10).default(7.0),
});

router.get('/opportunities', async (req, res, next) => {
  try {
    const [profile, jobs] = await Promise.all([
      prisma.studentProfile.findUnique({
        where: { userId: req.auth.userId },
        include: { skills: true },
      }),
      prisma.jobListing.findMany({ orderBy: { createdAt: 'desc' } }),
    ]);

    const mapped = jobs.map((j) => {
      let skills = [];
      try {
        skills = JSON.parse(j.skillsJson || '[]');
      } catch {
        skills = [];
      }
      const check = profile
        ? evaluateEligibility(profile, skills, j.minCgpa)
        : {
            eligible: false,
            cgpaMet: false,
            matched: [],
            missing: skills,
            ruleReason: 'No student profile',
          };

      return {
        id: j.id,
        title: j.title,
        skills,
        minCgpa: j.minCgpa,
        consent: Boolean(profile?.consent),
        ...check,
      };
    });

    return res.json({ opportunities: mapped });
  } catch (err) {
    return next(err);
  }
});

// Strict RBAC: Recruiter placement hub only accessible to recruiter or admin
router.get('/hub', requireRole('recruiter', 'admin'), async (req, res, next) => {
  try {
    const [jobs, allStudents] = await Promise.all([
      prisma.jobListing.findMany({
        orderBy: { createdAt: 'desc' },
        include: { shortlists: true },
      }),
      prisma.studentProfile.findMany({
        where: { user: { role: 'student' } },
        include: { skills: true },
      }),
    ]);

    // STRICT PRIVACY RULE: Recruiters ONLY see students who explicitly gave consent.
    const consentedStudents = allStudents.filter((s) => s.consent === true);
    const hiddenCount = allStudents.length - consentedStudents.length;

    const job = jobs[0] || null;
    let jobSkills = [];
    if (job) {
      try {
        jobSkills = JSON.parse(job.skillsJson || '[]');
      } catch {
        jobSkills = [];
      }
    }

    const shortlistSet = new Set((job?.shortlists || []).map((s) => s.studentId));

    const candidates = job
      ? consentedStudents.map((s) => {
          const check = evaluateEligibility(s, jobSkills, job.minCgpa);
          return {
            studentId: s.id,
            name: s.name,
            dept: s.dept,
            cgpa: s.cgpa,
            skills: s.skills.map((sk) => sk.name),
            shortlisted: shortlistSet.has(s.id),
            ...check,
          };
        })
      : [];

    return res.json({
      jobs: jobs.map((j) => {
        let sk = [];
        try {
          sk = JSON.parse(j.skillsJson || '[]');
        } catch {
          sk = [];
        }
        return {
          id: j.id,
          title: j.title,
          skills: sk,
          minCgpa: j.minCgpa,
          shortlistCount: j.shortlists.length,
        };
      }),
      activeJob: job
        ? {
            id: job.id,
            title: job.title,
            skills: jobSkills,
            minCgpa: job.minCgpa,
          }
        : null,
      candidates,
      hiddenCount,
      consentedCount: consentedStudents.length,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/jobs', requireRole('recruiter', 'admin'), async (req, res, next) => {
  try {
    const parsed = createJobSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid job' });
    }

    const created = await prisma.$transaction(async (tx) => {
      const job = await tx.jobListing.create({
        data: {
          recruiterId: req.auth.userId,
          title: parsed.data.title,
          skillsJson: JSON.stringify(parsed.data.skills),
          minCgpa: parsed.data.minCgpa,
        },
      });
      await tx.auditLog.create({
        data: {
          userId: req.auth.userId,
          message: `Job created: ${parsed.data.title}`,
        },
      });
      return job;
    });

    return res.status(201).json({ job: created });
  } catch (err) {
    return next(err);
  }
});

router.post('/jobs/:jobId/shortlist', requireRole('recruiter', 'admin'), async (req, res, next) => {
  try {
    const studentId = String(req.body?.studentId || '');
    if (!studentId) return res.status(400).json({ error: 'studentId is required' });

    const [job, student] = await Promise.all([
      prisma.jobListing.findUnique({ where: { id: req.params.jobId } }),
      prisma.studentProfile.findUnique({
        where: { id: studentId },
        include: { skills: true },
      }),
    ]);

    if (!job || !student) {
      return res.status(404).json({ error: 'Job or student not found' });
    }

    if (!student.consent) {
      return res.status(403).json({ error: 'Student has not granted recruiter consent' });
    }
    let jobSkills = [];
    try {
      jobSkills = JSON.parse(job.skillsJson || '[]');
    } catch {
      jobSkills = [];
    }
    const check = evaluateEligibility(student, jobSkills, job.minCgpa);
    if (!check.cgpaMet) {
      return res.status(400).json({ error: `Student does not meet minimum CGPA ${job.minCgpa}` });
    }

    const existing = await prisma.jobShortlist.findUnique({
      where: { jobId_studentId: { jobId: job.id, studentId: student.id } },
    });

    if (existing) {
      await prisma.jobShortlist.delete({ where: { id: existing.id } });
      return res.json({ shortlisted: false });
    }

    await prisma.$transaction([
      prisma.jobShortlist.create({
        data: { jobId: job.id, studentId: student.id },
      }),
      prisma.auditLog.create({
        data: {
          userId: req.auth.userId,
          message: `Shortlisted ${student.name} for ${job.title}`,
        },
      }),
    ]);

    return res.json({ shortlisted: true });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
