'use strict';
const cacheName = 'nitzanim_v1_station04_shell_ux_30';
const scope = new URL(self.registration.scope);
const shell = './index.html';
const assets = ['./css/tokens.css', './css/v4.css', './js/v4.js', './js/gatekeeper.js', './js/v5.js', './css/v5.css', './css/nitzi.svg', './css/race-free-entry.css', './css/race-assist.css', './js/race-assist.js', './css/race-practice.css', './js/race-practice.js', './css/voice-game.css', './js/voice-game.mjs', './js/voice-scene.mjs', './vendor/three.module.js', './vendor/three.core.js', './js/race-free-entry.js', './css/nitzanim-official.png', './css/secular-he.woff2', './css/secular-lat.woff2', './target.html', './css/target.css', './js/target.js', './timeline.html', './css/timeline.css', './js/timeline.js', './signal.html', './css/signal.css', './js/signal.js', './studio-pairing.html', './css/pairing.css', './js/pairing.js'];
const data = ['./data/config.json', './data/dilemmas-v3.json'];
const href = path => new URL(path, scope).href;

self.addEventListener('install', event => {
  const precache = [shell, ...assets, ...data].map(path => new Request(href(path), {cache: 'reload'}));
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(precache)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys
  .filter(key => key.startsWith('nitzanim_v1_station04_shell_') && key !== cacheName)
  .map(key => caches.delete(key)))).then(() => self.clients.claim())));

self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const relative = `./${url.pathname.slice(scope.pathname.length)}`;
  const key = href(relative === './' ? shell : relative);
  const unavailable = () => new Response('Offline', {status: 503});
  if (relative === './' || relative === shell) {
    event.respondWith(caches.open(cacheName).then(async cache => {
      try {
        const fresh = await fetch(request);
        if (fresh.ok) { await cache.put(key, fresh.clone()); return fresh; }
      } catch { /* Use the prepared shell offline. */ }
      return (await cache.match(key)) ?? unavailable();
    }));
  } else if (assets.includes(relative)) {
    event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(key)) ?? fetch(request)));
  } else if (data.includes(relative)) {
    const opened = caches.open(cacheName);
    const updated = opened.then(async cache => {
      try {
        const fresh = await fetch(request);
        if (fresh.ok) { await cache.put(key, fresh.clone()); return fresh; }
      } catch { /* Cached JSON remains usable offline. */ }
      return unavailable();
    });
    event.waitUntil(updated.then(() => {}));
    event.respondWith(opened.then(async cache => (await cache.match(key)) ?? updated));
  }
});
