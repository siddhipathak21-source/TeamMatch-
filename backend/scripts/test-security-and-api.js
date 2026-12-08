/**
 * TeamMatch End-to-End API & Security Test Suite
 * Run against a live local backend (default: http://localhost:4000):
 *   npm test
 */
const assert = require('node:assert/strict');

const BASE = process.env.API_URL || 'http://localhost:4000';

async function request(path, { method = 'GET', body, cookie } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const setCookie = res.headers.get('set-cookie');
  const nextCookie = setCookie ? setCookie.split(';')[0] : cookie;
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, cookie: nextCookie };
}

async function run() {
  console.log(`Running TeamMatch API & Security tests against ${BASE}...\n`);

  // 1. Health check
  const health = await request('/api/health');
  assert.equal(health.status, 200, 'Health endpoint should return 200');
  assert.equal(health.json.ok, true);
  console.log('PASS [1] Health check & DB connectivity');

  // 2. Unauthenticated access rejected (401)
  for (const protectedPath of ['/api/profile', '/api/placement/hub', '/api/admin/security-events']) {
    const r = await request(protectedPath);
    assert.equal(r.status, 401, `Guest access to ${protectedPath} must return 401`);
  }
  console.log('PASS [2] Guests blocked (401) from protected endpoints');

  // 3. General evaluator 1-click demo login works cleanly
  const demo = await request('/api/auth/demo-login', {
    method: 'POST',
    body: { role: 'general' },
  });
  assert.equal(demo.status, 200, 'General evaluator demo login should succeed');
  assert.equal(demo.json.user.email, 'demo@teammatch.edu');
  assert.equal(demo.json.profile.studentCode, 'EVAL-2027-001');
  console.log('PASS [3] General evaluator 1-click demo login works');

  // 4. New user signup with Student ID forces role='student' & supports login by email OR Student ID
  const uniq = Date.now();
  const customId = `CS-${uniq}`;
  const customEmail = `student-${uniq}@college.edu`;
  const signup = await request('/api/auth/signup', {
    method: 'POST',
    body: {
      email: customEmail,
      password: 'Password123',
      studentCode: customId,
      name: 'Test Student',
      dept: 'Computer Engineering',
      role: 'admin', // attempted privilege escalation must be ignored
    },
  });
  assert.equal(signup.status, 201, 'New student signup should return 201');
  assert.equal(signup.json.user.role, 'student', 'Self-signup must always force role=student');
  assert.equal(signup.json.profile.studentCode, customId);

  const loginById = await request('/api/auth/login', {
    method: 'POST',
    body: { identifier: customId, password: 'Password123' },
  });
  assert.equal(loginById.status, 200, 'Student must be able to sign in using Student ID');
  const studentCookie = loginById.cookie;
  console.log('PASS [4] Student signup with SQL Student ID, role=student invariant, and ID login');

  // 5. RBAC: Student cannot access Recruiter Hub or Admin Security Monitor (403)
  const hubAsStudent = await request('/api/placement/hub', { cookie: studentCookie });
  assert.equal(hubAsStudent.status, 403, 'Student must receive 403 on Recruiter Hub');

  const secAsStudent = await request('/api/admin/security-events', { cookie: studentCookie });
  assert.equal(secAsStudent.status, 403, 'Student must receive 403 on Admin Security Monitor');
  console.log('PASS [5] RBAC blocks students from Recruiter and Admin endpoints (403)');

  // 6. Skill verification: unsafe URL rejected + student cannot self-approve evidence
  const badUrl = await request('/api/verification', {
    method: 'POST',
    cookie: studentCookie,
    body: { artifact: 'javascript:alert(1)', kind: 'GitHub repository', skillName: 'React' },
  });
  assert.equal(badUrl.status, 400, 'Unsafe javascript: URL must be rejected');

  const goodEv = await request('/api/verification', {
    method: 'POST',
    cookie: studentCookie,
    body: {
      artifact: `https://github.com/test/repo-${uniq}`,
      kind: 'GitHub repository',
      skillName: 'Python',
    },
  });
  assert.equal(goodEv.status, 201);
  const evId = goodEv.json.item.id;

  const selfApprove = await request(`/api/verification/${evId}/review`, {
    method: 'POST',
    cookie: studentCookie,
    body: {},
  });
  assert.equal(selfApprove.status, 403, 'Student must NOT be able to self-approve skill evidence');
  console.log('PASS [6] Unsafe URL blocked & student self-approval blocked (403)');

  // 7. Reviewer CAN approve evidence
  const revLogin = await request('/api/auth/demo-login', {
    method: 'POST',
    body: { role: 'reviewer' },
  });
  assert.equal(revLogin.status, 200);
  const revApprove = await request(`/api/verification/${evId}/review`, {
    method: 'POST',
    cookie: revLogin.cookie,
    body: {},
  });
  assert.equal(revApprove.status, 200);
  assert.equal(revApprove.json.item.stage, 2);
  console.log('PASS [7] Reviewer advances verification stage cleanly');

  // 8. Recruiter consent gating: non-consenting students (e.g. Tara G.) are hidden
  const recLogin = await request('/api/auth/demo-login', {
    method: 'POST',
    body: { role: 'recruiter' },
  });
  assert.equal(recLogin.status, 200);
  const hub = await request('/api/placement/hub', { cookie: recLogin.cookie });
  assert.equal(hub.status, 200);
  assert.equal(
    hub.json.candidates.some((c) => c.name === 'Tara G.'),
    false,
    'Non-consenting student Tara G. must NEVER be returned to recruiter'
  );
  assert.ok(hub.json.hiddenCount >= 1, 'hiddenCount must report hidden candidates');
  console.log('PASS [8] Recruiter placement hub enforces consent=true gating');

  // 9. Projects, matching, Kanban tasks, portfolio & mentors smoke checks
  const projects = await request('/api/projects', { cookie: demo.cookie });
  assert.equal(projects.status, 200);
  assert.ok(projects.json.projects.length >= 3);

  const matches = await request('/api/matches', { cookie: demo.cookie });
  assert.equal(matches.status, 200);
  assert.ok(matches.json.candidates.length >= 1);
  assert.ok(matches.json.candidates[0].explanation.includes('Strongest on'));

  const taskRes = await request('/api/workspace/tasks', {
    method: 'POST',
    cookie: demo.cookie,
    body: { title: `Eval task ${uniq}` },
  });
  assert.equal(taskRes.status, 201);

  const mentors = await request('/api/mentors', { cookie: demo.cookie });
  assert.equal(mentors.status, 200);
  assert.ok(mentors.json.mentors.length >= 2);
  console.log('PASS [9] Projects, matching explanations, Kanban tasks & mentors pass');

  // 10. Admin can read SecurityEvent audit trail
  const adminLogin = await request('/api/auth/demo-login', {
    method: 'POST',
    body: { role: 'admin' },
  });
  assert.equal(adminLogin.status, 200);
  const secEvents = await request('/api/admin/security-events', { cookie: adminLogin.cookie });
  assert.equal(secEvents.status, 200);
  assert.ok(secEvents.json.events.length >= 1, 'Security events must be recorded on server');
  console.log('PASS [10] Admin security monitoring trail recorded events');

  // 11. Critical Identity Consistency: email <-> UID <-> display name across accounts
  const siddhiEmail = `siddhi-${uniq}@gmail.com`;
  const siddhiSignup = await request('/api/auth/signup', {
    method: 'POST',
    body: {
      email: siddhiEmail,
      password: 'Password123',
      name: 'Siddhi',
    },
  });
  assert.equal(siddhiSignup.status, 201);
  assert.equal(siddhiSignup.json.user.email, siddhiEmail);
  assert.equal(siddhiSignup.json.profile.email, siddhiEmail);
  assert.equal(siddhiSignup.json.profile.userId, siddhiSignup.json.user.id);
  assert.equal(siddhiSignup.json.profile.name, 'Siddhi');

  const siddhiMe = await request('/api/auth/me', { cookie: siddhiSignup.cookie });
  assert.equal(siddhiMe.status, 200);
  assert.equal(siddhiMe.json.user.email, siddhiEmail);
  assert.equal(siddhiMe.json.profile.name, 'Siddhi');

  // Log out as Siddhi, then sign up / log in as Arnav -> zero Siddhi state may leak
  await request('/api/auth/logout', { method: 'POST', cookie: siddhiSignup.cookie });
  const arnavEmail = `arnav-${uniq}@gmail.com`;
  const arnavSignup = await request('/api/auth/signup', {
    method: 'POST',
    body: {
      email: arnavEmail,
      password: 'Password123',
      name: 'Arnav',
    },
  });
  assert.equal(arnavSignup.status, 201);
  const arnavMe = await request('/api/auth/me', { cookie: arnavSignup.cookie });
  assert.equal(arnavMe.status, 200);
  assert.equal(arnavMe.json.user.email, arnavEmail);
  assert.equal(arnavMe.json.profile.email, arnavEmail);
  assert.equal(arnavMe.json.profile.userId, arnavMe.json.user.id);
  assert.equal(arnavMe.json.profile.name, 'Arnav');

  // Update Arnav's profile name and confirm /api/auth/me reflects the update
  const updatedArnav = await request('/api/profile', {
    method: 'PUT',
    cookie: arnavSignup.cookie,
    body: { name: 'Arnav Sharma' },
  });
  assert.equal(updatedArnav.status, 200);
  const arnavAfterUpdate = await request('/api/auth/me', { cookie: arnavSignup.cookie });
  assert.equal(arnavAfterUpdate.json.profile.name, 'Arnav Sharma');
  assert.equal(arnavAfterUpdate.json.user.email, arnavEmail);
  console.log('PASS [11] Multi-account email <-> UID <-> display name isolation & update verified');

  console.log('\nAll 11 API & Security test suites PASSED.');
}

run().catch((err) => {
  console.error('\nTEST FAILED:', err);
  process.exit(1);
});
