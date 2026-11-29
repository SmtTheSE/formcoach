import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { GROUND, TEMPLATES, VIEW, easeCycle, poseAt, sketchFor, solve, templateIdFor } from './sketch'
import type { AppData, Exercise } from './types'

const here = dirname(fileURLToPath(import.meta.url))
const data = JSON.parse(readFileSync(resolve(here, '../../public/data/app-data.json'), 'utf8')) as AppData

const ex = (name: string, extra: Partial<Exercise> = {}) =>
  ({ id: name, name: { en: name, de: '', es: '', fr: '' }, category: 'strength', coverage: 'full', animation: false, ...extra }) as Exercise

describe('sketch templates', () => {
  it('keep every joint inside the canvas through the whole cycle', () => {
    for (const t of Object.values(TEMPLATES)) {
      for (let i = 0; i <= 20; i++) {
        const s = poseAt(t, i / 20)
        for (const [joint, [x, y]] of Object.entries(s)) {
          expect(Number.isFinite(x) && Number.isFinite(y), `${t.id}.${joint}`).toBe(true)
          expect(x, `${t.id}.${joint}.x`).toBeGreaterThan(-12)
          expect(x, `${t.id}.${joint}.x`).toBeLessThan(VIEW + 12)
          expect(y, `${t.id}.${joint}.y`).toBeGreaterThan(-12)
          expect(y, `${t.id}.${joint}.y`).toBeLessThan(GROUND + 14)
        }
      }
    }
  })

  it('pins the anchored joint exactly', () => {
    const squat = TEMPLATES.squat!
    expect(solve(squat.b).ankle).toEqual(squat.b.at)
    const pull = TEMPLATES.pullup!
    expect(solve(pull.b).hand).toEqual(pull.b.at)
  })

  it('eases from pose A to B and back', () => {
    expect(easeCycle(0)).toBe(0)
    expect(easeCycle(0.5)).toBe(1)
    expect(easeCycle(1)).toBe(0)
  })
})

describe('exercise -> template mapping', () => {
  it.each([
    ['Barbell Back Squat', 'squat_bar'],
    ['Goblet Squat', 'squat'],
    ['Romanian Deadlift', 'hinge'],
    ['Dumbbell Bench Press', 'bench'],
    ['Pull-Up', 'pullup'],
    ['Lat Pulldown', 'pulldown'],
    ['Push-Up', 'pushup'],
    ['Dumbbell Bicep Curl', 'curl'],
    ['Triceps Pushdown', 'triceps'],
    ['Standing Calf Raise', 'calf'],
    ['Walking Lunge', 'lunge'],
    ['Glute Bridge', 'bridge'],
    ['Plank', 'plank'],
    ['Leg Curl', 'leg_curl'],
    ['Leg Extension', 'leg_ext'],
    ['Seated Cable Row', 'seated_row'],
    ['Lateral Raise', 'raise'],
    ['Kettlebell Swing', 'swing'],
  ])('%s -> %s', (name, id) => {
    expect(templateIdFor(ex(name))).toBe(id)
  })

  it('gives every catalog exercise a known template', () => {
    for (const e of data.exercises) {
      expect(TEMPLATES[sketchFor(e).template.id], e.id).toBeDefined()
    }
  })
})

describe('plural names', () => {
  it.each([
    ['Barbell Lunges Walking', 'lunge'],
    ['Bent Over Rows', 'row'],
    ['Goblet Squats', 'squat'],
    ['Hammer Curls', 'curl'],
    ['Bench Presses', 'bench'],
  ])('%s -> %s', (name, id) => {
    expect(templateIdFor(ex(name))).toBe(id)
  })
})

describe('rule order', () => {
  it('maps rear-delt flys to the bent-over raise, not the bench fly', () => {
    expect(templateIdFor(ex('Rear Delt Fly Bent Over'))).toBe('rear_raise')
    expect(templateIdFor(ex('Reverse Fly'))).toBe('rear_raise')
    expect(templateIdFor(ex('Dumbbell Fly'))).toBe('fly')
  })
})
