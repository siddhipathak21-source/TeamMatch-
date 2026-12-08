/**
 * Pure unit tests for deterministic TeamMatch domain, matching, eligibility, and security helpers.
 * Runs standalone with zero database or network dependencies:
 *   npm run test:unit
 */
const assert = require('node:assert/strict');
const {
  FACTOR_NAMES,
  analyseIdea,
  calcScore,
  explainFactors,
  evaluateEligibility,
} = require('../src/utils/domain');
const { cleanText, isSafeArtifact } = require('../src/utils/security');
const { calcCompletion } = require('../src/utils/profile');
const { validateUserProfileLink } = require('../../connection/identityBridge');

// 1. Weighted matching formula & explanation
assert.equal(FACTOR_NAMES.length, 6);
const weights = [35, 20, 15, 15, 10, 5];
const factors = [90, 80, 70, 85, 60, 50];
const expected = (90 * 35 + 80 * 20 + 70 * 15 + 85 * 15 + 60 * 10 + 50 * 5) / 100;
assert.equal(calcScore(factors, weights), expected);
assert.equal(calcScore(factors, [0, 0, 0, 0, 0, 0]), 72.5, 'Zero weights fall back to sumW=1 safely');

const explanation = explainFactors(factors);
assert.ok(explanation.includes('required skill fit (90)'), 'Identifies top factor');
assert.ok(explanation.includes('commitment (85)'), 'Identifies second factor');
assert.ok(explanation.includes('learning goals (50)'), 'Identifies weakest factor');

// 2. Deterministic idea analyzer
const edTech = analyseIdea('A web dashboard that summarises lecture notes with NLP');
assert.equal(edTech.category, 'EdTech');
assert.ok(edTech.skills.includes('React'));
assert.ok(edTech.skills.includes('NLP'));

const mobility = analyseIdea('Campus carpool route matching app');
assert.equal(mobility.category, 'Mobility');
assert.ok(mobility.skills.includes('Maps'));

// 3. Rule-based placement eligibility (CGPA + skills before AI)
const eligibleStudent = {
  cgpa: 8.1,
  skills: [{ name: 'Python' }, { name: 'SQL' }],
};
const el1 = evaluateEligibility(eligibleStudent, ['Python', 'SQL'], 7.5);
assert.equal(el1.eligible, true);
assert.equal(el1.cgpaMet, true);
assert.deepEqual(el1.missing, []);

const lowCgpa = evaluateEligibility({ cgpa: 6.8, skills: [{ name: 'Python' }, { name: 'SQL' }] }, ['Python', 'SQL'], 7.5);
assert.equal(lowCgpa.eligible, false);
assert.equal(lowCgpa.cgpaMet, false);
assert.ok(lowCgpa.ruleReason.includes('CGPA below 7.5'));

const missingSkill = evaluateEligibility({ cgpa: 8.5, skills: [{ name: 'Python' }] }, ['Python', 'SQL'], 7.5);
assert.equal(missingSkill.eligible, false);
assert.equal(missingSkill.cgpaMet, true);
assert.deepEqual(missingSkill.missing, ['SQL']);

// 4. Security & sanitization checks
assert.equal(isSafeArtifact('https://github.com/aarav/notes-api'), true);
assert.equal(isSafeArtifact('SQL practical assessment'), true);
assert.equal(isSafeArtifact('javascript:alert(1)'), false);
assert.equal(isSafeArtifact('  JaVaScRiPt:alert(1)'), false);
assert.equal(isSafeArtifact('data:text/html,<script>alert(1)</script>'), false);
assert.equal(isSafeArtifact('vbscript:msgbox(1)'), false);
assert.equal(isSafeArtifact('file:///etc/passwd'), false);
assert.equal(isSafeArtifact(''), false);

assert.equal(cleanText('  Aarav\u0000\u202E Kulkarni  ', 50), 'Aarav Kulkarni');
assert.equal(cleanText('a'.repeat(100), 10), 'a'.repeat(10));

// 5. Profile completion cap
assert.equal(
  calcCompletion({ skillsCount: 10, evidenceCount: 3, consent: true, teamCount: 2 }),
  100
);
assert.equal(
  calcCompletion({ skillsCount: 0, evidenceCount: 0, consent: false, teamCount: 0 }),
  40
);

// 6. Connection identity link guard (UID & email consistency)
assert.equal(
  validateUserProfileLink({
    id: 'u1',
    email: 'siddhi@gmail.com',
    profile: { userId: 'u1', name: 'Siddhi' },
  }).ok,
  true
);
assert.equal(
  validateUserProfileLink({
    id: 'u1',
    email: 'siddhi@gmail.com',
    profile: { userId: 'u2', name: 'Aarav Kulkarni' },
  }).ok,
  false,
  'Mismatched UID between User and StudentProfile must fail validation'
);
assert.equal(
  validateUserProfileLink({
    id: 'u1',
    email: 'arnav@gmail.com',
    profile: null,
  }).ok,
  false,
  'Missing StudentProfile must fail validation instead of falling back'
);

console.log('All pure unit tests PASSED.');
