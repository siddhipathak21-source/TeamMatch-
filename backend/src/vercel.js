const prisma = require('./db');
const { app } = require('./index');
const { seed } = require('../prisma/seed');

let seedPromise = null;

async function ensureSeededOnce() {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const count = await prisma.user.count();
        if (count === 0) {
          await seed();
        }
      } catch (err) {
        console.warn('Serverless auto-seed skipped:', err.message);
      }
    })();
  }
  return seedPromise;
}

module.exports = async function handler(req, res) {
  await ensureSeededOnce();
  return app(req, res);
};
