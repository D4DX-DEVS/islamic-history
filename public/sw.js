/* Islamic History service worker (Step 8, offline agent).
 * Plain JS, no build step. Pure helpers (classify, parseRange, rangeResponseInfo, isCacheableResponse, trimKeys,
 * cachesToDelete) are exported through `module.exports` when loaded outside a worker so unit tests can use them.
 * NEVER cached: /admin, /api, /sign-in, /sign-up, /library, /settings, auth routes, non-GET, non-200, cross-origin, opaque, redirects.
 * One cross-origin exception: media-library files delivered by the CDN ("<32 hex>[-t].<ext>" names). They are cached under their
 * canonical same-origin path /media/<name>, so a file downloaded for offline reading (always stored under /media/...) also
 * answers requests for its CDN URL.
 */
var VERSION = "v1";
var CACHE = {
  precache: "ih-precache-" + VERSION,
  static: "ih-static-" + VERSION,
  pages: "ih-pages-" + VERSION,
  images: "ih-images-" + VERSION,
  saved: "ih-saved-v1", // user-downloaded content: NOT versioned with the SW and never trimmed (only the user deletes it)
};
var LIMITS = { pages: 60, images: 120, static: 250 };
var PRECACHE = ["/offline", "/icons/icon-192.png", "/icons/icon-512.png"];
var NEVER_PREFIXES = [
  "/admin", "/api", "/sign-in", "/sign-up", "/library", "/settings", "/profile", "/welcome", "/search",
  "/auth", "/forgot", "/reset", "/verify", "/donate",
];
var AUDIO_EXT = /\.(mp3|m4a|aac|ogg|oga|opus|wav|weba)$/i;
var IMAGE_EXT = /\.(png|jpe?g|webp|avif|gif|svg)$/i;
var MEDIA_KEY = /\/([a-f0-9]{32}(-t)?\.(jpg|png|gif|webp|mp3|m4a|ogg|wav|mp4|webm))$/; // same names as STORAGE_KEY_RE in src/lib/media-types.ts

/** Canonical same-origin path (/media/<key>) of a media-library URL on any host, or null. */
function canonicalMedia(urlStr) {
  var u;
  try { u = new URL(urlStr); } catch (e) { return null; }
  var m = MEDIA_KEY.exec(u.pathname);
  return m ? "/media/" + m[1] : null;
}

function isNeverPath(path) {
  for (var i = 0; i < NEVER_PREFIXES.length; i++) {
    var p = NEVER_PREFIXES[i];
    if (path === p || path.indexOf(p + "/") === 0) return true;
  }
  return false;
}

/** Which strategy applies to a request. info: { method, mode, destination, origin } */
function classify(urlStr, info) {
  var u;
  try { u = new URL(urlStr, info.origin); } catch (e) { return "skip"; }
  if ((info.method || "GET").toUpperCase() !== "GET") return "skip";
  if (u.origin !== info.origin) {
    var c = canonicalMedia(u.href);
    if (!c) return "skip";
    if (info.destination === "audio" || AUDIO_EXT.test(c)) return "cdn-audio";
    if (info.destination === "image" || IMAGE_EXT.test(c)) return "cdn-image";
    return "skip"; // video is never cached
  }
  var path = u.pathname;
  if (isNeverPath(path)) return "skip";
  if (path.indexOf("/_next/static/") === 0 || path.indexOf("/icons/") === 0) return "static";
  if (path === "/_next/image") return "image";
  if (path.indexOf("/media/") === 0) {
    if (info.destination === "audio" || AUDIO_EXT.test(path)) return "audio";
    if (info.destination === "image" || IMAGE_EXT.test(path)) return "image";
    return "skip"; // video and other media are never cached
  }
  if (info.mode === "navigate") return "page";
  return "skip"; // RSC payloads, JSON, ...
}

/** May this response be stored for the given strategy? res: { status, type, redirected, headers: { get } } */
function isCacheableResponse(res, kind) {
  if (!res || res.status !== 200) return false;
  if (res.type !== "basic" && res.type !== "default") return false; // opaque / cors are never stored
  if (res.redirected) return false;
  var h = res.headers;
  if (h.get("content-range")) return false;
  var cc = (h.get("cache-control") || "").toLowerCase();
  if (kind === "page") {
    // Next marks every cookie-reading page "no-store"; public pages are still stored deliberately (see docs/offline.md).
    var ct = (h.get("content-type") || "").toLowerCase();
    return ct.indexOf("text/html") === 0;
  }
  if (cc.indexOf("no-store") >= 0 || cc.indexOf("private") >= 0) return false;
  return true;
}

