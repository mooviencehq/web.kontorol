const CACHE_NAME = 'kontorol-shell-v3'
const OFFLINE_DOCUMENT = '/offline.html'
// Build output is content-hashed, but `next dev` reuses chunk URLs across builds.
// Always revalidate so a stale chunk can never be served to a newer bundle.
const STATIC_ASSET_PATTERN = /^\/_next\/static\/|\.(?:svg|png|jpg|jpeg|webp|woff2?)$/i

self.addEventListener('install', (event) => {
  // Take over immediately: a waiting worker would leave the previous build's
  // cache-first fetch handler in control of open tabs.
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll([OFFLINE_DOCUMENT, '/manifest.webmanifest']))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('kontorol-shell-') && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_next/data/')) return

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(OFFLINE_DOCUMENT)) || Response.error()),
    )
    return
  }

  if (!STATIC_ASSET_PATTERN.test(url.pathname)) return

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME)
      try {
        const response = await fetch(request)
        if (response.ok) await cache.put(request, response.clone())
        else await cache.delete(request)
        return response
      } catch (error) {
        const cached = await cache.match(request)
        if (cached) return cached
        throw error
      }
    })(),
  )
})
