// Dev helper: response time + payload for key pages on the running server (localhost = best case, no network latency).
const base = "http://localhost:3000";
const pages = ["/", "/explore", "/articles/hijra-to-madinah", "/eras/seerah", "/search?q=khalid", "/timeline", "/people/umar", "/maps/hijaz"];
for (const p of pages) {
  const times = [];
  let size = 0, enc = "";
  for (let i = 0; i < 6; i++) {
    const t0 = performance.now();
    const r = await fetch(base + p, { headers: { "accept-encoding": "gzip" } });
    const buf = await r.arrayBuffer();
    times.push(performance.now() - t0);
    if (i === 0) { size = buf.byteLength; enc = r.headers.get("content-encoding") ?? "none"; }
  }
  times.shift(); // drop cold
  times.sort((a, b) => a - b);
  console.log(p.padEnd(28), "median", Math.round(times[2]) + " ms", "| html", (size / 1024).toFixed(1) + " KB", "(" + enc + ")");
}
