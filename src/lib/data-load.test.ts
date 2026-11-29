import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadAppDataProgressive, resetAppDataCache } from './data'
import type { AppData } from './types'

afterEach(() => {
  resetAppDataCache()
  vi.unstubAllGlobals()
})

function jsonResponse(data: unknown, delay = 0): Promise<Response> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } }))
    }, delay)
  })
}

describe('loadAppDataProgressive', () => {
  it('yields the preview catalog before the full file', async () => {
    const preview = { meta: { partial: true }, exercises: [{ id: 'a' }] }
    const full = { meta: {}, exercises: [{ id: 'a' }, { id: 'b' }] }
    vi.stubGlobal('fetch', (url: string | URL) => {
      const href = String(url)
      if (href.includes('app-data-preview.json')) return jsonResponse(preview, 5)
      if (href.includes('app-data.json')) return jsonResponse(full, 40)
      return Promise.reject(new Error(`unexpected ${href}`))
    })
    const phases: string[] = []
    const result = await loadAppDataProgressive((data: AppData, phase) => {
      phases.push(`${phase}:${data.exercises.length}`)
    })
    expect(phases).toEqual(['preview:1', 'full:2'])
    expect(result.exercises).toHaveLength(2)
  })

  it('skips a late preview if the full catalog already arrived', async () => {
    const preview = { meta: { partial: true }, exercises: [{ id: 'a' }] }
    const full = { meta: {}, exercises: [{ id: 'a' }, { id: 'b' }] }
    vi.stubGlobal('fetch', (url: string | URL) => {
      const href = String(url)
      if (href.includes('app-data-preview.json')) return jsonResponse(preview, 40)
      if (href.includes('app-data.json')) return jsonResponse(full, 5)
      return Promise.reject(new Error(`unexpected ${href}`))
    })
    const phases: string[] = []
    await loadAppDataProgressive((data: AppData, phase) => {
      phases.push(`${phase}:${data.exercises.length}`)
    })
    expect(phases).toEqual(['full:2'])
  })
})
