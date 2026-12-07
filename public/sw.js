const PREFIX = 'fm-companion-';
const VERSION = PREFIX + 'v6';
const ART_CACHE = PREFIX + 'art';
const FILES = ['./', './index.html', './style.css', './app.js', './engine.js', './fusion-groups.js', './card-effects.js', './card-details.json',
  './data.json', './art.json', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(
    FILES.map(path => new Request(path, { cache: 'reload' }))
  )));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== VERSION && key !== ART_CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET') return;
  if (request.destination === 'image' && ['static.wikia.nocookie.net','img.yugipedia.com'].includes(url.hostname)) {
    event.respondWith((async () => {
      const cache = await caches.open(ART_CACHE);
      const saved = await cache.match(request);
      if (saved) return saved;
      const response = await fetch(request);
      if (response.ok || response.type === 'opaque') {
        try {
          await cache.put(request, response.clone());
          const keys = await cache.keys();
          await Promise.all(keys.slice(0, Math.max(0, keys.length - 48)).map(key => cache.delete(key)));
        } catch {
          // A storage limit should not prevent an online image from loading.
        }
      }
      return response;
    })());
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (!FILES.some(file => new URL(file,self.registration.scope).pathname === url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    return (await cache.match(request,{ignoreSearch:true}))
      ?? (request.mode === 'navigate' ? await cache.match('./') : undefined)
      ?? fetch(request);
  })());
});
