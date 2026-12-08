const FACTOR_NAMES = [
  'Required skill fit',
  'Project interest',
  'Availability',
  'Commitment',
  'Relevant experience',
  'Learning goals',
];

function analyseIdea(text) {
  const t = String(text || '').toLowerCase();
  const keywords = {
    Python: ['python', 'ml', 'data', 'ai', 'api', 'backend'],
    React: ['web', 'app', 'dashboard', 'ui', 'frontend'],
    NLP: ['text', 'notes', 'language', 'chat', 'summary', 'summarise', 'summarize'],
    PostgreSQL: ['database', 'track', 'store', 'inventory', 'sql'],
    Figma: ['design', 'ux', 'prototype', 'figma'],
    Maps: ['map', 'route', 'location', 'ride', 'carpool'],
  };
  const skills = Object.keys(keywords).filter((k) => keywords[k].some((w) => t.includes(w)));
  if (!skills.length) skills.push('Python');
  const size = Math.min(5, 2 + Math.ceil(skills.length / 2));
  const category = /learn|study|lecture|notes/.test(t)
    ? 'EdTech'
    : /ride|route|campus|carpool/.test(t)
      ? 'Mobility'
      : 'General';
  const roles = [
    ...new Set(
      skills.map((s) =>
        s === 'Figma'
          ? 'Designer'
          : s === 'React'
            ? 'Frontend'
            : s === 'Python' || s === 'NLP'
              ? 'ML/Backend'
              : 'Backend'
      )
    ),
  ];
  return {
    category,
    roles,
    skills,
    size,
    duration: `${size * 3} weeks`,
    hours: `${6 + size} hrs/week`,
  };
}

function calcScore(factors, weights) {
  const sumW = weights.reduce((a, b) => a + b, 0) || 1;
  return factors.reduce((acc, v, idx) => acc + v * weights[idx], 0) / sumW;
}

function explainFactors(factors) {
  const ranked = factors.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v);
  const hi1 = ranked[0];
  const hi2 = ranked[1];
  const lo = ranked[ranked.length - 1];
  return `Strongest on ${FACTOR_NAMES[hi1.i].toLowerCase()} (${hi1.v}) and ${FACTOR_NAMES[hi2.i].toLowerCase()} (${hi2.v}). Weakest: ${FACTOR_NAMES[lo.i].toLowerCase()} (${lo.v}).`;
}

function evaluateEligibility(studentProfile, requiredSkills, minCgpa) {
  const owned = new Set((studentProfile.skills || []).map((s) => s.name.toLowerCase()));
  const matched = requiredSkills.filter((s) => owned.has(s.toLowerCase()));
  const missing = requiredSkills.filter((s) => !owned.has(s.toLowerCase()));
  const cgpaMet = Number(studentProfile.cgpa) >= Number(minCgpa);
  const eligible = cgpaMet && missing.length === 0;

  const ruleReason = !cgpaMet
    ? `Not eligible: CGPA below ${minCgpa}`
    : missing.length > 0
      ? `CGPA rule met; missing ${missing.join(', ')}`
      : 'Eligible (CGPA & skill rules met)';

  const fitSuggestion =
    matched.length > 0
      ? `Matches ${matched.join(', ')}${missing.length ? `; missing ${missing.join(', ')}` : ''}.`
      : 'No required skills matched.';

  return { eligible, cgpaMet, matched, missing, ruleReason, fitSuggestion };
}

module.exports = {
  FACTOR_NAMES,
  analyseIdea,
  calcScore,
  explainFactors,
  evaluateEligibility,
};
