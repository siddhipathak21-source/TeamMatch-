function calcCompletion({ skillsCount, evidenceCount, consent, teamCount }) {
  return Math.min(
    100,
    40 +
      skillsCount * 10 +
      (evidenceCount > 0 ? 15 : 0) +
      (consent ? 10 : 0) +
      (teamCount > 0 ? 5 : 0)
  );
}

function formatProfileResponse(user, counts = {}) {
  const p = user.profile;
  const skills = p ? p.skills.map((s) => ({ id: s.id, name: s.name, tier: s.tier })) : [];
  const completion = p
    ? calcCompletion({
        skillsCount: skills.length,
        evidenceCount: counts.evidenceCount ?? 0,
        consent: p.consent,
        teamCount: counts.teamCount ?? 0,
      })
    : 40;

  return {
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    profile: p
      ? {
          id: p.id,
          userId: p.userId,
          email: user.email,
          studentCode: p.studentCode || '',
          name: p.name,
          dept: p.dept,
          graduationYear: p.graduationYear,
          cgpa: p.cgpa,
          roles: p.roles,
          availability: p.availability,
          consent: p.consent,
          skills,
          completion,
        }
      : null,
    summary: {
      appliedProjectsCount: counts.appliedProjectsCount ?? 0,
      openTasksCount: counts.openTasksCount ?? 0,
      pendingInvitationsCount: counts.pendingInvitationsCount ?? 0,
      evidenceCount: counts.evidenceCount ?? 0,
    },
    auditLogs: (user.auditLogs || []).map((l) => ({
      id: l.id,
      message: l.message,
      createdAt: l.createdAt,
    })),
  };
}

module.exports = {
  calcCompletion,
  formatProfileResponse,
};
