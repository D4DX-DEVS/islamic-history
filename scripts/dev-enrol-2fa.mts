// DEV ONLY: enrols TOTP for the seeded local CMS users and prints the secrets (so tests can generate codes). Never run in production.
import { PrismaClient } from "@prisma/client";
import { beginTotpEnrollment, confirmTotpEnrollment, currentTotp } from "../src/server/auth-core";

if (process.env.NODE_ENV === "production") throw new Error("dev only");
const db = new PrismaClient();
const out: Record<string, string> = {};
for (const who of process.argv[2] ? [process.argv[2]] : ["editor", "reviewer", "publisher", "translator"]) { // optional argv[2] = one account
  const email = `${who}@local.test`;
  const pw = process.env.SEED_SUPER_ADMIN_PASSWORD;
  if (!pw) throw new Error("SEED_SUPER_ADMIN_PASSWORD is not set");
  const ip = `dev-enrol-${who}`;
  const b = await beginTotpEnrollment({ email, password: pw, ip });
  if (!b.ok) { console.error(who, b.code); continue; }
  const c = await confirmTotpEnrollment({ email, password: pw, code: currentTotp(b.secret), ip });
  if (!c.ok) { console.error(who, c.code); continue; }
  out[who] = b.secret;
}
await db.$disconnect();
console.log(JSON.stringify(out));
