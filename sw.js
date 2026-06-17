/* Service Worker — 应用外壳缓存，首次联网打开后即可离线运行 */
var CACHE = 'ww-judge-v5';
var ASSETS = [
  './',
  './index.html',
  './styles.css',
  './overlay.css',
  './manifest.webmanifest',
  './icon.svg',
  './js/runtime.js',
  './js/template.js',
  './js/app.js',
  './assets/night_pack_calm.mp3',
  './assets/time_up.mp3'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(function (cached) {
      if (cached) return cached;
      return fetch(e.request).then(function (resp) {
        // 运行时新增的同源资源也缓存起来
        if (resp && resp.status === 200 && e.request.url.indexOf('http') === 0) {
          var copy = resp.clone();
          caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
        }
        return resp;
      }).catch(function () { return cached; });
    })
  );
});
