/** Grace so a sign-in in the same second as a password change (iat has 1 s resolution) still works. */
export const SESSION_TOLERANCE_MS = 1000;

/**
 * True when a JWT session was issued before the user's `sessionsValidAfter` instant (password change / 2FA reset).
 * `issuedAtMs` is the sign-in time in ms; when unknown the session is not treated as revoked.
 */
export function isSessionRevoked(issuedAtMs: number | undefined, sessionsValidAfter: Date | null | undefined): boolean {
  if (!sessionsValidAfter || typeof issuedAtMs !== "number" || !Number.isFinite(issuedAtMs)) return false;
  return issuedAtMs < sessionsValidAfter.getTime() - SESSION_TOLERANCE_MS;
}
