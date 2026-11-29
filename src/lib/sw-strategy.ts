export type FetchPlan = 'bypass' | 'network-first' | 'stale-while-revalidate'

export function isVideoPath(pathname: string, hasRange = false): boolean {
  return (
    hasRange ||
    /\.(mp4|webm|mov|m4v)(\?|$)/i.test(pathname) ||
    pathname.includes('/assets/video/')
  )
}

export function isShellDocumentPath(pathname: string): boolean {
  return (
    pathname.endsWith('/') ||
    pathname.endsWith('/index.html') ||
    /\/formcoach$/.test(pathname)
  )
}

export function isAppDataPath(pathname: string): boolean {
  return /app-data(?:-preview)?\.json$/.test(pathname)
}

/** Mirrors public/sw.js so the update/cache policy can be unit tested. */
export function planServiceWorkerFetch(input: {
  method: string
  origin: string
  url: string
  mode?: string
  destination?: string
  hasRange?: boolean
}): FetchPlan {
  if (input.method !== 'GET') return 'bypass'
  let url: URL
  try {
    url = new URL(input.url, input.origin)
  } catch {
    return 'bypass'
  }
  if (url.origin !== input.origin) return 'bypass'
  if (url.pathname.endsWith('/sw.js')) return 'bypass'
  if (isVideoPath(url.pathname, Boolean(input.hasRange))) return 'bypass'
  const html =
    input.mode === 'navigate' ||
    input.destination === 'document' ||
    isShellDocumentPath(url.pathname)
  if (html || isAppDataPath(url.pathname)) return 'network-first'
  return 'stale-while-revalidate'
}
