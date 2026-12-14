/* Offline cache for the AI Curriculum. Every file the course needs is listed here and cached on install;
   nothing else is ever fetched by the service worker. Bump CACHE_NAME whenever any listed file changes. */
var CACHE_NAME = 'ai-curriculum-v16';
var PRECACHE = [
  './',
  'index.html',
  'styles.css',
  'fonts/figtree-var.woff2',
  'fonts/geist-mono-var.woff2',
  'fonts/Figtree-OFL.txt',
  'fonts/GeistMono-OFL.txt',
  'favicon.svg',
  'manifest.webmanifest',
  'persona-data.js',
  'course-data.js',
  'course-data-practical.js',
  'course-data-advanced.js',
  'course-data-hosting-labs.js',
  'course-data-hardware-practicals.js',
  'course-data-primers.js',
  'course-data-math-notes.js',
  'course-data-flow-examples.js',
  'course-data-figures.js',
  'course-data-resources.js',
  'course-data-quiz-bank.js',
  'course-data-plain-companion.js',
  'course-data-lens-examples.js',
  'app.js',
  'lms-adapters.js'
];

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(CACHE_NAME).then(function (cache) {
    // cache: 'reload' bypasses the HTTP cache, so a new CACHE_NAME never stores a stale copy of a file.
    return cache.addAll(PRECACHE.map(function (name) { return new Request(name, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (key) { return key !== CACHE_NAME; }).map(function (key) { return caches.delete(key); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (event) {
  if (event.request.method !== 'GET') return;
  var url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return; // never intercept another site
  event.respondWith(caches.match(event.request, { ignoreSearch: true }).then(function (cached) {
    if (cached) return cached;
    return fetch(event.request).then(function (response) {
      if (response && response.ok && PRECACHE.some(function (name) { return url.pathname.endsWith('/' + name) || (name === './' && url.pathname.endsWith('/')); })) {
        var copy = response.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(event.request, copy); });
      }
      return response;
    });
  }));
});
