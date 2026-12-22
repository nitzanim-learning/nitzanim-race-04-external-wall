'use strict';
const cacheName='nitzanim_v1_station04_shell_6';
const scope=new URL(self.registration.scope);
const resources=['./','./index.html','./js/gatekeeper.js','./js/wall-v3.js','./data/config.json','./data/dilemmas-v3.json'];
self.addEventListener('install', e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(resources)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('nitzanim_v1_station04_shell_')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const request=e.request, url=new URL(request.url);
  if (request.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname)) return;
  const relative=url.pathname.slice(scope.pathname.length);
  if (!['','index.html','js/gatekeeper.js','js/wall-v3.js','data/config.json','data/dilemmas-v3.json'].includes(relative)) return;
  e.respondWith(caches.open(cacheName).then(async c=>{
    const key=new URL(relative||'index.html',scope).href;
    try {const response=await fetch(request); if (!response.ok) throw Error('retry'); await c.put(key,response.clone()); return response;}
    catch {return (await c.match(key))||new Response('',{status:503});}
  }));
});
