#!/usr/bin/env node
/**
 * Post-build hardening and SEO files for dist/.
 *
 * - Content-Security-Policy with sha256 hashes of the inline scripts, injected
 *   as a <meta> tag (works on GitHub Pages) and written to dist/_headers with the
 *   full header set for Cloudflare Pages / Netlify.
 * - dist/_redirects: clean-URL SPA fallback for Cloudflare Pages / Netlify.
 * - dist/sitemap.xml and dist/robots.txt from VITE_SITE_URL.
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')

function siteUrl() {
  if (process.env.VITE_SITE_URL) return process.env.VITE_SITE_URL
  const env = join(root, '.env')
  if (existsSync(env)) {
    const m = readFileSync(env, 'utf8').match(/^VITE_SITE_URL=(.+)$/m)
    if (m) return m[1].trim()
  }
  return 'https://smtthese.github.io/formcoach/'
}
const SITE = siteUrl().replace(/\/?$/, '/')

/** sha256 hashes of executable inline <script> blocks (not JSON-LD, not src=). */
function inlineHashes(html) {
  const out = []
  for (const m of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
    const attrs = m[1] || ''
    if (/\bsrc=/.test(attrs) || /application\/ld\+json/.test(attrs)) continue
    out.push(`'sha256-${createHash('sha256').update(m[2], 'utf8').digest('base64')}'`)
  }
  return out
}

function csp(hashes) {
  return [
    "default-src 'self'",
    `script-src 'self' ${hashes.join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://wger.de https://upload.wikimedia.org",
    "media-src 'self' blob: https://wger.de",
    "font-src 'self'",
    "connect-src 'self' blob: data:",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    'upgrade-insecure-requests',
  ].join('; ')
}

const pages = ['index.html', '404.html'].map((f) => join(dist, f)).filter(existsSync)
const allHashes = new Set()
for (const file of pages) {
  let html = readFileSync(file, 'utf8')
  const hashes = inlineHashes(html)
  hashes.forEach((h) => allHashes.add(h))
  const meta = `<meta http-equiv="Content-Security-Policy" content="${csp(hashes)}" />`
  html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\s*/g, '')
  html = /<meta charset=[^>]*>/i.test(html)
    ? html.replace(/(<meta charset=[^>]*>)/i, `$1\n    ${meta}`)
    : html.replace(/<head>/, `<head>\n    ${meta}`)
  writeFileSync(file, html)
}

const policy = csp([...allHashes])
writeFileSync(
  join(dist, '_headers'),
  `/*
  Content-Security-Policy: ${policy}; frame-ancestors 'none'
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()
  Cross-Origin-Opener-Policy: same-origin

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/media/*
  Cache-Control: public, max-age=2592000

/models/*
  Cache-Control: public, max-age=2592000

/sw.js
  Cache-Control: no-cache

/index.html
  Cache-Control: no-cache
`,
)

writeFileSync(join(dist, '_redirects'), '/*  /index.html  200\n')

// Sitemap: app routes plus every fully detailed exercise.
const data = JSON.parse(readFileSync(join(dist, 'data/app-data.json'), 'utf8'))
const routes = ['', 'planner', 'insights', 'about', 'credits', 'dataset', 'terms', 'privacy', 'disclaimer']
const esc = (s) => s.replace(/&/g, '&amp;')
const urls = [
  ...routes.map((r) => `${SITE}${r}`),
  ...data.exercises.filter((e) => e.coverage === 'full').map((e) => `${SITE}?e=${encodeURIComponent(e.id)}`),
]
const lastmod = (data.meta?.generatedAt || new Date().toISOString()).slice(0, 10)
writeFileSync(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${esc(u)}</loc><lastmod>${lastmod}</lastmod></url>`)
    .join('\n')}\n</urlset>\n`,
)
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /sketches\n\nSitemap: ${SITE}sitemap.xml\n`)

console.log(`postbuild: CSP (${allHashes.size} inline script hashes), _headers, _redirects, sitemap (${urls.length} urls) for ${SITE}`)
