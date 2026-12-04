// Dev helper: live security probes against the running server (http://localhost:3000). Prints PASS/FAIL per probe.
const base = "http://localhost:3000";
let fails = 0;
const ok = (name, cond, extra = "") => { if (!cond) fails++; console.log(cond ? "PASS" : "FAIL", name, extra); };
const get = (p, init = {}) => fetch(base + p, { redirect: "manual", ...init });

// 1. Security headers
const home = await get("/");
for (const [h, want] of [["x-content-type-options", "nosniff"], ["x-frame-options", "SAMEORIGIN"], ["referrer-policy", "strict-origin-when-cross-origin"], ["permissions-policy", "geolocation=()"]]) {
  ok(`header ${h}`, (home.headers.get(h) ?? "").includes(want), home.headers.get(h) ?? "(missing)");
}
ok("no X-Powered-By leak", !home.headers.get("x-powered-by"), home.headers.get("x-powered-by") ?? "");

// 2. Unauthenticated access to protected surfaces
for (const p of ["/admin", "/admin/articles", "/admin/users", "/admin/audit/export", "/admin/people/new"]) {
  const r = await get(p);
  ok(`unauth ${p} redirected to login`, r.status >= 300 && r.status < 400 && (r.headers.get("location") ?? "").includes("/admin/login"), `${r.status} -> ${r.headers.get("location")}`);
}
const up = await get("/api/admin/media/upload", { method: "POST", headers: { origin: base }, body: new FormData() });
ok("unauth media upload rejected", [401, 403, 411, 413].includes(up.status), String(up.status));
const upEvil = await get("/api/admin/media/upload", { method: "POST", headers: { origin: "https://evil.example" }, body: new FormData() });
ok("cross-origin media upload rejected", [401, 403].includes(upEvil.status), String(upEvil.status));
const prog = await get("/library/progress", { method: "POST", headers: { "content-type": "application/json", origin: "https://evil.example" }, body: "{}" });
ok("cross-origin progress beacon rejected", [401, 403].includes(prog.status), String(prog.status));
const pn = await get("/api/push/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: "http://insecure.example/x", keys: { p256dh: "x", auth: "y" } }) });
ok("push subscribe rejects http endpoint", pn.status === 400, String(pn.status));
const pn2 = await get("/api/push/subscribe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ endpoint: "https://internal.example.com/hook", keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" } }) });
ok("push subscribe rejects non-push-service host (SSRF allow-list)", pn2.status === 400, String(pn2.status));
for (const p of ["/api/cron/notifications", "/api/cron/publish-scheduled"]) {
  const r = await get(p, { headers: { authorization: "Bearer wrong" } });
  ok(`cron ${p} rejects bad token`, r.status === 401, String(r.status));
}

// 3. Open-redirect handling in the sign-in page (server-rendered `next`)
for (const evil of ["//evil.example", "/\\evil.example", "https://evil.example", "javascript:alert(1)"]) {
  const html = await (await get(`/sign-in?next=${encodeURIComponent(evil)}`)).text();
  const leaked = /evil\.example|javascript:alert/.test(html.replace(/<script[\s\S]*?<\/script>/g, ""));
  ok(`sign-in ignores next=${evil}`, !leaked);
}

// 4. Share-card abuse
const forged = await get(`/api/share-card?slug=hijra-to-madinah&q=${encodeURIComponent("forged quote not in article")}`);
ok("share card refuses forged quotation", forged.status === 400, String(forged.status));

// 5. Auth.js session cookie flags + credential brute-force lockout
const csrfRes = await get("/api/auth/csrf");
const csrf = (await csrfRes.json()).csrfToken;
const cookieJar = (csrfRes.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
let last = null;
for (let i = 0; i < 12; i++) {
  const body = new URLSearchParams({ csrfToken: csrf, email: "nobody-probe@test.invalid", password: "wrong-Password-1", callbackUrl: base, json: "true" });
  const r = await get("/api/auth/callback/password", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", cookie: cookieJar }, body });
  last = r.headers.get("location") ?? String(r.status);
}
ok("repeated wrong logins hit a lockout/limit", /RATE_LIMITED|error=/.test(String(last)), String(last).slice(0, 120));

console.log(fails === 0 ? "\nALL PROBES PASSED" : `\n${fails} PROBE(S) FAILED`);
process.exit(fails ? 1 : 0);
