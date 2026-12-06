const PREFIX = 'fm-companion-';
const VERSION = PREFIX + 'v1';
const FILES = ['./', './index.html', './style.css', './app.js', './engine.js',
  './data.json', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(
    FILES.map(path => new Request(path, { cache: 'reload' }))
  )));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== VERSION)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (!FILES.some(file => new URL(file,self.registration.scope).pathname === url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    return (await cache.match(request,{ignoreSearch:true}))
      ?? (request.mode === 'navigate' ? await cache.match('./') : undefined)
      ?? fetch(request);
  })());
});
