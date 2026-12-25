/* Service worker: one versioned, all-or-nothing copy of the app shell. Pictures have their own cache that survives deploys. */
const VERSION = 'v15';
const SHELL = 'shell-' + VERSION, MEDIA = 'media-v1';
const PRECACHE = [
  './', './manifest.webmanifest', './CREDITS.md', './css/app.css', './css/today.css', './css/workout.css', './css/library.css', './css/progress.css', './css/more.css', './fonts/big-shoulders.woff2',
  './vendor/firebase-app-compat.js', './vendor/firebase-auth-compat.js', './vendor/firebase-firestore-compat.js',
  './vendor/three/three.module.min.js', './vendor/three/three.core.min.js',
  './js/config.js', './js/data/exercises.js', './js/data/evidence.js', './js/data/activities.js', './js/engine.js', './js/store.js', './js/ui.js', './js/fig.js', './js/charts.js', './js/app.js', './js/session.js', './js/plan.js', './js/onboarding.js', './js/custom.js',
  './js/screens-today.js', './js/screens-workout.js', './js/screens-history.js', './js/screens-progress.js', './js/screens-library.js', './js/screens-more.js', './js/activities.js', './js/routines.js',
  './js/figure/math.js', './js/figure/rig.js', './js/figure/motion.js', './js/figure/gear.js', './js/figure/stage.js', './js/figure/moves.js', './figure/body.bin',
  './js/figure/moves/arm-variants.js', './js/figure/moves/back-variants.js', './js/figure/moves/bar-arms.js', './js/figure/moves/barbell-legs.js', './js/figure/moves/barbell-press.js',
  './js/figure/moves/basics.js', './js/figure/moves/body-misc.js', './js/figure/moves/cable-arms.js', './js/figure/moves/cable-back.js', './js/figure/moves/cardio-bikes.js',
  './js/figure/moves/cardio-ergs.js', './js/figure/moves/core-crunch.js', './js/figure/moves/core-floor.js', './js/figure/moves/db-arms.js', './js/figure/moves/db-press.js',
  './js/figure/moves/db-shoulders.js', './js/figure/moves/leg-machines.js', './js/figure/moves/leg-variants.js', './js/figure/moves/legs-free.js', './js/figure/moves/machine-arms.js',
  './js/figure/moves/machine-calves-hips.js', './js/figure/moves/machine-legs.js', './js/figure/moves/machine-press.js', './js/figure/moves/press-variants.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png',
];
// cache: 'reload' skips the HTTP cache, which may still hold an older index.html or library
self.addEventListener('install', (e) => { e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== SHELL && k !== MEDIA).map((k) => caches.delete(k)));
    await self.clients.claim();
    // up to v12 the page could not notice an update; runtime-* caches only exist on those versions, so this reload happens once
    if (keys.some((k) => k.startsWith('runtime-'))) for (const c of await self.clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
  })());
});
self.addEventListener('message', (e) => { if (e.data && e.data.media) e.waitUntil(keepMedia(e.data.media)); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || e.request.headers.has('range')) return;
  if (url.pathname.startsWith('/img/')) { e.respondWith(media(e)); return; }
  // the shell is never refreshed file by file: a new version arrives whole, through install, or not at all
  e.respondWith(caches.open(SHELL).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});
async function media(e) {
  const c = await caches.open(MEDIA); const hit = await c.match(e.request); if (hit) return hit;
  const res = await fetch(e.request);
  if (res.status === 200) { const copy = res.clone(); e.waitUntil(c.put(e.request, copy).catch(() => {})); } // clone before the page starts reading the body
  return res;
}
// pictures the page asks to have ready offline, a few at a time so a weak connection is not flooded
async function keepMedia(urls) {
  const c = await caches.open(MEDIA); const todo = [];
  for (const u of urls) if (!(await c.match(u))) todo.push(u);
  const next = async () => { while (todo.length) { const u = todo.shift(); try { const r = await fetch(u); if (r.status === 200) await c.put(u, r); } catch (x) { return; } } };
  await Promise.all([next(), next(), next()]);
  if (!todo.length) for (const k of await c.keys()) if (k.url.includes('/img/fig/') && !urls.includes(k.url)) await c.delete(k); // figures of an older version
}