/** Parse a single-range `Range` header against a known size (same semantics as src/lib/media-types parseRange). */
function parseRange(header, size) {
  if (!header) return { type: "none" };
  var m = /^bytes=(\d*)-(\d*)$/.exec(String(header).trim());
  if (!m) return { type: "none" }; // multi-range or garbage: serve the full body, which the spec allows
  var a = m[1], b = m[2];
  if (a === "" && b === "") return { type: "none" };
  var start, end;
  if (a === "") {
    var n = Number(b);
    if (!(n > 0)) return { type: "invalid" };
    start = Math.max(0, size - n);
    end = size - 1;
  } else {
    start = Number(a);
    end = b === "" ? size - 1 : Math.min(Number(b), size - 1);
  }
  if (size <= 0 || start >= size || start > end) return { type: "invalid" };
  return { type: "partial", start: start, end: end };
}

/** Status, headers and byte window for answering `rangeHeader` from a fully cached body of `size` bytes. */
function rangeResponseInfo(rangeHeader, size, contentType) {
  var base = { "Accept-Ranges": "bytes", "Content-Type": contentType || "application/octet-stream" };
  var r = parseRange(rangeHeader, size);
  if (r.type === "invalid") {
    base["Content-Range"] = "bytes */" + size;
    return { status: 416, headers: base, start: 0, end: -1 };
  }
  if (r.type === "partial") {
    base["Content-Range"] = "bytes " + r.start + "-" + r.end + "/" + size;
    base["Content-Length"] = String(r.end - r.start + 1);
    return { status: 206, headers: base, start: r.start, end: r.end };
  }
  base["Content-Length"] = String(size);
  return { status: 200, headers: base, start: 0, end: size - 1 };
}

/** keys are in insertion order (oldest first). Returns the ones to delete to stay within max. */
function trimKeys(keys, max) {
  return keys.length > max ? keys.slice(0, keys.length - max) : [];
}

/** Cache names owned by this app but not by this worker version (the saved cache is always kept). */
function cachesToDelete(names) {
  var keep = {};
  for (var k in CACHE) keep[CACHE[k]] = true;
  return names.filter(function (n) { return n.indexOf("ih-") === 0 && !keep[n]; });
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { VERSION: VERSION, CACHE: CACHE, LIMITS: LIMITS, PRECACHE: PRECACHE, NEVER_PREFIXES: NEVER_PREFIXES, classify: classify, canonicalMedia: canonicalMedia, isCacheableResponse: isCacheableResponse, parseRange: parseRange, rangeResponseInfo: rangeResponseInfo, trimKeys: trimKeys, cachesToDelete: cachesToDelete };
}

