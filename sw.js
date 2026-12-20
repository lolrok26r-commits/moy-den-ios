const prefix = 'atelier-' + self.registration.scope
const cacheName = prefix + 'v1'
const assets = ['./', './index.html', './style.css', './forms.css', './icon.png', './app.js', './manifest.webmanifest']
self.addEventListener('install', event => event.waitUntil(
  caches.open(cacheName).then(cache => cache.addAll(assets)).then(() => self.skipWaiting())
))
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const name of await caches.keys()) {
    if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name)
  }
  await self.clients.claim()
})()))
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  event.respondWith((async () => {
    const cache = await caches.open(cacheName)
    return await cache.match(event.request, {ignoreSearch:true}) || fetch(event.request)
  })())
})
