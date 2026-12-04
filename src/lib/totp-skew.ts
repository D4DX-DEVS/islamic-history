import { verifySync } from "otplib";

export const TOTP_PERIOD_S = 30;

/**
 * Diagnoses CLOCK DRIFT between the authenticator device and the machine that verifies codes.
 *
 * The normal check accepts the current 30 s step ±1 step (see `checkTotp` in src/server/auth-core.ts) and that is NOT widened.
 * When a code fails that check, this probes further windows to see whether the code was valid for a time further away.
 *
 * Returns the offset in seconds of the code's clock RELATIVE TO the verifier's clock (positive = the authenticator is ahead,
 * negative = the authenticator is behind, i.e. the verifying machine's clock is fast), at 30 s granularity.
 * Returns null when no window within ±maxSteps matches (a genuinely wrong code) or the code is within the accepted window.
 *
 * SECURITY: only use the result for (a) an enrolment-time hint to the account owner, who has already proved their password, and
 * (b) operator logs. Never turn it into a login-time response: that would let an attacker learn whether a guess was "nearly right".
 */
export function findClockSkew(secret: string, code: string, nowMs: number, maxSteps = 10): number | null {
  const now = Math.floor(nowMs / 1000);
  for (let k = 2; k <= maxSteps; k++) {
    for (const sign of [-1, 1]) {
      const shift = sign * k * TOTP_PERIOD_S;
      const r = verifySync({ secret, token: code, strategy: "totp", epoch: now + shift, epochTolerance: 0 });
      if (r.valid) return shift;
    }
  }
  return null;
}
