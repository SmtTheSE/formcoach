// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { buildPlan } from './planner'
import { deleteSavedPlan, loadSavedPlans, persistSavedPlans, SAVED_PLANS_KEY, savePlan } from './planner-store'
import type { AppData, Exercise } from './types'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const data = JSON.parse(readFileSync(resolve(here, '../../public/data/app-data.json'), 'utf8')) as AppData
const exercises: Exercise[] = data.exercises

afterEach(() => {
  localStorage.removeItem(SAVED_PLANS_KEY)
})

describe('saved plans', () => {
  it('saves, lists, and deletes a generated plan', () => {
    const plan = buildPlan(exercises, { goal: 'hypertrophy', preset: 'full_gym', days: 4, minutes: 45, seed: 11 })
    const saved = savePlan([], plan, 'Push week')
    expect(saved).toHaveLength(1)
    expect(saved[0]!.name).toBe('Push week')
    expect(saved[0]!.plan.week).toHaveLength(4)
    expect(loadSavedPlans()).toHaveLength(1)
    expect(deleteSavedPlan(saved, saved[0]!.id)).toHaveLength(0)
    expect(loadSavedPlans()).toHaveLength(0)
  })

  it('ignores corrupt localStorage instead of inventing plans', () => {
    localStorage.setItem(SAVED_PLANS_KEY, '{not-json')
    expect(loadSavedPlans()).toEqual([])
    persistSavedPlans([])
    localStorage.setItem(SAVED_PLANS_KEY, JSON.stringify([{ id: 1 }]))
    expect(loadSavedPlans()).toEqual([])
  })
})
