/* Service worker do Windson Wood Personal.
 *
 * - Cache: assets com hash (/assets) e fontes = cache primeiro (nunca mudam); dados do catálogo
 *   (/data) = rede primeiro com reserva; página = rede primeiro com reserva no index (abre offline).
 *   Supabase e qualquer outra origem NUNCA passam por aqui (dado de saúde não fica em cache).
 * - Push: mostra a notificação e, ao tocar, abre/foca o app na tela certa.
 */
const VERSION = 'ww-v2'
const SHELL = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/fonts/material-symbols-outlined.woff2']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

async function cacheFirst(request) {
  const hit = await caches.match(request)
  if (hit) return hit
  const res = await fetch(request)
  if (res.ok) (await caches.open(VERSION)).put(request, res.clone())
  return res
}

async function networkFirst(request, fallbackUrl) {
  try {
    const res = await fetch(request)
    if (res.ok) (await caches.open(VERSION)).put(fallbackUrl ?? request, res.clone())
    return res
  } catch {
    return (await caches.match(fallbackUrl ?? request)) ?? Response.error()
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (req.mode === 'navigate') return event.respondWith(networkFirst(req, '/'))
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/fonts/') || url.pathname.startsWith('/icons/')) {
    return event.respondWith(cacheFirst(req))
  }
  if (url.pathname.startsWith('/data/')) return event.respondWith(networkFirst(req))
})

self.addEventListener('push', (event) => {
  let data = { title: 'Windson Wood Personal', body: '', url: '/', tag: 'ww' }
  try {
    data = { ...data, ...event.data.json() }
  } catch {
    if (event.data) data.body = event.data.text()
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      tag: data.tag,
      renotify: true,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-48.png',
      data: { url: data.url },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.url ?? '/', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      const open = wins.find((w) => w.url.startsWith(self.location.origin))
      if (open) return open.focus().then(() => open.navigate(target))
      return self.clients.openWindow(target)
    }),
  )
})
