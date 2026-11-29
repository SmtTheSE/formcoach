/* FormCoach app-shell service worker. Media from CDNs is not precached.
 * HTML and catalog JSON are network-first so a new GitHub Pages deploy is not
 * pinned by an older cached index.html. Hashed assets may be reused, then revalidated.
 */
const CACHE = 'formcoach-shell-v6'
const SHELL = ['./', './index.html', './manifest.webmanifest']

function isVideoRequest(req, url) {
  return (
    req.headers.has('Range') ||
    /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url.pathname) ||
    url.pathname.includes('/assets/video/')
  )
}

function isHtmlRequest(req, url) {
  if (req.mode === 'navigate' || req.destination === 'document') return true
  const path = url.pathname
  return path.endsWith('/') || path.endsWith('/index.html') || /\/formcoach$/.test(path)
}

function isAppData(url) {
  return /app-data(?:-preview)?\.json$/.test(url.pathname)
}

async function networkFirst(req) {
  const cache = await caches.open(CACHE)
  try {
    const res = await fetch(req)
    if (res && res.ok) await cache.put(req, res.clone())
    return res
  } catch (err) {
    const hit = await cache.match(req)
    if (hit) return hit
    if (req.mode === 'navigate' || req.destination === 'document') {
      const shell = (await cache.match('./index.html')) || (await cache.match('./'))
      if (shell) return shell
    }
    throw err
  }
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE)
  const hit = await cache.match(req)
  const pending = fetch(req)
    .then((res) => {
      if (res && res.ok) void cache.put(req, res.clone())
      return res
    })
    .catch(() => hit)
  return hit || pending
}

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
    (async () => {
      const keys = await caches.keys()
      const stale = keys.filter((k) => k !== CACHE)
      await Promise.all(stale.map((k) => caches.delete(k)))
      await self.clients.claim()
      // Users still running a v5 (cache-first) shell do not have a reload listener.
      // After an upgrade, force a same-URL navigation so they pick up the new HTML.
      if (stale.length === 0) return
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      // Do not await navigate() here: waiting on a navigation inside activate can deadlock.
      for (const client of windows) {
        if (typeof client.navigate === 'function') void client.navigate(client.url)
        else client.postMessage({ type: 'FORMCOACH_RELOAD' })
      }
    })(),
  )
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== location.origin) return
  if (url.pathname.endsWith('/sw.js')) return
  // iOS Safari breaks if a SW intercepts media or HTTP range requests.
  if (isVideoRequest(req, url)) return

  if (isAppData(url) || isHtmlRequest(req, url)) {
    event.respondWith(networkFirst(req))
    return
  }

  event.respondWith(staleWhileRevalidate(req))
})
