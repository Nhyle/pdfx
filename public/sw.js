// Minimal service worker for production (requires HTTPS or localhost)
const CACHE_NAME = 'pdfx-v1'
const OFFLINE_URL = '/offline.html'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll([OFFLINE_URL]))
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
  )
  clients.claim()
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  // Handle navigation requests with network-first and offline fallback
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(async () => {
        const cache = await caches.open(CACHE_NAME)
        const res = await cache.match(OFFLINE_URL)
        return res || new Response('Çevrimdışı', { status: 200, headers: { 'Content-Type': 'text/plain' } })
      })
    )
    return
  }

  // Static assets: cache-first
  event.respondWith(
    caches.match(req).then((cached) => {
      return (
        cached || fetch(req).then((res) => {
          const copy = res.clone()
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {})
          return res
        }).catch(() => cached)
      )
    })
  )
})