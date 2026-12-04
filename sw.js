/* Network first, so updates show right away; the saved copy is used only when offline. */
var C = 'ward-v1';
self.addEventListener('install', function (e) { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(function (res) {
    var copy = res.clone(); caches.open(C).then(function (c) { c.put(r, copy); }); return res;
  }).catch(function () { return caches.match(r); }));
});
