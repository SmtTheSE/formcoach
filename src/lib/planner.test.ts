import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { AppData, Exercise } from './types'
import {
  allowedPatterns,
  applyAdd,
  applyRemove,
  applySwap,
  buildPlan,
  exercisesForMinutes,
  inPreset,
  parsePlannerInput,
  planToIcs,
  planToText,
  restSeconds,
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
    const options = swapOptions(exercises, 'dumbbell-bicep-curl', 'full_gym', data.similar['dumbbell-bicep-curl'], 4)
    expect(options.length).toBeGreaterThan(0)
    expect(options.every((e) => e.id !== 'dumbbell-bicep-curl')).toBe(true)
    expect(options.some((e) => e.pattern === 'pull' || e.primaryMuscles.includes('biceps_brachii'))).toBe(true)
  })
})

describe('shareable URL state', () => {
  it('round-trips planner inputs and rejects unknown values', () => {
    const raw = { goal: 'strength' as const, preset: 'home_dumbbells' as const, days: 3, minutes: 40 }
    const parsed = parsePlannerInput(serializePlannerInput(raw))
    expect(parsed).toEqual({ ...raw, level: 'any', seed: 0 })
    expect(parsePlannerInput('goal=laser&preset=cannon&days=99&mins=5')).toEqual({
      goal: 'hypertrophy',
      preset: 'full_gym',
      days: 6,
      minutes: 20,
      level: 'any',
      seed: 0,
    })
    expect(parsePlannerInput('goal=strength&preset=full_gym&days=4&mins=45&level=beginner&seed=42')).toMatchObject({
      level: 'beginner',
      seed: 42,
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


describe('restSeconds', () => {
  it('parses rest ranges into a countdown length', () => {
    expect(restSeconds('60–90 sec')).toBe(75)
    expect(restSeconds('2–3 min on compounds')).toBe(150)
    expect(restSeconds('45–60 sec')).toBe(53)
    expect(restSeconds('as needed')).toBe(60)
  })
})

describe('seeded plans', () => {
  it('stays stable for the same seed and changes when the seed changes', () => {
    const input = { goal: 'hypertrophy' as const, preset: 'full_gym' as const, days: 4, minutes: 45, seed: 7 }
    const a = buildPlan(exercises, input)
    const b = buildPlan(exercises, input)
    const c = buildPlan(exercises, { ...input, seed: 99 })
    expect(a.week.flatMap((d) => d.exercises.map((s) => s.exerciseId))).toEqual(
      b.week.flatMap((d) => d.exercises.map((s) => s.exerciseId)),
    )
    expect(a.week.flatMap((d) => d.exercises.map((s) => s.exerciseId))).not.toEqual(
      c.week.flatMap((d) => d.exercises.map((s) => s.exerciseId)),
    )
    expect(a.prescription.restSeconds).toBe(75)
  })
})

describe('applyAdd and applyRemove', () => {
  it('adds a catalog exercise and removes a slot without inventing rows', () => {
    const plan = buildPlan(exercises, { goal: 'hypertrophy', preset: 'full_gym', days: 4, minutes: 45, seed: 1 })
    const firstDay = plan.week[0]!
    const used = new Set(firstDay.exercises.map((s) => s.exerciseId))
    const extra = exercises.find((e) => e.coverage === 'full' && !used.has(e.id))!
    const added = applyAdd(plan, exercises, 1, extra.id)
    expect(added.week[0]!.exercises.at(-1)?.exerciseId).toBe(extra.id)
    expect(added.week[0]!.exercises).toHaveLength(firstDay.exercises.length + 1)
    const removed = applyRemove(added, 1, added.week[0]!.exercises[0]!.slot)
    expect(removed.week[0]!.exercises).toHaveLength(firstDay.exercises.length)
    expect(removed.week[0]!.exercises.map((s) => s.slot)).toEqual(
      removed.week[0]!.exercises.map((_, i) => i + 1),
    )
  })
})

describe('exports', () => {
  it('writes a text plan and an all-day ICS from real slot names', () => {
    const plan = buildPlan(exercises, { goal: 'strength', preset: 'bodyweight', days: 3, minutes: 30, seed: 3 })
    const lookup = (id: string) => exercises.find((e) => e.id === id)
    const first = lookup(plan.week[0]!.exercises[0]!.exerciseId)!
    const text = planToText(plan, lookup)
    expect(text).toContain('SokKyaMal 3-day Strength plan')
    expect(text).toContain(first.name.en)
    const ics = planToIcs(plan, lookup, new Date(2026, 10, 30))
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('SUMMARY:SokKyaMal Day 1')
    expect(ics).toContain('DTSTART;VALUE=DATE:20261130')
  })
})
