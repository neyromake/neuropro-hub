/* Service worker «Тайничка Чебурашки»: офлайн-кэш страницы, конфига слотов, манифеста, иконок и талисмана.
   v6 — та же версия v5 (светлый крафтовый сундучок с апельсинами: шесть конвертов 3×2, талисман mascot.png, слот 01 открывается кодовым словом сразу, слоты 02–06 проверяются на сервере, Cloudflare Worker), но с единым тёплым окном «Секрет ещё запечатан»: 403 not_open_yet у слота 02 теперь открывает ту же модалку, что и слоты 03–06 — заголовок «Секрет ещё запечатан», «Кодовое слово узнаете позднее — объявим на эфире!», «Ждём вас: вторник, 12 января» (без «10:00 МСК»), а под полем строка ошибки не остаётся.
   index.html и slots.json всегда сначала из сети (свежий конфиг), без сети — из кэша;
   иконки, манифест и талисман — из кэша. Внешние запросы не перехватываются. */
var CACHE = 'taynik-v6';
var ASSETS = [
  './',
  './index.html',
  './slots.json',
  './manifest.json',
  './mascot.png',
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
        if (key !== CACHE && key.indexOf('taynik-') === 0) return caches.delete(key);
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
  if (url.origin !== self.location.origin) return;

  var isData = url.pathname.indexOf('/slots.json') !== -1;

  /* Страница и slots.json: при сети — свежая версия, без сети — из кэша. */
  if (req.mode === 'navigate' || isData) {
    var key = isData ? './slots.json' : './index.html';
    event.respondWith(
      fetch(req).then(function (resp) {
        if (resp && resp.ok) {
          var copy = resp.clone();
          caches.open(CACHE).then(function (cache) { cache.put(key, copy); });
        }
        return resp;
      }).catch(function () {
        return caches.match(key).then(function (cached) {
          if (cached) return cached;
          return isData ? caches.match('./slots.json') : caches.match('./');
        });
      })
    );
    return;
  }

  /* Манифест, иконки и mascot.png: сначала из кэша, при промахе — из сети. */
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
