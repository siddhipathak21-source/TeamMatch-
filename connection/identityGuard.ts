import type { UserBundle } from './types';

export class IdentityMismatchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'IdentityMismatchError';
  }
}

/**
 * Single source of truth check on every Frontend <-> Backend user payload.
 * Guarantees that the authenticated user ID & email strictly match the bound profile,
 * preventing any stale or mismatched user name/email from being displayed.
 */
export function assertBundleIdentity(bundle: UserBundle): UserBundle {
  if (!bundle?.user?.id || !bundle?.user?.email) {
    throw new IdentityMismatchError('Authenticated account details are missing. Please sign in again.');
  }

  const profile = bundle.profile;
  if (!profile) {
    throw new IdentityMismatchError(
      `No linked profile exists for ${bundle.user.email}. Cannot render another user's data.`
    );
  }

  if (profile.userId !== bundle.user.id) {
    throw new IdentityMismatchError(
      'Account UID mismatch between authentication session and profile record.'
    );
  }

  const authEmail = bundle.user.email.trim().toLowerCase();
  const profileEmail = (profile.email || '').trim().toLowerCase();
  if (!profileEmail || profileEmail !== authEmail) {
    throw new IdentityMismatchError(
      'Account email mismatch between authentication session and profile record.'
    );
  }

  if (!profile.name || !profile.name.trim()) {
    throw new IdentityMismatchError(`Profile name is missing for ${bundle.user.email}.`);
  }

  return bundle;
}
