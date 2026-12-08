require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const prisma = require('./db');
const { router: authRouter } = require('./routes/auth');
const profileRouter = require('./routes/profile');
const projectsRouter = require('./routes/projects');
const matchesRouter = require('./routes/matches');
const workspaceRouter = require('./routes/workspace');
const verificationRouter = require('./routes/verification');
const placementRouter = require('./routes/placement');
const portfolioRouter = require('./routes/portfolio');
const adminRouter = require('./routes/admin');
const { seed } = require('../prisma/seed');
const { buildCorsOptions } = require('../../connection/corsConfig');

const app = express();
const PORT = Number(process.env.PORT || 4000);

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(helmet());
app.use(cors(buildCorsOptions()));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Prevent caching of sensitive authenticated API payloads
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, service: 'teammatch-api', version: '1.0.0' });
  } catch (err) {
    res.status(500).json({ ok: false, error: 'Database unavailable' });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/profile', profileRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/matches', matchesRouter);
app.use('/api/workspace', workspaceRouter);
app.use('/api/verification', verificationRouter);
app.use('/api/placement', placementRouter);
app.use('/api', portfolioRouter);
app.use('/api/admin', adminRouter);

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload too large' });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Malformed JSON body' });
  }
  console.error('[API Error]', err.message);
  return res.status(err.status || 500).json({
    error: err.status && err.status < 500 ? err.message : 'Internal server error',
  });
});

let server = null;

async function ensureSeededAndStart() {
  try {
    const userCount = await prisma.user.count();
    if (userCount === 0) {
      console.log('Empty database detected — seeding general evaluator and demo data...');
      await seed();
    }
  } catch (err) {
    console.warn('Startup auto-seed skipped:', err.message);
  }

  server = app.listen(PORT, () => {
    console.log(`TeamMatch API listening on http://localhost:${PORT}`);
  });
}

async function shutdown(signal) {
  console.log(`\n${signal} received — shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await prisma.$disconnect();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

if (require.main === module) {
  ensureSeededAndStart();
}

module.exports = { app, ensureSeededAndStart };
