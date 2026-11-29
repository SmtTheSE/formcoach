/**
 * Prove a v5 cache-first worker cannot pin an old index.html after a v6 upgrade.
 *   node scripts/e2e-sw-update.mjs
 */
import { chromium } from 'playwright'
import http from 'node:http'
import { once } from 'node:events'

const OLD_SW = `const CACHE = 'formcoach-shell-v5'
const SHELL = ['./', './index.html']
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.pathname.endsWith('/sw.js')) return
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
    if (res && res.ok) {
      const copy = res.clone()
      void caches.open(CACHE).then((cache) => cache.put(req, copy))
    }
    return res
  })))
})
`

const NEW_SW = `const CACHE = 'formcoach-shell-v6'
const SHELL = ['./', './index.html']
function isHtml(req, url) {
  return req.mode === 'navigate' || req.destination === 'document' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html')
}
async function networkFirst(req) {
  const cache = await caches.open(CACHE)
  try {
    const res = await fetch(req)
    if (res && res.ok) await cache.put(req, res.clone())
    return res
  } catch (err) {
    const hit = (await cache.match(req)) || (await cache.match('./index.html')) || (await cache.match('./'))
    if (hit) return hit
    throw err
  }
}
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    const stale = keys.filter((k) => k !== CACHE)
    await Promise.all(stale.map((k) => caches.delete(k)))
    await self.clients.claim()
    if (stale.length === 0) return
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of windows) {
      if (typeof client.navigate === 'function') void client.navigate(client.url)
      else client.postMessage({ type: 'FORMCOACH_RELOAD' })
    }
  })())
})
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.pathname.endsWith('/sw.js')) return
  if (isHtml(req, url)) {
    event.respondWith(networkFirst(req))
    return
  }
  event.respondWith(fetch(req))
})
`

function pageHtml(marker) {
  // The stale shell matches production builds before this fix: they register a
  // worker but do not reload on controllerchange. The new worker must navigate
  // those clients itself. The fresh shell includes the new client listeners.
  const client = marker === 'FRESH_SHELL'
    ? `let refreshing = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return
      refreshing = true
      location.reload()
    })
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data && e.data.type === 'FORMCOACH_RELOAD') location.reload()
    })`
    : ''
  return `<!doctype html><html><head><meta charset="utf-8"><title>${marker}</title></head>
<body>
  <h1 id="marker">${marker}</h1>
  <script>
    navigator.serviceWorker.register('./sw.js')
    ${client}
  </script>
</body></html>`
}

let version = 'old'
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  console.log('serve', version, req.url)
  if (url.pathname === '/sw.js') {
    res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-cache' })
    res.end(version === 'old' ? OLD_SW : NEW_SW)
    return
  }
  if (url.pathname === '/' || url.pathname === '/index.html') {
    res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-cache' })
    res.end(pageHtml(version === 'old' ? 'STALE_SHELL' : 'FRESH_SHELL'))
    return
  }
  res.writeHead(404)
  res.end()
})
server.listen(0, '127.0.0.1')
await once(server, 'listening')
const { port } = server.address()
const origin = `http://127.0.0.1:${port}/`
console.log('origin', origin)

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext()
const page = await context.newPage()
page.setDefaultTimeout(20000)
page.on('pageerror', (err) => console.log('pageerror', err.message))
page.on('console', (msg) => console.log('console', msg.type(), msg.text()))

console.log('goto old')
await page.goto(origin, { waitUntil: 'load', timeout: 20000 })
console.log('waiting for controller')
await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller), null, { timeout: 20000 })
const first = await page.locator('#marker').innerText()
console.log('first marker', first)
if (first !== 'STALE_SHELL') throw new Error(`expected STALE_SHELL, got ${first}`)

version = 'new'
console.log('switched origin files to FRESH')

// With the old worker still in control, a reload must stay stale (cache-first).
const probe = await context.newPage()
probe.setDefaultTimeout(20000)
await probe.goto(origin, { waitUntil: 'load', timeout: 20000 })
const pinned = await probe.locator('#marker').innerText()
console.log('pinned through v5', pinned)
if (pinned !== 'STALE_SHELL') {
  throw new Error(`expected v5 to pin STALE_SHELL on reload, got ${pinned}`)
}
await probe.close()

console.log('trigger update')
await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.getRegistration()
  if (!reg) throw new Error('no registration')
  await reg.update()
})

await page.waitForFunction(() => document.querySelector('#marker')?.textContent === 'FRESH_SHELL', null, { timeout: 20000 })
const after = await page.locator('#marker').innerText()
console.log('after update', after)
if (after !== 'FRESH_SHELL') throw new Error(`expected FRESH_SHELL after upgrade, got ${after}`)

await page.reload({ waitUntil: 'load', timeout: 20000 })
const stayed = await page.locator('#marker').innerText()
console.log('after reload', stayed)
if (stayed !== 'FRESH_SHELL') throw new Error(`expected FRESH_SHELL after reload, got ${stayed}`)

await browser.close()
server.close()
console.log('SW update flow passed: v5 pinned STALE_SHELL, v6 upgrade navigated to FRESH_SHELL.')
