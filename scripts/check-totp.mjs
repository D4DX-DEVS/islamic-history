// Dev diagnostic: cross-checks otplib against an independent RFC 6238 implementation (Node crypto) using THROWAWAY secrets.
// Never prints or reads real user secrets.
import crypto from "node:crypto";
import { generateSecret, generateSync, verifySync, generateURI } from "otplib";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const b32decode = (s) => { let bits = ""; for (const c of s.replace(/=+$/, "")) bits += B32.indexOf(c).toString(2).padStart(5, "0"); const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(out); };
const b32encode = (buf) => { let bits = ""; for (const b of buf) bits += b.toString(2).padStart(8, "0"); let out = ""; for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5).padEnd(5, "0"), 2)]; return out; };
// RFC 6238 / RFC 4226 reference implementation (SHA-1, 6 digits, 30 s)
function refTotp(secretB32, epochSec, digits = 6, period = 30) {
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(Math.floor(epochSec / period)));
  const h = crypto.createHmac("sha1", b32decode(secretB32)).update(counter).digest();
  const o = h[h.length - 1] & 0xf;
  const code = ((h[o] & 0x7f) << 24 | h[o + 1] << 16 | h[o + 2] << 8 | h[o + 3]) % 10 ** digits;
  return String(code).padStart(digits, "0");
}
let fails = 0; const ok = (n, c, x = "") => { if (!c) fails++; console.log(c ? "PASS" : "FAIL", n, x); };

// 1. RFC 6238 Appendix B vector: secret "12345678901234567890", T=59s -> 8-digit 94287082 => 6-digit 287082
const rfcSecret = b32encode(Buffer.from("12345678901234567890"));
ok("RFC 6238 vector (reference impl)", refTotp(rfcSecret, 59) === "287082");
ok("RFC 6238 vector (otplib)", generateSync({ secret: rfcSecret, strategy: "totp", epoch: 59 }) === "287082", generateSync({ secret: rfcSecret, strategy: "totp", epoch: 59 }));

// 2. otplib == reference for random throwaway secrets at many timestamps
let mismatches = 0;
for (let i = 0; i < 200; i++) {
  const s = generateSecret(); const t = 1_700_000_000 + Math.floor(Math.random() * 1e8);
  if (generateSync({ secret: s, strategy: "totp", epoch: t }) !== refTotp(s, t)) mismatches++;
}
ok("otplib matches independent RFC 6238 implementation (200 random cases)", mismatches === 0, `mismatches=${mismatches}`);

// 3. Secret + URI properties as an authenticator app sees them
const s = generateSecret();
const uri = generateURI({ strategy: "totp", issuer: "Islamic History CMS", label: "someone@example.test", secret: s });
const p = new URL(uri);
ok("secret is valid base32, 160 bits", /^[A-Z2-7]{32}$/.test(s), `len=${s.length}`);
ok("URI secret equals generated secret", p.searchParams.get("secret") === s);
ok("URI scheme/type", p.protocol === "otpauth:" && p.hostname === "totp");
console.log("INFO  URI params present:", [...p.searchParams.keys()].join(","), "(digits/period/algorithm omitted => apps default to 6/30/SHA1)");

// 4. Drift tolerance as configured in src/server/auth-core.ts (epochTolerance: 30)
const now = Math.floor(Date.now() / 1000);
for (const [label, shift] of [["current window", 0], ["previous window (-30s)", -30], ["next window (+30s)", 30], ["two windows old (-60s)", -60], ["two windows ahead (+60s)", 60]]) {
  const tok = refTotp(s, now + shift);
  const v = verifySync({ secret: s, token: tok, strategy: "totp", epochTolerance: 30 });
  console.log(`INFO  verify ${label.padEnd(26)} -> ${v.valid ? "accepted" : "rejected"}`);
}
console.log(fails ? `\n${fails} CHECK(S) FAILED` : "\nTOTP implementation checks passed");
