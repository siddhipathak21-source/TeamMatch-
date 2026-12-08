const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const rootDir = path.resolve(__dirname, '..');
const envPath = path.join(rootDir, '.env');
const envExamplePath = path.join(rootDir, '.env.example');

if (!fs.existsSync(envPath) && fs.existsSync(envExamplePath)) {
  fs.copyFileSync(envExamplePath, envPath);
  console.log('Created backend/.env from .env.example');
}

console.log('Generating Prisma client...');
execSync('npx prisma generate', { cwd: rootDir, stdio: 'inherit' });

console.log('Pushing SQLite schema...');
execSync('npx prisma db push', { cwd: rootDir, stdio: 'inherit' });

console.log('Seeding general evaluator & role demo accounts...');
execSync('node prisma/seed.js', { cwd: rootDir, stdio: 'inherit' });

console.log('\nDemo environment ready!');
console.log('General Evaluator (1-click): demo@teammatch.edu / demo1234 (ID: EVAL-2027-001)');
console.log('Student Demo:                aarav@college.edu / demo1234 (ID: TM-2027-001)');
console.log('Recruiter Demo:              recruiter@campus.edu / demo1234');
console.log('Reviewer Demo:               reviewer@campus.edu / demo1234');
console.log('Admin Demo:                  admin@campus.edu / demo1234\n');
