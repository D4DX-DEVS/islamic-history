// Web Push handlers, loaded by /sw.js via importScripts('/push-handler.js').
// Payload (JSON, small): { title, body, url, tag }. Text is already in the subscription's language (ml/en).
self.addEventListener("push", function (event) {
  var data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = {}; }
  var title = typeof data.title === "string" && data.title ? data.title.slice(0, 120) : "Islamic History";
  var options = {
    body: typeof data.body === "string" ? data.body.slice(0, 240) : "",
    tag: typeof data.tag === "string" ? data.tag.slice(0, 60) : undefined,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    data: { url: typeof data.url === "string" ? data.url : "/" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

// Same-origin PATHS only (single leading slash); anything else falls back to "/".
function safeUrl(u) {
  return typeof u === "string" && /^\/(?![\/\\])\S*$/.test(u) ? u : "/";
}

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var url = new URL(safeUrl(event.notification.data && event.notification.data.url), self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c.url === url && "focus" in c) return c.focus();
      }
      for (var j = 0; j < list.length; j++) {
        var w = list[j];
        if ("navigate" in w && "focus" in w) return w.navigate(url).then(function (x) { return x && x.focus(); });
      }
      return self.clients.openWindow(url);
    })
  );
});
