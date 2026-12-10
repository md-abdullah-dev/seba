/* সরকারি সেবা লিংক — Service Worker (রুটে থাকে, যাতে পুরো সাইট এর স্কোপে পড়ে)
   সাইটের মূল ফাইলগুলো ক্যাশ করে রাখে, যাতে অফলাইনেও পেজটি খোলে
   এবং Chrome-এর PWA ইনস্টল শর্ত পূরণ হয়। */
var CACHE = 'seba-link-v1';
var CORE = [
  './',
  './index.html',
  './assets/manifest.webmanifest',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-180.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(CORE);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  /* পেজ নেভিগেশন: আগে নেটওয়ার্ক (তাজা কনটেন্ট), ব্যর্থ হলে ক্যাশ */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match('./index.html') || caches.match('./');
        });
      })
    );
    return;
  }

  /* একই সাইটের ফাইল (আইকন, manifest): আগে ক্যাশ, পেছনে নেটওয়ার্কে আপডেট */
  if (new URL(req.url).origin === self.location.origin) {
    event.respondWith(
      caches.match(req).then(function (hit) {
        var network = fetch(req).then(function (res) {
          if (res && res.status === 200) {
            var copy = res.clone();
            caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
          }
          return res;
        }).catch(function () { return hit; });
        return hit || network;
      })
    );
    return;
  }

  /* বাইরের লিংক (সরকারি সাইট, ফন্ট): সরাসরি নেটওয়ার্ক, ব্যর্থ হলে ক্যাশ থাকলে তা-ই */
  event.respondWith(
    fetch(req).catch(function () { return caches.match(req); })
  );
});
