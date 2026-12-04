// Smoke check of the running app's /search (dev helper).
const base = "http://localhost:3000";
const queries = ["khalid", "kalid", "khaalid", "ഖാലിദ്", "Usman", "uthmaan", "ഉസ്മാൻ", "عثمان", "umar", "ഉമർ", "1 AH to 11 AH", "1498", "zzzqqq"];
for (const q of queries) {
  const t0 = performance.now();
  const html = await (await fetch(`${base}/search?q=${encodeURIComponent(q)}`)).text();
  const ms = Math.round(performance.now() - t0);
  const body = html.replace(/<script[\s\S]*?<\/script>/g, " ");
  const hits = [...new Set([...body.matchAll(/href="\/(people|events|articles|places|glossary)[\/#]?([^"]*)"/g)].map((m) => `${m[1]}/${m[2]}`))].filter((x) => !x.endsWith("/")).slice(0, 5);
  const banner = /Showing events from[^<]*/.exec(body)?.[0] ?? /ഇവന്റുകൾ[^<]{0,60}|സംഭവങ്ങൾ[^<]{0,60}/.exec(body)?.[0] ?? "";
  console.log(q.padEnd(16), String(ms).padStart(5) + " ms |", hits.join(", ") || "(none)", banner ? "| " + banner.slice(0, 60) : "");
}
