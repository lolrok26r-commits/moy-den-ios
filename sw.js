importScripts('./notify-sw.js')
const prefix = 'atelier-' + self.registration.scope
const version = 'crystal-9.13.1'
const cacheName = prefix + version
const assets = [
  './',
  './index.html',
  './style.css',
  './forms.css',
  './motion.css',
  './motion.js',
  './theme.js',
  './theme.css',
  './notify.js',
  './notify.css',
  './notify-sw.js',
  './sun180.png',
  './sun192.png',
  './sun512.png',
  './pearl.webp',
  './wallpaper-glass.webp',
  './wallpaper-liquid.webp',
  './wallpaper-minimal.webp',
  './wallpaper-cute.webp',
  './app.js',
  './manifest.webmanifest',
]
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) => cache.addAll(assets.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      // Claim first: dropping the old cache before replacing its controller
      // can leave an immediate navigation using the previous release.
      await self.clients.claim()
      for (const name of await caches.keys()) {
        if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name)
      }
      for (const client of await self.clients.matchAll({type:'window'})) client.postMessage({type:'MY_DAY_VERSION',version})
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName)
      return (await cache.match(event.request, { ignoreSearch: true })) || fetch(event.request)
    })(),
  )
})

self.addEventListener('message', event => {
  if (event.data?.type === 'MY_DAY_VERSION' && event.ports[0]) event.ports[0].postMessage({type:'MY_DAY_VERSION',version})
})
