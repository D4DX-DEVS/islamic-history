// Crawls internal links starting from seeds; reports non-200 and pages with 'undefined'/'[object' leakage.
const base = "http://localhost:3000";
const seen = new Map(); const queue = ["/", "/welcome", "/sign-in", "/admin", "/quizzes", "/on-this-day"];
const bad = [];
while (queue.length) {
  const p = queue.shift(); if (seen.has(p)) continue;
  const r = await fetch(base + p, { redirect: "follow" }); const html = await r.text(); seen.set(p, r.status);
  if (r.status !== 200) { bad.push([p, r.status]); continue; }
  if (/undefined|\[object Object\]|NaN/.test(html.replace(/<script[\s\S]*?<\/script>/g, ""))) bad.push([p, "LEAK: " + (html.replace(/<script[\s\S]*?<\/script>/g,"").match(/.{30}(undefined|\[object Object\]|NaN).{30}/)?.[0] ?? "?")]);
  for (const m of html.matchAll(/href="(\/[^"#?]*)(?:[?#][^"]*)?"/g)) { const h = m[1]; if (!/^\/(_next|favicon)/.test(h) && !seen.has(h)) queue.push(h); }
}
console.log("pages crawled:", seen.size); console.log("problems:", JSON.stringify(bad, null, 1));
