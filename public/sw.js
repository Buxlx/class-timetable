/* Class Timetable: offline support.
   Pages are fetched from the network first, so a new deploy shows up on the next online visit; the saved copy is
   only used when the network does not answer. Nothing from /api, other sites, or anything but GET is ever saved.
   Change VERSION when the list below changes. Opening /?nosw=1 removes this worker and everything it saved. */
var VERSION = 'ct-v2';
var SHELL = ['/', '/manifest.webmanifest', '/icons/icon.svg', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png'];

/* take over at once: the page is one file and is fetched from the network first, so nothing can get out of step,
   and an older worker that answers from its own cache is replaced straight away */
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

/* tapping a class notification opens its directions */
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = e.notification.data && e.notification.data.url;
  e.waitUntil(self.clients.openWindow(url || '/'));
});

function keep(req, res) {
  if (!res || !res.ok || res.redirected || res.type !== 'basic') return Promise.resolve();
  return caches.open(VERSION).then(function (c) { return c.put(req, res); });
}

function page(e, url) {
  var home = url.pathname === '/' || url.pathname === '/index.html';
  var net = fetch(e.request).then(function (res) {
    if (home) e.waitUntil(keep('/', res.clone()));
    return res;
  });
  var saved = function () { return caches.match(home ? '/' : e.request, { ignoreSearch: true }).then(function (r) { return r || caches.match('/'); }); };
  return new Promise(function (resolve, reject) {
    var done = false, timer = setTimeout(function () {
      saved().then(function (r) { if (r && !done) { done = true; resolve(r); } });
    }, 4000);
    net.then(function (res) { clearTimeout(timer); if (!done) { done = true; resolve(res); } }, function (err) {
      clearTimeout(timer);
      saved().then(function (r) { if (done) return; done = true; if (r) resolve(r); else reject(err); });
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request, url;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.indexOf('/api/') === 0 || url.pathname.indexOf('/.netlify/') === 0) return;
  if (url.searchParams.has('nosw')) return;
  if (req.mode === 'navigate') { e.respondWith(page(e, url)); return; }
  e.respondWith(caches.match(req).then(function (saved) {
    var net = fetch(req).then(function (res) { e.waitUntil(keep(req, res.clone())); return res; });
    if (saved) { e.waitUntil(net.then(null, function () { })); return saved; }
    return net;
  }));
});
