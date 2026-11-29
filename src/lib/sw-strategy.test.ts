import { describe, expect, it } from 'vitest'
import { planServiceWorkerFetch } from './sw-strategy'

const origin = 'https://smtthese.github.io'

describe('service worker fetch plan', () => {
  it('uses network-first for HTML navigations so a new deploy is not pinned by an old shell cache', () => {
    expect(
      planServiceWorkerFetch({
        method: 'GET',
        origin,
        url: `${origin}/formcoach/`,
        mode: 'navigate',
        destination: 'document',
      }),
    ).toBe('network-first')
    expect(
      planServiceWorkerFetch({
        method: 'GET',
        origin,
        url: `${origin}/formcoach/index.html`,
      }),
    ).toBe('network-first')
  })

  it('uses network-first for catalog JSON', () => {
    expect(
      planServiceWorkerFetch({
        method: 'GET',
        origin,
        url: `${origin}/formcoach/data/app-data-preview.json`,
      }),
    ).toBe('network-first')
  })

  it('does not intercept the worker script, cross-origin requests, or videos', () => {
    expect(
      planServiceWorkerFetch({ method: 'GET', origin, url: `${origin}/formcoach/sw.js` }),
    ).toBe('bypass')
    expect(
      planServiceWorkerFetch({
        method: 'GET',
        origin,
        url: 'https://cdn.jsdelivr.net/foo.mp4',
      }),
    ).toBe('bypass')
    expect(
      planServiceWorkerFetch({
        method: 'GET',
        origin,
        url: `${origin}/formcoach/assets/video/foo.mp4`,
      }),
    ).toBe('bypass')
    expect(
      planServiceWorkerFetch({
        method: 'GET',
        origin,
        url: `${origin}/formcoach/clip.mp4`,
        hasRange: true,
      }),
    ).toBe('bypass')
  })

  it('can stale-while-revalidate hashed assets', () => {
    expect(
      planServiceWorkerFetch({
        method: 'GET',
        origin,
        url: `${origin}/formcoach/assets/index-B09Xmgmx.js`,
      }),
    ).toBe('stale-while-revalidate')
  })
})
