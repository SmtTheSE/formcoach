/* FormCoach app-shell service worker. Media from CDNs is not precached. */
const CACHE = 'formcoach-shell-v5'
const SHELL = ['./', './index.html', './manifest.webmanifest']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin) return

  // iOS Safari breaks if a SW intercepts media or HTTP range requests.
  const isVideo =
    req.headers.has('Range') ||
    /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url.pathname) ||
    url.pathname.includes('/assets/video/')
  if (isVideo) return

  const isData = /app-data(?:-preview)?\.json$/.test(url.pathname)
  if (isData) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone()
          void caches.open(CACHE).then((cache) => cache.put(req, copy))
          return res
        })
        .catch(() => caches.match(req)),
    )
    return
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone()
          void caches.open(CACHE).then((cache) => cache.put(req, copy))
        }
        return res
      })
    }),
  )
})
