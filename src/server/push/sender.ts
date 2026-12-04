import "server-only";
import * as webpushNs from "web-push";

// web-push is CommonJS: depending on the bundler the API is on `.default` or on the namespace itself. Resolve both.
export const webpush = ((webpushNs as unknown as { default?: typeof webpushNs }).default ?? webpushNs) as typeof webpushNs;

// Thin wrapper over web-push so the scheduler can be tested with a fake sender.
export type PushTarget = { endpoint: string; p256dh: string; auth: string };
export type PushResult = { ok: true } | { ok: false; status: number | null };
export type PushSender = (target: PushTarget, payload: string) => Promise<PushResult>;

export function isPushConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return !!env.VAPID_PUBLIC_KEY && !!env.VAPID_PRIVATE_KEY && !!env.VAPID_SUBJECT;
}

/** Real sender. Throws if VAPID is not configured (callers check isPushConfigured first). */
export function createWebPushSender(env: NodeJS.ProcessEnv = process.env): PushSender {
  if (!isPushConfigured(env)) throw new Error("VAPID keys are not configured");
  const vapid = { subject: env.VAPID_SUBJECT!, publicKey: env.VAPID_PUBLIC_KEY!, privateKey: env.VAPID_PRIVATE_KEY! };
  return async (t, payload) => {
    try {
      await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, payload, { vapidDetails: vapid, TTL: 60 * 60 * 12, timeout: 10_000 });
      return { ok: true };
    } catch (e) {
      const status = typeof (e as { statusCode?: unknown }).statusCode === "number" ? (e as { statusCode: number }).statusCode : null;
      return { ok: false, status };
    }
  };
}
