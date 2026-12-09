// Minimal .env reader for standalone scripts (Next.js and Prisma load .env themselves). Never overrides real environment values.
import fs from "node:fs";

export function loadDotEnv(file = ".env"): void {
  let text: string;
  try {
    text = fs.readFileSync(file, "utf8");
  } catch {
    return;
  }
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]] !== undefined) continue;
    const q = m[2].match(/^(["'])(.*?)\1/); // quoted: take exactly what is inside the quotes
    process.env[m[1]] = q ? q[2] : m[2].replace(/\s+#.*$/, "");
  }
}
