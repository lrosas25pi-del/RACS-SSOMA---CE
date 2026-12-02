const CACHE = "racs-central-shell-v1";
const BASE = self.registration.scope;
const LOCAL = ["index.html", "manifest.webmanifest", "icons/racs-192.png", "icons/racs-512.png", "icons/apple-touch-icon.png", "icons/racs-icon.svg"];
const CDN_HOSTS = new Set(["cdn.jsdelivr.net", "cdnjs.cloudflare.com", "unpkg.com"]);
const CHART = "https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js";
async function cacheExternal(cache, url) {
  const request = new Request(url, { mode: "no-cors", credentials: "omit" });
  const response = await fetch(request);
  if (response && (response.ok || response.type === "opaque")) await cache.put(request, response.clone());
}
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(LOCAL.map(path => new URL(path, BASE).href));
    try { await cacheExternal(cache, CHART); } catch (_) { /* Shell still installs when the CDN is unavailable. */ }
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("racs-central-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== "GET") return;
  if (url.origin !== self.location.origin) {
    if (url.protocol !== "https:" || !CDN_HOSTS.has(url.hostname)) return;
    event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (response && (response.ok || response.type === "opaque")) caches.open(CACHE).then(cache => cache.put(request, response.clone()));
      return response;
    })));
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(response => {
      if (response && response.ok) caches.open(CACHE).then(cache => cache.put(new URL("index.html", BASE).href, response.clone()));
      return response;
    }).catch(() => caches.match(new URL("index.html", BASE).href)));
    return;
  }
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).then(response => {
    if (response && response.ok) caches.open(CACHE).then(cache => cache.put(request, response.clone()));
    return response;
  })));
});
