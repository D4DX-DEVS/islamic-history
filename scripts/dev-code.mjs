// DEV ONLY helper for manual/E2E testing: prints the current TOTP for a seeded CMS user from the scratch secrets file.
import fs from "node:fs";
import { generateSync } from "otplib";
const [, , who, file] = process.argv;
const secrets = JSON.parse(fs.readFileSync(file, "utf8"));
console.log(generateSync({ secret: secrets[who], strategy: "totp" }));
