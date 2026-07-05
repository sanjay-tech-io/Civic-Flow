// Hand-rolled instead of next-pwa: next-pwa has known rough edges with the Next 14 App
// Router. Scope here is deliberately narrow - "let the app shell open with no network" - and
// nothing more. It does NOT queue report submissions; that's lib/offlineQueue.ts's job
// (IndexedDB) and this worker stays out of its way by never intercepting /api or /socket.io.
const CACHE_NAME = 'civicflow-shell-v1'
const APP_SHELL_URLS = ['/en', '/manifest.json']

self.addEventListener('install', event => {
  self.skipWaiting()
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL_URLS).catch(() => undefined)))
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
  )
  self.clients.claim()
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.pathname.startsWith('/api') || url.pathname.startsWith('/socket.io')) return

  // Hashed Next.js build assets never change under the same URL - cache-first is safe and fast.
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.match(request).then(
        cached =>
          cached ||
          fetch(request).then(res => {
            const copy = res.clone()
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy))
            return res
          })
      )
    )
    return
  }

  // Pages: network-first so online users always get fresh content, falling back to the last
  // cached copy (or the app shell entry point) so the app can still open offline.
  event.respondWith(
    fetch(request)
      .then(res => {
        const copy = res.clone()
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy))
        return res
      })
      .catch(() => caches.match(request).then(cached => cached || caches.match('/en')))
  )
})
