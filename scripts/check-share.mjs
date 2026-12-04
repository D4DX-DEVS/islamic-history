import fs from "node:fs";
const base = "http://localhost:3000";
const out = process.argv[2];
const good = "ഇത് മാതൃകാ ഉള്ളടക്കമാണ് (DEMO)";
const r = await fetch(`${base}/api/share-card?slug=hijra-to-madinah&q=${encodeURIComponent(good)}`);
console.log("valid excerpt   ->", r.status, r.headers.get("content-type"), "cache:", r.headers.get("cache-control"));
fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
for (const [label, q, slug] of [["forged quote", "ഈ വാചകം ലേഖനത്തിൽ ഇല്ല", "hijra-to-madinah"], ["too long", "x".repeat(301), "hijra-to-madinah"], ["bad slug", good, "../etc/passwd"], ["unknown slug", good, "nope-nope"], ["unpublished/demo draft", good, "demo-draft"]]) {
  const x = await fetch(`${base}/api/share-card?slug=${encodeURIComponent(slug)}&q=${encodeURIComponent(q)}`);
  console.log(label.padEnd(16), "->", x.status);
}
const sm = await (await fetch(`${base}/sitemap.xml`)).text();
console.log("sitemap urls:", (sm.match(/<loc>/g) || []).length, "| includes demo article?", sm.includes("hijra-to-madinah"));
console.log((await (await fetch(`${base}/robots.txt`)).text()).split("\n").slice(0, 10).join(" | "));
