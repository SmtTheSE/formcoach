import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { AppData } from './types'
import { hasShowcase } from './assets'
import { rankExercise, searchExercises } from './data'
import { animationFromShow, applyShowParam, showFromSearchParams } from './library'

const here = dirname(fileURLToPath(import.meta.url))
const data = JSON.parse(readFileSync(resolve(here, '../../public/data/app-data.json'), 'utf8')) as AppData

describe('search ranking', () => {
  it('puts an exact name match first for a known exercise', () => {
    const hits = searchExercises(data, 'Ab Wheel Rollout', {})
    expect(hits.length).toBeGreaterThan(0)
    expect(hits[0]!.name.en.toLowerCase()).toBe('ab wheel rollout')
  })

  it('scores prefix hits above vague contains', () => {
    const wheel = data.exercises.find((e) => e.id === 'ab-wheel-rollout')
    const other = data.exercises.find((e) => e.name.en.toLowerCase().includes('ab') && e.id !== 'ab-wheel-rollout')
    expect(wheel && other).toBeTruthy()
    if (wheel && other) {
      expect(rankExercise(wheel, 'ab wheel')).toBeGreaterThan(rankExercise(other, 'ab wheel'))
    }
  })
})


describe('visual filter', () => {
  it('defaults the library to rows that have a visual', () => {
    const hits = searchExercises(data, '', { animation: 'yes' })
    expect(hits.length).toBe(data.insights.showcaseCount)
    expect(hits.every(hasShowcase)).toBe(true)
    expect(hits.length).toBeLessThan(data.exercises.length)
  })

  it('can show the full catalog or name-only rows', () => {
    const all = searchExercises(data, '', { animation: 'all' })
    const none = searchExercises(data, '', { animation: 'no' })
    expect(all.length).toBe(data.exercises.length)
    expect(none.every((e) => !hasShowcase(e))).toBe(true)
    expect(none.length + (data.insights.showcaseCount ?? 0)).toBe(data.exercises.length)
  })

  it('persists the visual filter in the show search param', () => {
    expect(showFromSearchParams(new URLSearchParams())).toBe('visual')
    expect(showFromSearchParams(new URLSearchParams('show=all'))).toBe('all')
    expect(showFromSearchParams(new URLSearchParams('show=none'))).toBe('none')
    expect(animationFromShow('visual')).toBe('yes')
    expect(animationFromShow('all')).toBe('all')
    expect(animationFromShow('none')).toBe('no')
    const withAll = applyShowParam(new URLSearchParams('e=bench-dips'), 'all')
    expect(withAll.get('show')).toBe('all')
    expect(withAll.get('e')).toBe('bench-dips')
    const back = applyShowParam(withAll, 'visual')
    expect(back.get('show')).toBeNull()
    expect(back.get('e')).toBe('bench-dips')
  })
})
