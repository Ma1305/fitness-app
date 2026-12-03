/* Service worker: precache the app shell + vendor; runtime cache images and fonts. */
const VERSION = 'v12';
const SHELL = 'shell-' + VERSION, RUNTIME = 'runtime-' + VERSION;
const PRECACHE = [
  './', './manifest.webmanifest', './css/app.css',
  './vendor/firebase-app-compat.js', './vendor/firebase-auth-compat.js', './vendor/firebase-firestore-compat.js', './vendor/chart.umd.js',
  './js/config.js', './js/data/exercises.js', './js/data/evidence.js', './js/engine.js', './js/store.js', './js/ui.js', './js/charts.js',
  './js/screens-today.js', './js/screens-workout.js', './js/screens-progress.js', './js/screens-library.js', './js/screens-more.js', './js/app.js',
  './js/data/activities.js', './js/activities.js', './js/routines.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png', './icons/placeholder.svg',
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== RUNTIME).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Firebase/Google APIs: network only
  if (/googleapis\.com|firebaseio\.com|firebase\.com|gstatic\.com\/firebasejs/.test(url.host + url.pathname) && !/fonts\.gstatic/.test(url.host)) return;
  // app shell: cache first, refresh in background
  if (url.origin === location.origin) {
    e.respondWith(caches.match(e.request).then((hit) => {
      const fetching = fetch(e.request).then((res) => { if (res && res.ok) caches.open(url.pathname.includes('/img/') ? RUNTIME : SHELL).then((c) => c.put(e.request, res.clone())); return res; }).catch(() => hit);
      return hit || fetching;
    }));
    return;
  }
  // fonts: cache first
  if (/fonts\.(googleapis|gstatic)\.com/.test(url.host)) {
    e.respondWith(caches.open(RUNTIME).then((c) => c.match(e.request).then((hit) => hit || fetch(e.request).then((res) => { if (res && (res.ok || res.type === 'opaque')) c.put(e.request, res.clone()); return res; }).catch(() => hit))));
  }
});
