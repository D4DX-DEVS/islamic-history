// Dev helper: every script/style/image/font/link asset referenced by key pages must return 200.
const base = "http://localhost:3000";
const pages = ["/", "/explore", "/articles/hijra-to-madinah", "/eras/seerah", "/people/umar", "/maps/hijaz", "/quizzes/hijra-quiz", "/sign-in", "/library", "/admin/login"];
const seen = new Set();
for (const p of pages) {
  const html = await (await fetch(base + p)).text();
  for (const m of html.matchAll(/(?:src|href)="(\/[^"#?]*\.(?:js|css|png|jpg|jpeg|webp|svg|woff2?|ico|json|webmanifest))(?:\?[^"]*)?"/g)) seen.add(m[1]);
  for (const m of html.matchAll(/\/_next\/static\/[A-Za-z0-9_\-/.%[\]]+\.(?:js|css|woff2?)/g)) seen.add(decodeURIComponent(m[0]));
}
let bad = 0;
for (const u of seen) {
  const r = await fetch(base + encodeURI(u));
  if (!r.ok) { bad++; console.log("BAD", r.status, u); }
}
console.log("assets checked:", seen.size, "| failing:", bad);
