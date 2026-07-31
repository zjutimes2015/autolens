// AutoLens Service Worker —— 简单缓存壳（PWA 离线/加速）
// 策略：预缓存首页；运行时缓存 /_next/static/ 静态资源（stale-while-revalidate 简化版）
const CACHE = "autolens-v1";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["/"])));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  // 只处理同源 GET
  if (req.method !== "GET" || !req.url.startsWith(self.location.origin)) return;
  // 视频不走 SW（Cloudflare Stream 域名非同源，天然跳过）
  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        // 只缓存 next 静态资源，避免污染
        if (res.ok && req.url.includes("/_next/static/")) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
    })
  );
});
