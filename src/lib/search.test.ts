import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { AppData } from './types'
import { rankExercise, searchExercises } from './data'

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
