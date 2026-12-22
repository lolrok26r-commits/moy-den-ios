/* Only generic reminder text is shown, so the lock screen never exposes client details. */
self.addEventListener('push', event => {
  let packet
  try { packet = event.data?.json() } catch {}
  const id = typeof packet?.id === 'string' && /^[a-f0-9]{64}$/.test(packet.id) ? packet.id : 'my-day-reminder'
  event.waitUntil(self.registration.showNotification('Мой день', {
    body: 'Скоро запись', icon: new URL('sun192.png', self.registration.scope).href,
    tag: 'my-day-' + id, renotify: false, data: { scope: self.registration.scope }
  }))
})
self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil((async () => {
    const scope = self.registration.scope
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const existing = windows.find(client => client.url.startsWith(scope))
    if (existing) return existing.focus()
    return self.clients.openWindow(scope)
  })())
})