if (typeof self !== "undefined" && typeof self.addEventListener === "function" && typeof caches !== "undefined") {
  try { importScripts("/push-handler.js"); } catch (e) { /* push handler missing or failed: offline features keep working */ }

  var MATCH = { ignoreVary: true };

  var trim = async function (name, max) {
    var c = await caches.open(name);
    var del = trimKeys(await c.keys(), max);
    await Promise.all(del.map(function (r) { return c.delete(r); }));
  };

  var store = async function (name, request, response, max) {
    try {
      var c = await caches.open(name);
      await c.put(request, response);
      if (max) await trim(name, max);
    } catch (e) { /* quota exceeded or unusable response: skip silently */ }
  };

  var cleanUrl = function (url) { var u = new URL(url); u.hash = ""; return u.toString(); };

  self.addEventListener("install", function (event) {
    event.waitUntil(
      (async function () {
        var c = await caches.open(CACHE.precache);
        await c.add(new Request("/offline", { cache: "reload" })); // required: without it there is no offline fallback
        await Promise.all(PRECACHE.slice(1).map(function (u) { return c.add(u).catch(function () {}); }));
        await self.skipWaiting();
      })(),
    );
  });

  self.addEventListener("activate", function (event) {
    event.waitUntil(
      (async function () {
        var names = await caches.keys();
        await Promise.all(cachesToDelete(names).map(function (n) { return caches.delete(n); }));
        await self.clients.claim();
      })(),
    );
  });

  var cacheFirst = async function (request, name, max) {
    var hit = await caches.match(request, MATCH);
    if (hit) return hit;
    var res = await fetch(request);
    if (isCacheableResponse(res, "static")) store(name, request, res.clone(), max);
    return res;
  };

  var offlineFallback = async function () {
    var r = await caches.match("/offline", MATCH);
    return r || new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  };

  var pageHandler = async function (request) {
    var key = cleanUrl(request.url);
    var cached = await caches.match(key, MATCH);
    try {
      var net = fetch(request);
      // With a cached copy, give up on a stalled network after 6 s (lie-fi) and show what we have.
      var res = cached
        ? await Promise.race([net, new Promise(function (_, rej) { setTimeout(function () { rej(new Error("timeout")); }, 6000); })])
        : await net;
      if (isCacheableResponse(res, "page")) store(CACHE.pages, key, res.clone(), LIMITS.pages);
      return res;
    } catch (e) {
      return cached || (await offlineFallback());
    }
  };

  var audioHandler = async function (request) {
    var hit = await caches.match(request.url, MATCH);
    if (!hit) return fetch(request); // not downloaded: behave exactly as without a service worker
    var blob = await hit.blob();
    var info = rangeResponseInfo(request.headers.get("range"), blob.size, hit.headers.get("content-type") || blob.type);
    if (info.status === 416) return new Response(null, { status: 416, headers: info.headers });
    var body = info.status === 206 ? blob.slice(info.start, info.end + 1) : blob;
    return new Response(request.method === "HEAD" ? null : body, { status: info.status, headers: info.headers });
  };

  // Media-library audio on the CDN: play the offline copy (stored under /media/<key>) when there is one, else the CDN as usual.
  var cdnAudioHandler = async function (request) {
    var canon = new URL(canonicalMedia(request.url), self.location.origin).toString();
    var hit = await caches.match(canon, MATCH);
    if (!hit) return fetch(request);
    return audioHandler(new Request(canon, { headers: request.headers, method: request.method }));
  };

  // Media-library images on the CDN: cache-first under /media/<key>. The network copy is fetched in CORS mode so it can be stored
  // (needs the bucket's CORS rule for this site); without CORS the image is still shown, just not kept for offline use.
  var cdnImageHandler = async function (request) {
    var canon = new URL(canonicalMedia(request.url), self.location.origin).toString();
    var hit = await caches.match(canon, MATCH);
    if (hit) return hit;
    var res;
    try {
      res = await fetch(request.url, { mode: "cors", credentials: "omit" });
    } catch (e) {
      return fetch(request); // CORS not allowed (or a network error): plain request, exactly as without a service worker
    }
    var cc = (res.headers.get("cache-control") || "").toLowerCase();
    if (res.status === 200 && !res.headers.get("content-range") && cc.indexOf("no-store") < 0 && cc.indexOf("private") < 0) {
      store(CACHE.images, canon, res.clone(), LIMITS.images);
    }
    return res;
  };

  self.addEventListener("fetch", function (event) {
    var request = event.request;
    var kind = classify(request.url, { method: request.method, mode: request.mode, destination: request.destination, origin: self.location.origin });
    if (kind === "skip") return;
    if (kind === "audio") return event.respondWith(audioHandler(request));
    if (kind === "cdn-audio") return event.respondWith(cdnAudioHandler(request));
    if (kind === "cdn-image") return event.respondWith(cdnImageHandler(request));
    if (kind === "page") return event.respondWith(pageHandler(request));
    if (kind === "static") return event.respondWith(cacheFirst(request, CACHE.static, LIMITS.static));
    if (kind === "image") return event.respondWith(cacheFirst(request, CACHE.images, LIMITS.images));
  });

  self.addEventListener("message", function (event) {
    var d = event.data || {};
    if (d.type === "SKIP_WAITING") self.skipWaiting();
    if (d.type === "CLEAR_RUNTIME") {
      event.waitUntil(Promise.all([CACHE.pages, CACHE.images].map(function (n) { return caches.delete(n); })));
    }
  });

  // Background Sync only wakes the worker; the replay needs the Next.js server action, so it runs in a window.
  self.addEventListener("sync", function (event) {
    if (event.tag !== "ih-outbox") return;
    event.waitUntil(
      (async function () {
        var wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        if (!wins.length) throw new Error("no window to flush the outbox; retry later"); // rejecting makes the browser retry
        wins.forEach(function (w) { w.postMessage({ type: "FLUSH_OUTBOX" }); });
      })(),
    );
  });
}
