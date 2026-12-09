import { z } from "zod";
// Validates server env at first import (and at boot via src/instrumentation.ts). Optional integrations may be empty ("not configured").
// Nothing here is ever sent to the browser: none of these are NEXT_PUBLIC_ variables, so Next.js never inlines them into client code.

const SPACES_REQUIRED = ["DO_SPACES_KEY", "DO_SPACES_SECRET", "DO_SPACES_ENDPOINT", "DO_SPACES_BUCKET", "DO_SPACES_CDN_ENDPOINT"] as const;
const blank = (v: string | undefined) => !v || !v.trim();
const httpsUrl = (v: string) => { try { return new URL(v).protocol === "https:"; } catch { return false; } };

const schema = z
  .object({
    MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\/\S+$/, "MONGODB_URI must be a mongodb:// or mongodb+srv:// connection string"),
    // PostgreSQL is no longer used by the app: only by scripts/migrate-pg-to-mongo.mts and as the rollback database.
    DATABASE_URL: z.string().url().optional().or(z.literal("")),
    SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 chars"),
    APP_URL: z.string().url().default("http://localhost:3000"),
    DO_SPACES_KEY: z.string().optional(),
    DO_SPACES_SECRET: z.string().optional(),
    DO_SPACES_ENDPOINT: z.string().optional(),
    DO_SPACES_BUCKET: z.string().optional(),
    DO_SPACES_FOLDER: z.string().optional(),
    DO_SPACES_CDN_ENDPOINT: z.string().optional(),
  })
  .superRefine((e, ctx) => {
    // DigitalOcean Spaces is all-or-nothing: empty = uploads stay on local disk (development); partly filled = a startup error.
    const set = SPACES_REQUIRED.filter((k) => !blank(e[k]));
    if (set.length && set.length < SPACES_REQUIRED.length) {
      for (const k of SPACES_REQUIRED) if (blank(e[k])) ctx.addIssue({ code: "custom", path: [k], message: `${k} is required when DigitalOcean Spaces is configured` });
      return;
    }
    if (!set.length) return;
    for (const k of ["DO_SPACES_ENDPOINT", "DO_SPACES_CDN_ENDPOINT"] as const) {
      if (!httpsUrl(e[k]!.trim())) ctx.addIssue({ code: "custom", path: [k], message: `${k} must be an https:// URL` });
    }
    if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(e.DO_SPACES_BUCKET!.trim())) ctx.addIssue({ code: "custom", path: ["DO_SPACES_BUCKET"], message: "DO_SPACES_BUCKET is not a valid bucket name" });
    if (e.DO_SPACES_FOLDER && !/^[A-Za-z0-9._\-/]*$/.test(e.DO_SPACES_FOLDER.trim())) ctx.addIssue({ code: "custom", path: ["DO_SPACES_FOLDER"], message: "DO_SPACES_FOLDER may only contain letters, digits, . _ - /" });
  });

function parseEnv() {
  const r = schema.safeParse(process.env);
  if (r.success) return r.data;
  // Name the variables only; never echo their values (they may be secrets).
  const lines = r.error.issues.map((i) => `  - ${i.path.join(".") || "env"}: ${i.message}`);
  throw new Error(`Invalid server environment:\n${lines.join("\n")}`);
}
export const env = parseEnv();

export const integrations = {
  google: !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET,
  apple: !!process.env.APPLE_CLIENT_ID && !!process.env.APPLE_PRIVATE_KEY,
  sms: !!process.env.SMS_API_KEY,
  spaces: !blank(env.DO_SPACES_BUCKET),
  smtp: !!process.env.SMTP_HOST,
  push: !!process.env.VAPID_PRIVATE_KEY,
  payments: !!process.env.RAZORPAY_KEY_ID,
};
