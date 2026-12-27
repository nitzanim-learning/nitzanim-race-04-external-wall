'use strict';
const cacheName = 'nitzanim_v1_station04_shell_newsroom_11';
const scope = new URL(self.registration.scope);
const shell = './index.html';
const assets = ['./css/newsroom.css', './css/evidence/gate-archive.svg', './css/evidence/gate-repost.svg', './css/race-free-entry.css', './css/nitzi.svg', './css/nitzanim-official.png', './css/secular-he.woff2', './js/newsroom.js', './js/newsroom-cases.js', './js/gatekeeper.js', './js/race-assist.js', './js/race-free-entry.js'];
const data = ['./data/config.json'];
const href = path => new URL(path, scope).href;
const navigationBudget = 3000;

self.addEventListener('message', event => {
  if (event.data?.type === 'station-shell-version') event.ports[0]?.postMessage(cacheName);
});

self.addEventListener('install', event => {
  // Only the document must bypass the HTTP cache; the assets the page just fetched are current.
  const precache = [shell, ...assets, ...data].map(path => new Request(href(path), path === shell ? {cache: 'reload'} : undefined));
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
  if ((relative === './' || relative === shell) && request.mode === 'navigate') {
    const opened = caches.open(cacheName);
    const refreshed = fetch(request).then(async response => {
      if (!response.ok) return null;
      const copy = response.clone();
      await opened.then(cache => cache.put(key, copy)).catch(() => {});
      return response;
    }).catch(() => null);
    event.waitUntil(refreshed.then(() => {}));
    event.respondWith(opened.then(async cache => {
      const saved = await cache.match(key);
      if (!saved) return (await refreshed) ?? unavailable();
      let timer;
      const budget = new Promise(resolve => { timer = setTimeout(() => resolve(saved), navigationBudget); });
      return Promise.race([refreshed.then(response => response ?? saved), budget]).finally(() => clearTimeout(timer));
    }));
  } else if (relative === './' || relative === shell) {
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
