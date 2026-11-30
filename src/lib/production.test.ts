import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { AppData } from './types'
import { BRAND } from './brand'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '../..')
const data = JSON.parse(readFileSync(resolve(root, 'public/data/app-data.json'), 'utf8')) as AppData

const NC = /\b(NC|ND)\b|non-?commercial|no-?deriv/i

describe('production readiness: licensing', () => {
  it('ships no non-commercial or no-derivatives content', () => {
    for (const e of data.exercises) {
      expect(e.media?.license ?? '', e.id).not.toMatch(NC)
      for (const s of e.sources ?? []) expect(s.license, `${e.id}:${s.id}`).not.toMatch(NC)
    }
  })

  it('credits every third-party media item', () => {
    for (const e of data.exercises) {
      if (!e.media) continue
      expect(e.media.credit, e.id).toBeTruthy()
      expect(e.media.license, e.id).toBeTruthy()
      expect(e.media.licenseUrl, e.id).toMatch(/^https:\/\//)
    }
  })

  it('ships no leftover 3D model files', () => {
    expect(existsSync(resolve(root, 'public/models'))).toBe(false)
  })
})

describe('production readiness: media', () => {
  it('self-hosts every studio render it references', () => {
    for (const e of data.exercises) {
      if (e.media?.source !== 'open_illustrations') continue
      for (const f of e.media.frames ?? []) {
        expect(f.startsWith('http'), `${e.id} still hotlinks ${f}`).toBe(false)
        expect(existsSync(resolve(root, 'public', f)), `${e.id}: missing ${f}`).toBe(true)
      }
    }
  })
})

describe('production readiness: videos', () => {
  it('self-hosts every demo video, with poster, credit and a note of changes', () => {
    for (const e of data.exercises) {
      const m = e.media
      if (m?.kind !== 'video') continue
      expect(m.videoUrl?.startsWith('http'), `${e.id} still hotlinks ${m.videoUrl}`).toBe(false)
      expect(existsSync(resolve(root, 'public', m.videoUrl!)), `${e.id}: missing ${m.videoUrl}`).toBe(true)
      expect(existsSync(resolve(root, 'public', m.poster!)), `${e.id}: missing ${m.poster}`).toBe(true)
      expect(m.credit, e.id).toMatch(/adapted:/)
    }
  })
})

describe('production readiness: similar demos', () => {
  it('only borrows real, self-hosted demos from exercises that exist', () => {
    const ids = new Set(data.exercises.map((e) => e.id))
    for (const e of data.exercises) {
      if (!e.demo) continue
      expect(ids.has(e.demo.id), `${e.id} -> ${e.demo.id}`).toBe(true)
      expect(e.demo.id).not.toBe(e.id)
      const m = data.exercises.find((x) => x.id === e.demo!.id)!.media!
      const url = m.kind === 'video' ? m.videoUrl : m.frames?.[0]
      expect(url && !url.startsWith('http'), `${e.id}: demo not self-hosted`).toBe(true)
      expect(m.credit && m.license, e.id).toBeTruthy()
    }
  })

  it('gives every exercise a real demonstration, its own or a labelled stand-in', () => {
    // Rows with nothing comparable in the library (breathing, meditation, swimming...) are listed by hand.
    const overrides = JSON.parse(readFileSync(resolve(root, 'scripts/demo-overrides.json'), 'utf8')) as { _none: string[] }
    const allowed = new Set(overrides._none)
    const bare = data.exercises.filter((e) => {
      if (allowed.has(e.id)) return false
      const m = e.media
      const own = m?.source === 'open_illustrations' || (m?.kind === 'video' && Boolean(m.videoUrl))
      return !own && !e.demo
    })
    expect(bare.map((e) => e.id)).toEqual([])
  })
})

describe('production readiness: brand', () => {
  it('uses the product name everywhere users see it', () => {
    expect(BRAND.name).toBe('SokKyaMal')
    const html = readFileSync(resolve(root, 'index.html'), 'utf8')
    const manifest = readFileSync(resolve(root, 'public/manifest.webmanifest'), 'utf8')
    for (const text of [html, manifest]) {
      expect(text).toContain('SokKyaMal')
      expect(text).not.toContain('FormCoach')
    }
  })
})
