importScripts('./notify-sw.js')
const prefix = 'atelier-' + self.registration.scope
const version = 'crystal-10.1.3.2'
const cacheName = prefix + version
const assets = [
  './',
  './index.html',
  './notify-sw.js',
  './sun180.png',
  './sun192.png',
  './sun512.png',
  './manifest.webmanifest',
]
self.addEventListener('install', (event) =>
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName)
    try {
      await cache.addAll(assets.map((url) => new Request(url, { cache: 'reload' })))
      // Pages edge caches can briefly disagree during deployment; never let
      // a new worker activate while its HTML shell is from the old release.
      const marker = '<meta name="app-version" content="' + version + '"'
      for (const path of ['./', './index.html']) {
        const response = await cache.match(path)
        if (!response || !(await response.text()).includes(marker))
          throw new Error('Application shell not yet updated')
      }
    } catch (error) {
      await caches.delete(cacheName)
      throw error
    }
    await self.skipWaiting()
  })()),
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
