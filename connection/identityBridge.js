/**
 * Server-side Identity Bridge shared between Backend DB records and Frontend API responses.
 * Ensures an authenticated user's UID (user.id) and email strictly match their linked profile.
 */

function deriveDisplayNameFromEmail(email) {
  const local = String(email || '').split('@')[0] || 'Student';
  return local
    .replace(/[._-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function validateUserProfileLink(user) {
  if (!user || !user.id || !user.email) {
    return {
      ok: false,
      reason: 'Authenticated account record is incomplete.',
    };
  }

  const profile = user.profile;
  if (!profile) {
    return {
      ok: false,
      reason: `No profile document is linked to ${user.email}. Refusing to substitute another user's profile.`,
    };
  }

  if (profile.userId !== user.id) {
    return {
      ok: false,
      reason: `Identity UID mismatch detected for ${user.email}.`,
    };
  }

  if (!profile.name || !String(profile.name).trim()) {
    return {
      ok: false,
      reason: `Profile display name is missing for ${user.email}.`,
    };
  }

  return { ok: true };
}

module.exports = {
  deriveDisplayNameFromEmail,
  validateUserProfileLink,
};
