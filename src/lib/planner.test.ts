import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { AppData, Exercise } from './types'
import {
  allowedPatterns,
  applySwap,
  buildPlan,
  exercisesForMinutes,
  inPreset,
  parsePlannerInput,
  serializePlannerInput,
  splitForDays,
  swapOptions,
} from './planner'

const here = dirname(fileURLToPath(import.meta.url))
const data = JSON.parse(
  readFileSync(resolve(here, '../../public/data/app-data.json'), 'utf8'),
) as AppData
const exercises: Exercise[] = data.exercises

describe('exercisesForMinutes', () => {
  it('maps session length to 3–6 exercises', () => {
    expect(exercisesForMinutes(20)).toBe(3)
    expect(exercisesForMinutes(30)).toBe(3)
    expect(exercisesForMinutes(45)).toBe(5)
    expect(exercisesForMinutes(60)).toBe(6)
    expect(exercisesForMinutes(90)).toBe(6)
  })
})

describe('equipment presets', () => {
  it('uses the enriched catalog for the full-gym pool', () => {
    const pool = exercises.filter((e) => inPreset(e, 'full_gym'))
    expect(pool.length).toBeGreaterThan(200)
    expect(pool.every((e) => e.coverage === 'full')).toBe(true)
  })

  it('limits the bodyweight pool to bodyweight rows', () => {
    const pool = exercises.filter((e) => inPreset(e, 'bodyweight'))
    expect(pool.length).toBeGreaterThan(20)
    expect(pool.every((e) => e.isBodyweight)).toBe(true)
  })

  it('includes bodyweight plus home tools in the home-dumbbells pool', () => {
    const pool = exercises.filter((e) => inPreset(e, 'home_dumbbells'))
    expect(pool.length).toBeGreaterThan(8)
    expect(pool.every((e) =>
      e.isBodyweight || ['dumbbell', 'kettlebell', 'loop_band', 'ez_bar', 'pull_up_bar'].includes(e.equipment),
    )).toBe(true)
    expect(pool.some((e) => e.equipment === 'barbell')).toBe(false)
  })
})

describe('weekly split', () => {
  it('uses full-body sessions for 2–3 days and upper/lower for 4', () => {
    expect(splitForDays(3)).toEqual(['full_body', 'full_body', 'full_body'])
    expect(splitForDays(4)).toEqual(['upper', 'lower', 'upper', 'lower'])
    expect(splitForDays(6)).toEqual(['push', 'pull', 'legs', 'push', 'pull', 'legs'])
  })
})

describe('buildPlan', () => {
  it('fills a 4-day hypertrophy plan from the full gym without leaking patterns onto lower days', () => {
    const plan = buildPlan(exercises, {
      goal: 'hypertrophy',
      preset: 'full_gym',
      days: 4,
      minutes: 45,
    })
    expect(plan.poolSize).toBeGreaterThan(200)
    expect(plan.week).toHaveLength(4)
    expect(plan.prescription.sets).toBe(3)
    expect(plan.prescription.reps).toBe('8–12')
    expect(plan.week.every((d) => d.exercises.length === 5)).toBe(true)
    const lower = plan.week.filter((d) => d.focus === 'lower')
    expect(lower.length).toBe(2)
    for (const day of lower) {
      const allowed = allowedPatterns('lower')
      for (const slot of day.exercises) {
        expect(allowed.has(slot.pattern)).toBe(true)
      }
    }
    const upper = plan.week.filter((d) => d.focus === 'upper')
    for (const day of upper) {
      const allowed = allowedPatterns('upper')
      for (const slot of day.exercises) {
        expect(allowed.has(slot.pattern)).toBe(true)
      }
    }
  })

  it('does not repeat an exercise on the same day', () => {
    const plan = buildPlan(exercises, {
      goal: 'strength',
      preset: 'home_dumbbells',
      days: 3,
      minutes: 45,
    })
    for (const day of plan.week) {
      const ids = day.exercises.map((s) => s.exerciseId)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  it('stays inside the bodyweight pool', () => {
    const plan = buildPlan(exercises, {
      goal: 'fat_loss',
      preset: 'bodyweight',
      days: 3,
      minutes: 30,
    })
    expect(plan.poolSize).toBeGreaterThan(20)
    const allowed = new Set(exercises.filter((e) => e.isBodyweight && e.coverage === 'full').map((e) => e.id))
    for (const day of plan.week) {
      for (const slot of day.exercises) {
        expect(allowed.has(slot.exerciseId)).toBe(true)
      }
    }
  })

  it('uses strength sets and reps when the goal is strength', () => {
    const plan = buildPlan(exercises, {
      goal: 'strength',
      preset: 'full_gym',
      days: 3,
      minutes: 60,
    })
    expect(plan.perDay).toBe(6)
    expect(plan.prescription.sets).toBe(4)
    expect(plan.prescription.reps).toBe('5–6')
  })
})


describe('visual preference', () => {
  it('prefers exercises that have a visual when filling a plan', () => {
    const plan = buildPlan(exercises, {
      goal: 'hypertrophy',
      preset: 'full_gym',
      days: 4,
      minutes: 45,
    })
    const ids = plan.week.flatMap((d) => d.exercises.map((s) => s.exerciseId))
    const withVisual = ids.filter((id) => exercises.find((e) => e.id === id)?.hasShowcase).length
    expect(ids.length).toBeGreaterThan(0)
    expect(withVisual).toBe(ids.length)
  })
})

describe('swapOptions', () => {
  it('prefers same-pattern, shared-primary alternatives', () => {
    const options = swapOptions(exercises, 'bicep-curl', 'full_gym', data.similar['bicep-curl'], 4)
    expect(options.length).toBeGreaterThan(0)
    expect(options.every((e) => e.id !== 'bicep-curl')).toBe(true)
    expect(options.some((e) => e.pattern === 'pull' || e.primaryMuscles.includes('biceps_brachii'))).toBe(true)
  })
})

describe('shareable URL state', () => {
  it('round-trips planner inputs and rejects unknown values', () => {
    const raw = { goal: 'strength' as const, preset: 'home_dumbbells' as const, days: 3, minutes: 40 }
    const parsed = parsePlannerInput(serializePlannerInput(raw))
    expect(parsed).toEqual(raw)
    expect(parsePlannerInput('goal=laser&preset=cannon&days=99&mins=5')).toEqual({
      goal: 'hypertrophy',
      preset: 'full_gym',
      days: 6,
      minutes: 20,
    })
  })
})

describe('applySwap', () => {
  it('replaces a single slot and leaves the rest of the week intact', () => {
    const plan = buildPlan(exercises, {
      goal: 'hypertrophy',
      preset: 'full_gym',
      days: 4,
      minutes: 45,
    })
    const before = plan.week[0]!.exercises[0]!.exerciseId
    const next = exercises.find((e) => e.id !== before)!
    const updated = applySwap(plan, 1, 1, next.id, next.pattern)
    expect(updated.week[0]!.exercises[0]!.exerciseId).toBe(next.id)
    expect(updated.week[0]!.exercises[1]!.exerciseId).toBe(plan.week[0]!.exercises[1]!.exerciseId)
    expect(updated.week[1]!.exercises[0]!.exerciseId).toBe(plan.week[1]!.exercises[0]!.exerciseId)
  })
})
