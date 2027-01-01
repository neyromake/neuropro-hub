/* Service worker «Моего мини-радара»: офлайн-кэш только статики.
   Кэшируются лишь свои файлы (./, index.html, manifest.json, иконки).
   Любые внешние запросы (api.github.com, hn.algolia.com, huggingface.co, openrouter.ai,
   googleapis.com, api.x.ai, api.telegram.org, scrapecreators и прочие) — строго network-only:
   service worker их не перехватывает и не кэширует. */
var CACHE = 'my-mini-radar-v1';
var ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(ASSETS);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE && key.indexOf('my-mini-radar-') === 0) return caches.delete(key);
        return Promise.resolve();
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  /* Всё чужое — мимо service worker, обычный сетевой запрос. */
  if (url.origin !== self.location.origin) return;
  /* Только своя папка radar/ */
  if (url.pathname.indexOf('/radar/') !== 0) return;

  /* Страница: при сети — свежая версия, без сети — из кэша. */
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(function (resp) {
        if (resp && resp.ok) {
          var copy = resp.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put('./index.html', copy);
          });
        }
        return resp;
      }).catch(function () {
        return caches.match('./index.html').then(function (cached) {
          return cached || caches.match('./');
        });
      })
    );
    return;
  }

  /* Манифест и иконки: сначала из кэша, при промахе — из сети. */
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (cached) {
      if (cached) return cached;
      return fetch(req).then(function (resp) {
        if (resp && resp.ok && resp.type === 'basic') {
          var copy = resp.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return resp;
      });
    })
  );
});
