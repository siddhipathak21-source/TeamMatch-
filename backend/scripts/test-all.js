/**
 * Self-contained test runner:
 * 1. Runs pure unit tests
 * 2. Spawns the Express API on an isolated port (4099), runs the full API + Security test suite, and exits cleanly.
 */
const { spawn } = require('node:child_process');
const path = require('node:path');

const backendDir = path.resolve(__dirname, '..');
const TEST_PORT = process.env.TEST_PORT || '4099';
const API_URL = `http://localhost:${TEST_PORT}`;

function runNode(scriptPath, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath], {
      cwd: backendDir,
      env: { ...process.env, ...extraEnv },
      stdio: 'inherit',
    });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${path.basename(scriptPath)} exited with code ${code}`));
    });
  });
}

async function waitForHealth(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Test API server did not become healthy in time');
}

async function main() {
  console.log('--- Step 1: Running unit tests ---');
  await runNode(path.join(__dirname, 'test-unit.js'));

  console.log('\n--- Step 2: Starting isolated API server for integration & security tests ---');
  const serverProc = spawn(process.execPath, ['src/index.js'], {
    cwd: backendDir,
    env: {
      ...process.env,
      PORT: TEST_PORT,
      ENABLE_DEMO_LOGIN: 'true',
      NODE_ENV: 'test',
    },
    stdio: 'inherit',
  });

  try {
    await waitForHealth(API_URL);
    await runNode(path.join(__dirname, 'test-security-and-api.js'), { API_URL });
    console.log('\nALL UNIT & INTEGRATION SECURITY TESTS PASSED.');
  } finally {
    serverProc.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error('\nTEST RUN FAILED:', err.message);
  process.exit(1);
});
