import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { AppData, Exercise } from './types'
import { isPartialData, loopCanAnimate } from './media-motion'

const here = dirname(fileURLToPath(import.meta.url))
const full = JSON.parse(readFileSync(resolve(here, '../../public/data/app-data.json'), 'utf8')) as AppData
const preview = JSON.parse(
  readFileSync(resolve(here, '../../public/data/app-data-preview.json'), 'utf8'),
) as AppData

function rank(e: Exercise): number {
  return e.mediaKind === 'video' ? 3 : e.mediaKind === 'image_loop' ? 2 : e.hasShowcase ? 1 : 0
}

describe('loopCanAnimate', () => {
  it('starts as soon as two frames are ready', () => {
    expect(loopCanAnimate(0, 3)).toBe(false)
    expect(loopCanAnimate(1, 3)).toBe(false)
    expect(loopCanAnimate(2, 3)).toBe(true)
    expect(loopCanAnimate(3, 3)).toBe(true)
  })

  it('does not animate a single still', () => {
    expect(loopCanAnimate(1, 1)).toBe(false)
    expect(loopCanAnimate(0, 1)).toBe(false)
  })
})

describe('first-paint preview catalog', () => {
  it('is a partial slice of the visual catalog in library order', () => {
    expect(isPartialData(preview)).toBe(true)
    expect(isPartialData(full)).toBe(false)
    expect(preview.exercises).toHaveLength(32)
    expect(preview.exercises.every((e) => e.hasShowcase || e.mediaKind !== 'none')).toBe(true)
    expect(preview.insights.showcaseCount).toBe(full.insights.showcaseCount)
    const expected = [...full.exercises]
      .filter((e) => e.hasShowcase || e.mediaKind === 'video' || e.mediaKind === 'image_loop' || e.mediaKind === 'image')
      .sort((a, b) => rank(b) - rank(a) || a.name.en.localeCompare(b.name.en))
      .slice(0, 32)
      .map((e) => e.id)
    expect(preview.exercises.map((e) => e.id)).toEqual(expected)
  })
})
