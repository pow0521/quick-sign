// Quick Sign offline cache: app files first from cache, everything else (fonts) cached on first use
const CACHE = "quicksign-v2", SHARED = "quicksign-shared";
const CORE = ["./", "index.html", "manifest.webmanifest", "pdf.min.js", "pdf.worker.min.js", "pdf-lib.min.js",
  "icon-192.png", "icon-512.png", "maskable-512.png", "favicon-64.png", "apple-touch-icon.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== SHARED).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const u0 = new URL(e.request.url);
  // Android share sheet ("Share" / "Open with" in LINE etc.) → POST ./share-target with the PDF
  if (e.request.method === "POST" && u0.pathname.endsWith("/share-target")) {
    e.respondWith((async () => {
      try {
        const form = await e.request.formData(), f = form.getAll("file").find(x => x && x.size);
        if (f) {
          const c = await caches.open(SHARED);
          await c.put("shared.pdf", new Response(f, { headers: { "Content-Type": "application/pdf", "X-Name": encodeURIComponent(f.name || "shared.pdf") } }));
        }
      } catch (err) {}
      return Response.redirect("./?shared=1", 303);
    })());
    return;
  }
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url), isPage = e.request.mode === "navigate";
  if (isPage) {   // page: network first so updates arrive, cache when offline
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put("index.html", c)); return r; }).catch(() => caches.match("index.html")));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok && (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname))) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); }
    return r;
  })));
});
