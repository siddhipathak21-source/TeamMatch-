require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function seed() {
  const passwordHash = await bcrypt.hash('demo1234', 10);

  // 0. General Evaluator / Open Demo user (for 1-click evaluation)
  const generalDemo = await prisma.user.upsert({
    where: { email: 'demo@teammatch.edu' },
    update: { emailVerified: true },
    create: {
      email: 'demo@teammatch.edu',
      passwordHash,
      role: 'student',
      emailVerified: true,
      matchingWeights: {
        create: { weightsJson: JSON.stringify([35, 20, 15, 15, 10, 5]) },
      },
      profile: {
        create: {
          studentCode: 'EVAL-2027-001',
          name: 'Demo Evaluator',
          dept: 'Computer Engineering',
          graduationYear: 2027,
          cgpa: 8.3,
          roles: 'Full-stack, ML',
          availability: '12 hrs/week',
          consent: true,
          factorScoresJson: JSON.stringify([86, 84, 80, 82, 78, 82]),
          skills: {
            create: [
              { name: 'Python', tier: 'verified' },
              { name: 'React', tier: 'evidence' },
              { name: 'SQL', tier: 'verified' },
            ],
          },
        },
      },
      auditLogs: {
        create: [{ message: 'General evaluator account ready' }],
      },
    },
  });

  // 1. Primary demo student: Aarav Kulkarni
  const aarav = await prisma.user.upsert({
    where: { email: 'aarav@college.edu' },
    update: { emailVerified: true },
    create: {
      email: 'aarav@college.edu',
      passwordHash,
      role: 'student',
      emailVerified: true,
      matchingWeights: {
        create: { weightsJson: JSON.stringify([35, 20, 15, 15, 10, 5]) },
      },
      profile: {
        create: {
          studentCode: 'TM-2027-001',
          name: 'Aarav Kulkarni',
          dept: 'Computer Engineering',
          graduationYear: 2027,
          cgpa: 8.1,
          roles: 'Backend, ML',
          availability: '10 hrs/week',
          consent: false,
          factorScoresJson: JSON.stringify([88, 82, 78, 84, 76, 80]),
          skills: {
            create: [
              { name: 'Python', tier: 'self' },
              { name: 'React', tier: 'evidence' },
              { name: 'SQL', tier: 'verified' },
            ],
          },
        },
      },
      auditLogs: {
        create: [{ message: 'Account created (demo)' }],
      },
    },
    include: { profile: true },
  });

  // 2. Peer students for matching & placement hub
  const peers = [
    {
      email: 'sneha@college.edu',
      studentCode: 'TM-2027-002',
      name: 'Sneha R.',
      dept: 'Computer Engineering',
      cgpa: 8.5,
      roles: 'Frontend',
      consent: true,
      scores: [90, 80, 70, 85, 60, 50],
      skills: [
        { name: 'React', tier: 'verified' },
        { name: 'Figma', tier: 'evidence' },
      ],
    },
    {
      email: 'kabir@college.edu',
      studentCode: 'TM-2027-003',
      name: 'Kabir S.',
      dept: 'AI & Data Science',
      cgpa: 8.2,
      roles: 'ML engineer',
      consent: true,
      scores: [85, 60, 90, 70, 80, 90],
      skills: [
        { name: 'Python', tier: 'verified' },
        { name: 'NLP', tier: 'evidence' },
      ],
    },
    {
      email: 'meera@college.edu',
      studentCode: 'TM-2027-004',
      name: 'Meera D.',
      dept: 'Design & HCI',
      cgpa: 8.0,
      roles: 'Designer',
      consent: false,
      scores: [55, 95, 80, 75, 40, 70],
      skills: [
        { name: 'Figma', tier: 'verified' },
        { name: 'Research', tier: 'evidence' },
      ],
    },
    {
      email: 'dev@college.edu',
      studentCode: 'TM-2027-005',
      name: 'Dev P.',
      dept: 'Information Technology',
      cgpa: 7.9,
      roles: 'Backend',
      consent: true,
      scores: [80, 50, 60, 90, 85, 40],
      skills: [
        { name: 'FastAPI', tier: 'verified' },
        { name: 'PostgreSQL', tier: 'verified' },
      ],
    },
    {
      email: 'isha@college.edu',
      studentCode: 'TM-2027-006',
      name: 'Isha T.',
      dept: 'Computer Engineering',
      cgpa: 7.9,
      roles: 'Full-stack',
      consent: true,
      scores: [82, 78, 74, 80, 72, 76],
      skills: [
        { name: 'Python', tier: 'verified' },
        { name: 'SQL', tier: 'verified' },
        { name: 'React', tier: 'evidence' },
      ],
    },
    {
      email: 'nikhil@college.edu',
      studentCode: 'TM-2027-007',
      name: 'Nikhil B.',
      dept: 'Electronics & CS',
      cgpa: 6.8,
      roles: 'Backend',
      consent: true,
      scores: [74, 70, 80, 72, 65, 78],
      skills: [
        { name: 'Python', tier: 'evidence' },
        { name: 'SQL', tier: 'self' },
      ],
    },
    {
      email: 'tara@college.edu',
      studentCode: 'TM-2027-008',
      name: 'Tara G.',
      dept: 'Computer Engineering',
      cgpa: 8.4,
      roles: 'Backend',
      consent: false,
      scores: [78, 72, 68, 82, 75, 70],
      skills: [{ name: 'Java', tier: 'verified' }],
    },
    {
      email: 'siddhi@gmail.com',
      studentCode: 'TM-2027-009',
      name: 'Siddhi',
      dept: 'Computer Engineering',
      cgpa: 8.7,
      roles: 'Full-stack, ML',
      consent: true,
      scores: [92, 85, 82, 88, 80, 84],
      skills: [
        { name: 'Python', tier: 'verified' },
        { name: 'React', tier: 'verified' },
      ],
    },
    {
      email: 'arnav@gmail.com',
      studentCode: 'TM-2027-010',
      name: 'Arnav',
      dept: 'Information Technology',
      cgpa: 8.4,
      roles: 'Backend, Cloud',
      consent: true,
      scores: [86, 80, 79, 85, 78, 81],
      skills: [
        { name: 'TypeScript', tier: 'evidence' },
        { name: 'SQL', tier: 'verified' },
      ],
    },
  ];

  const peerUsers = {};
  for (const p of peers) {
    peerUsers[p.email] = await prisma.user.upsert({
      where: { email: p.email },
      update: { emailVerified: true },
      create: {
        email: p.email,
        passwordHash,
        role: 'student',
        emailVerified: true,
        profile: {
          create: {
            studentCode: p.studentCode,
            name: p.name,
            dept: p.dept,
            graduationYear: 2027,
            cgpa: p.cgpa,
            roles: p.roles,
            availability: '10 hrs/week',
            consent: p.consent,
            factorScoresJson: JSON.stringify(p.scores),
            skills: { create: p.skills },
          },
        },
      },
    });
  }

  // 3. Recruiter, Reviewer & Admin accounts
  const recruiter = await prisma.user.upsert({
    where: { email: 'recruiter@campus.edu' },
    update: { emailVerified: true },
    create: {
      email: 'recruiter@campus.edu',
      passwordHash,
      role: 'recruiter',
      emailVerified: true,
      profile: {
        create: {
          name: 'Campus Recruiter',
          dept: 'Talent Acquisition',
          graduationYear: 2027,
          cgpa: 0,
          roles: 'Recruiter',
          availability: 'Hiring',
          consent: false,
        },
      },
      auditLogs: {
        create: [{ message: 'Recruiter account seeded' }],
      },
    },
  });

  await prisma.user.upsert({
    where: { email: 'reviewer@campus.edu' },
    update: { emailVerified: true },
    create: {
      email: 'reviewer@campus.edu',
      passwordHash,
      role: 'reviewer',
      emailVerified: true,
      profile: {
        create: {
          name: 'Dr. Iyer (Reviewer)',
          dept: 'Faculty Review Board',
          graduationYear: 2027,
          cgpa: 0,
          roles: 'Reviewer',
          availability: 'Reviewing',
          consent: false,
        },
      },
    },
  });

  await prisma.user.upsert({
    where: { email: 'admin@campus.edu' },
    update: { emailVerified: true },
    create: {
      email: 'admin@campus.edu',
      passwordHash,
      role: 'admin',
      emailVerified: true,
      profile: {
        create: {
          name: 'Campus Security Admin',
          dept: 'Administration',
          graduationYear: 2027,
          cgpa: 0,
          roles: 'Admin',
          availability: 'Admin',
          consent: false,
        },
      },
      auditLogs: {
        create: [{ message: 'Admin account seeded' }],
      },
    },
  });

  // 4. Seed Projects (only if none exist yet)
  const projectCount = await prisma.project.count();
  let carpoolProject = null;
  if (projectCount === 0) {
    carpoolProject = await prisma.project.create({
      data: {
        ownerId: peerUsers['sneha@college.edu'].id,
        ownerName: 'Sneha R.',
        title: 'Campus Carpool Optimiser',
        category: 'Mobility',
        description: 'Route matching and shared-commute scheduling for morning campus transit.',
        rolesJson: JSON.stringify(['Backend', 'Mobile']),
        skillsJson: JSON.stringify(['Python', 'FastAPI', 'Maps']),
      },
    });

    await prisma.project.createMany({
      data: [
        {
          ownerId: peerUsers['kabir@college.edu'].id,
          ownerName: 'Rohan M.',
          title: 'Lecture Notes Summariser',
          category: 'EdTech',
          description: 'Extractive lecture digests linked to timestamped slide anchors.',
          rolesJson: JSON.stringify(['ML', 'Frontend']),
          skillsJson: JSON.stringify(['Python', 'React', 'NLP']),
        },
        {
          ownerId: recruiter.id,
          ownerName: 'Dr. Iyer (mentor)',
          title: 'Lab Equipment Tracker',
          category: 'Operations',
          description: 'Inventory checkout, calibration reminders, and faculty sign-off log.',
          rolesJson: JSON.stringify(['Full-stack', 'Designer']),
          skillsJson: JSON.stringify(['React', 'PostgreSQL', 'Figma']),
        },
      ],
    });
  }

  // 5. Seed initial workspace tasks, invitation, evidence, jobs, mentors for Aarav & generalDemo if empty
  for (const demoUser of [aarav, generalDemo]) {
    if ((await prisma.task.count({ where: { ownerId: demoUser.id } })) === 0) {
      await prisma.task.createMany({
        data: [
          { ownerId: demoUser.id, title: 'Design database schema', status: 0 },
          { ownerId: demoUser.id, title: 'Build login flow', status: 1 },
          { ownerId: demoUser.id, title: 'Set up CI pipeline', status: 2 },
        ],
      });
    }

    if ((await prisma.invitation.count({ where: { toUserId: demoUser.id } })) === 0) {
      await prisma.invitation.create({
        data: {
          fromName: 'Sneha R.',
          fromUserId: peerUsers['sneha@college.edu'].id,
          toUserId: demoUser.id,
          projectName: 'Campus Carpool Optimiser',
          projectId: carpoolProject ? carpoolProject.id : null,
          done: false,
        },
      });
    }

    if ((await prisma.skillEvidence.count({ where: { userId: demoUser.id } })) === 0) {
      await prisma.skillEvidence.createMany({
        data: [
          {
            userId: demoUser.id,
            skillName: 'React',
            artifact: 'https://github.com/teammatch-demo/notes-api',
            kind: 'GitHub repository',
            stage: 1,
            feedback: 'Awaiting reviewer',
            anomalyFlag: false,
          },
          {
            userId: demoUser.id,
            skillName: 'SQL',
            artifact: 'SQL practical assessment',
            kind: 'Assessment',
            stage: 3,
            feedback: 'Passed 8/10; reviewer: Prof. Mehta',
            reviewerName: 'Prof. Mehta',
            anomalyFlag: false,
          },
        ],
      });
    }
  }

  if ((await prisma.jobListing.count()) === 0) {
    await prisma.jobListing.create({
      data: {
        recruiterId: recruiter.id,
        title: 'Backend Intern',
        skillsJson: JSON.stringify(['Python', 'SQL']),
        minCgpa: 7.5,
      },
    });
  }

  const mentors = [
    { name: 'Dr. Iyer', expertise: 'Databases, systems' },
    { name: 'Ms. Banerjee (alumna)', expertise: 'Product, interviews' },
  ];
  for (const m of mentors) {
    await prisma.mentor.upsert({
      where: { name: m.name },
      update: {},
      create: m,
    });
  }

  console.log('Seed completed successfully.');
}

if (require.main === module) {
  seed()
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = { seed };
