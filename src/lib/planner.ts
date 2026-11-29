import type {
  DayFocus,
  EquipmentPreset,
  Exercise,
  ExperienceLevel,
  Goal,
  Pattern,
  PlannedDay,
  PlannedSlot,
  PlannerInput,
  WorkoutPlan,
} from './types'

export const GOALS: Goal[] = ['hypertrophy', 'strength', 'fat_loss', 'mobility']
export const PRESETS: EquipmentPreset[] = ['full_gym', 'home_dumbbells', 'bodyweight']
export const LEVELS: ExperienceLevel[] = ['any', 'beginner', 'intermediate', 'advanced']
export const LEVEL_LABEL: Record<ExperienceLevel, string> = {
  any: 'Any level',
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
}
export const GOAL_LABEL: Record<Goal, string> = {
  hypertrophy: 'Hypertrophy',
  strength: 'Strength',
  fat_loss: 'Fat loss',
  mobility: 'Mobility',
}
export const PRESET_LABEL: Record<EquipmentPreset, string> = {
  full_gym: 'Full gym',
  home_dumbbells: 'Home dumbbells',
  bodyweight: 'Bodyweight only',
}
export const FOCUS_LABEL: Record<DayFocus, string> = {
  full_body: 'Full body',
  upper: 'Upper',
  lower: 'Lower',
  push: 'Push',
  pull: 'Pull',
  legs: 'Legs',
}

export function restSeconds(rest: string): number {
  const rangeMin = rest.match(/(\d+)\s*[–-]\s*(\d+)\s*min/i)
  if (rangeMin) return Math.round(((Number(rangeMin[1]) + Number(rangeMin[2])) / 2) * 60)
  const rangeSec = rest.match(/(\d+)\s*[–-]\s*(\d+)\s*sec/i)
  if (rangeSec) return Math.round((Number(rangeSec[1]) + Number(rangeSec[2])) / 2)
  const oneMin = rest.match(/(\d+)\s*min/i)
  if (oneMin) return Number(oneMin[1]) * 60
  const oneSec = rest.match(/(\d+)\s*sec/i)
  if (oneSec) return Number(oneSec[1])
  return 60
}

function seedJitter(seed: number, id: string): number {
  if (!seed) return 0
  let h = seed >>> 0
  for (let i = 0; i < id.length; i += 1) h = Math.imul(h ^ id.charCodeAt(i), 2654435761)
  return ((h >>> 0) % 1000) / 1000 * 0.85
}

export function matchesLevel(exercise: Exercise, level: ExperienceLevel = 'any'): boolean {
  if (level === 'any') return true
  const d = exercise.difficulty
  if (!d) return true
  if (level === 'beginner') return d === 'beginner'
  if (level === 'intermediate') return d === 'intermediate' || d === 'beginner'
  return true
}

export function newPlanSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0xffffff)) >>> 0 || 1
}

export const GOAL_RX: Record<
  Goal,
  { sets: number; reps: string; rest: string; preferGoals: string[] }
> = {
  strength: {
    sets: 4,
    reps: '5–6',
    rest: '2–3 min on compounds',
    preferGoals: ['strength', 'hypertrophy'],
  },
  hypertrophy: {
    sets: 3,
    reps: '8–12',
    rest: '60–90 sec',
    preferGoals: ['hypertrophy'],
  },
  fat_loss: {
    sets: 3,
    reps: '12–15',
    rest: '45–60 sec',
    preferGoals: ['endurance', 'hypertrophy'],
  },
  mobility: {
    sets: 2,
    reps: '8–12 or 30–45s holds',
    rest: 'as needed',
    preferGoals: ['mobility', 'rehabilitation'],
  },
}

const PRESET_EQUIPMENT: Record<EquipmentPreset, ReadonlySet<string> | null> = {
  full_gym: null,
  home_dumbbells: new Set([
    'dumbbell',
    'kettlebell',
    'loop_band',
    'ez_bar',
    'pull_up_bar',
    'bodyweight',
  ]),
  bodyweight: new Set(['bodyweight']),
}

export function exercisesForMinutes(minutes: number): number {
  const n = Math.round(minutes / 10)
  return Math.max(3, Math.min(6, n))
}

export function inPreset(exercise: Exercise, preset: EquipmentPreset): boolean {
  // Manifest-only rows lack equipment and programming fields. Do not invent them.
  if (exercise.coverage !== 'full') return false
  const allowed = PRESET_EQUIPMENT[preset]
  if (allowed == null) return true
  const key =
    exercise.equipment ??
    (exercise.isBodyweight || exercise.equipmentRaw == null ? 'bodyweight' : undefined)
  if (!key) return false
  return allowed.has(key)
}

export function splitForDays(days: number): DayFocus[] {
  if (days <= 3) return Array.from({ length: days }, () => 'full_body')
  if (days === 4) return ['upper', 'lower', 'upper', 'lower']
  const cycle: DayFocus[] = ['push', 'pull', 'legs']
  return Array.from({ length: days }, (_, i) => cycle[i % 3]!)
}

export function allowedPatterns(focus: DayFocus): ReadonlySet<Pattern> {
  if (focus === 'full_body') return new Set(['push', 'pull', 'legs', 'core', 'conditioning'])
  if (focus === 'upper') return new Set(['push', 'pull', 'core'])
  if (focus === 'lower') return new Set(['legs', 'core', 'conditioning'])
  if (focus === 'push') return new Set(['push', 'core'])
  if (focus === 'pull') return new Set(['pull', 'core'])
  return new Set(['legs', 'core', 'conditioning'])
}

function scoreExercise(
  row: Exercise,
  goal: Goal,
  needed: ReadonlySet<Pattern>,
  usedIds: Set<string>,
  prevPrimaries: Set<string>,
  seed = 0,
  level: ExperienceLevel = 'any',
): number {
  if (usedIds.has(row.id)) return -1e9
  let score = 0
  if (row.pattern && needed.has(row.pattern)) score += 3
  const prefer = new Set(GOAL_RX[goal].preferGoals)
  score += 1.5 * (row.goals ?? []).filter((g) => prefer.has(g)).length
  if (goal === 'fat_loss' && row.category === 'cardio') score += 2
  if (goal === 'mobility' && row.category === 'stretching') score += 3
  if (row.mechanic === 'compound') score += 0.6
  if (row.hasShowcase) score += 2
  if (row.mediaKind === 'video') score += 0.8
  else if (row.mediaKind === 'image_loop') score += 0.4
  if ((row.primaryMuscles ?? []).some((m) => prevPrimaries.has(m))) score -= 2.5
  if (level === 'advanced' && row.difficulty === 'advanced') score += 0.5
  if (level === 'beginner' && row.difficulty === 'beginner') score += 0.4
  score += seedJitter(seed, row.id)
  return score
}

export function buildPlan(exercises: Exercise[], input: PlannerInput): WorkoutPlan {
  const { goal, preset } = input
  const level: ExperienceLevel = input.level && LEVELS.includes(input.level) ? input.level : 'any'
  const seed = Number.isFinite(input.seed) ? Math.max(0, Math.floor(input.seed ?? 0)) : 0
  const days = Math.max(2, Math.min(6, Math.round(input.days)))
  const minutes = Math.max(20, Math.min(90, Math.round(input.minutes)))
  const perDay = exercisesForMinutes(minutes)
  const equipped = exercises.filter((e) => inPreset(e, preset))
  let pool = equipped.filter((e) => matchesLevel(e, level))
  const notes: string[] = []
  if (level !== 'any' && pool.length < perDay * days) {
    notes.push(
      `Only ${pool.length} ${level} rows were in this equipment pool, so unrated and nearby levels were added to fill the week.`,
    )
    pool = equipped
  }
  const weekFocus = splitForDays(days)
  const used = new Set<string>()
  let prevPrimaries = new Set<string>()

  if (pool.length <= 8) {
    notes.push(
      `The ${preset.replaceAll('_', ' ')} pool only has ${pool.length} exercises. The week will repeat less variety than a broader equipment setup would.`,
    )
  }
  if (goal === 'fat_loss' && !pool.some((e) => e.category === 'cardio')) {
    notes.push('No cardio row is available in this equipment pool, so the fat-loss plan leans on higher-rep strength work only.')
  }
  if (goal === 'mobility' && !pool.some((e) => e.category === 'stretching' || (e.goals ?? []).includes('mobility'))) {
    notes.push('Few mobility or stretching rows are in this pool, so remaining slots are filled with light accessories.')
  }

  const week = weekFocus.map((focus, index) => {
    const patterns = allowedPatterns(focus)
    const chosen: Exercise[] = []
    const dayIds = new Set<string>()
    const primariesToday = new Set<string>()
    let remaining = new Set(patterns)

    for (let slot = 0; slot < perDay; slot += 1) {
      const needed = remaining.size > 0 ? remaining : patterns
      const usedIds = new Set<string>([...used, ...dayIds])
      let eligible = pool.filter((e) => !usedIds.has(e.id) && e.pattern && patterns.has(e.pattern))
      if (eligible.length === 0) {
        eligible = pool.filter((e) => !usedIds.has(e.id))
      }
      if (eligible.length === 0) break

      let best = eligible[0]!
      let bestScore = scoreExercise(best, goal, needed, usedIds, prevPrimaries, seed, level)
      for (const row of eligible.slice(1)) {
        const s = scoreExercise(row, goal, needed, usedIds, prevPrimaries, seed, level)
        if (s > bestScore) {
          best = row
          bestScore = s
        }
      }
      if (bestScore <= -1e8) break
      chosen.push(best)
      dayIds.add(best.id)
      for (const m of best.primaryMuscles ?? []) primariesToday.add(m)
      if (best.pattern) remaining.delete(best.pattern)
      if (pool.length > perDay * 1.2) used.add(best.id)
    }

    prevPrimaries = primariesToday
    const rx = GOAL_RX[goal]
    return {
      day: index + 1,
      focus,
      exercises: chosen.map((e, i) => ({
        slot: i + 1,
        exerciseId: e.id,
        pattern: e.pattern ?? 'core',
        sets: rx.sets,
        reps: rx.reps,
      })),
    }
  })

  return {
    goal,
    preset,
    days,
    minutes,
    perDay,
    poolSize: pool.length,
    prescription: {
      sets: GOAL_RX[goal].sets,
      reps: GOAL_RX[goal].reps,
      rest: GOAL_RX[goal].rest,
      restSeconds: restSeconds(GOAL_RX[goal].rest),
    },
    notes,
    week,
    level,
    seed,
  }
}

export function swapOptions(
  exercises: Exercise[],
  exerciseId: string,
  preset: EquipmentPreset,
  similar: { id: string; score: number }[] = [],
  limit = 4,
): Exercise[] {
  const current = exercises.find((e) => e.id === exerciseId)
  if (!current) return []
  const scoreById = new Map(similar.map((s) => [s.id, s.score]))
  const currentPrimaries = current.primaryMuscles ?? []
  return exercises
    .filter((e) => e.id !== exerciseId && inPreset(e, preset))
    .filter((e) => e.pattern === current.pattern || (e.primaryMuscles ?? []).some((m) => currentPrimaries.includes(m)))
    .sort((a, b) => {
      const sharedA = (a.primaryMuscles ?? []).filter((m) => currentPrimaries.includes(m)).length
      const sharedB = (b.primaryMuscles ?? []).filter((m) => currentPrimaries.includes(m)).length
      if (sharedB !== sharedA) return sharedB - sharedA
      if (Number(b.pattern === current.pattern) !== Number(a.pattern === current.pattern)) {
        return Number(b.pattern === current.pattern) - Number(a.pattern === current.pattern)
      }
      if (Number(b.equipment === current.equipment) !== Number(a.equipment === current.equipment)) {
        return Number(b.equipment === current.equipment) - Number(a.equipment === current.equipment)
      }
      return (scoreById.get(b.id) ?? 0) - (scoreById.get(a.id) ?? 0)
    })
    .slice(0, limit)
}

export function serializePlannerInput(input: PlannerInput): string {
  const params = new URLSearchParams({
    goal: input.goal,
    preset: input.preset,
    days: String(input.days),
    mins: String(input.minutes),
    level: input.level ?? 'any',
  })
  if (input.seed) params.set('seed', String(input.seed))
  return params.toString()
}

export function parsePlannerInput(search: string): PlannerInput {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const goal = (params.get('goal') ?? 'hypertrophy') as Goal
  const preset = (params.get('preset') ?? 'full_gym') as EquipmentPreset
  const level = (params.get('level') ?? 'any') as ExperienceLevel
  const days = Number(params.get('days') ?? 4)
  const minutes = Number(params.get('mins') ?? 45)
  const seed = Number(params.get('seed') ?? 0)
  return {
    goal: GOALS.includes(goal) ? goal : 'hypertrophy',
    preset: PRESETS.includes(preset) ? preset : 'full_gym',
    days: Number.isFinite(days) ? Math.max(2, Math.min(6, Math.round(days))) : 4,
    minutes: Number.isFinite(minutes) ? Math.max(20, Math.min(90, Math.round(minutes))) : 45,
    level: LEVELS.includes(level) ? level : 'any',
    seed: Number.isFinite(seed) ? Math.max(0, Math.floor(seed)) : 0,
  }
}

export function applySwap(plan: WorkoutPlan, day: number, slot: number, nextId: string, nextPattern: Pattern): WorkoutPlan {
  return {
    ...plan,
    week: plan.week.map((d) =>
      d.day !== day
        ? d
        : {
            ...d,
            exercises: d.exercises.map((s) =>
              s.slot !== slot ? s : { ...s, exerciseId: nextId, pattern: nextPattern },
            ),
          },
    ),
  }
}

function usedIdsOnDay(day: PlannedDay): Set<string> {
  return new Set(day.exercises.map((s) => s.exerciseId))
}

export function applyRemove(plan: WorkoutPlan, day: number, slot: number): WorkoutPlan {
  return {
    ...plan,
    week: plan.week.map((d) => {
      if (d.day !== day) return d
      const exercises = d.exercises
        .filter((s) => s.slot !== slot)
        .map((s, i) => ({ ...s, slot: i + 1 }))
      return { ...d, exercises }
    }),
  }
}

export function applyAdd(
  plan: WorkoutPlan,
  exercises: Exercise[],
  day: number,
  nextId: string,
): WorkoutPlan {
  const row = exercises.find((e) => e.id === nextId)
  if (!row) return plan
  return {
    ...plan,
    week: plan.week.map((d) => {
      if (d.day !== day) return d
      if (d.exercises.some((s) => s.exerciseId === nextId)) return d
      const next: PlannedSlot = {
        slot: d.exercises.length + 1,
        exerciseId: nextId,
        pattern: (row.pattern ?? 'other') as Pattern,
        sets: plan.prescription.sets,
        reps: plan.prescription.reps,
      }
      return { ...d, exercises: [...d.exercises, next] }
    }),
  }
}

export function addOptions(
  exercises: Exercise[],
  plan: WorkoutPlan,
  day: number,
  limit = 8,
): Exercise[] {
  const dayPlan = plan.week.find((d) => d.day === day)
  if (!dayPlan) return []
  const used = usedIdsOnDay(dayPlan)
  const needed = allowedPatterns(dayPlan.focus)
  const level = plan.level ?? 'any'
  const pool = exercises.filter(
    (e) => inPreset(e, plan.preset) && matchesLevel(e, level) && !used.has(e.id),
  )
  const prev = new Set(
    dayPlan.exercises.flatMap((s) => {
      const row = exercises.find((e) => e.id === s.exerciseId)
      return row?.primaryMuscles ?? []
    }),
  )
  return [...pool]
    .sort(
      (a, b) =>
        scoreExercise(b, plan.goal, needed, used, prev, plan.seed ?? 0, level) -
        scoreExercise(a, plan.goal, needed, used, prev, plan.seed ?? 0, level),
    )
    .slice(0, limit)
}

function icsEscape(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

function icsDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}${m}${d}`
}

export function planToText(plan: WorkoutPlan, lookup: (id: string) => Exercise | undefined): string {
  const lines = [
    `SokKyaMal ${plan.days}-day ${GOAL_LABEL[plan.goal]} plan`,
    `${PRESET_LABEL[plan.preset]} · ${LEVEL_LABEL[plan.level ?? 'any']} · ${plan.minutes} min · ${plan.prescription.sets} × ${plan.prescription.reps}, rest ${plan.prescription.rest}`,
    '',
  ]
  for (const day of plan.week) {
    lines.push(`Day ${day.day} — ${FOCUS_LABEL[day.focus]}`)
    for (const slot of day.exercises) {
      const row = lookup(slot.exerciseId)
      const name = row?.name.en ?? slot.exerciseId
      lines.push(`  ${slot.slot}. ${name} — ${slot.sets} × ${slot.reps}`)
    }
    lines.push('')
  }
  if (plan.notes.length) {
    lines.push('Notes')
    for (const note of plan.notes) lines.push(`  ${note}`)
  }
  return lines.join('\n').trim() + '\n'
}

export function planToIcs(plan: WorkoutPlan, lookup: (id: string) => Exercise | undefined, start = new Date()): string {
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate())
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  const events: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SokKyaMal//Planner//EN',
    'CALSCALE:GREGORIAN',
  ]
  for (const day of plan.week) {
    const when = new Date(startDay)
    when.setDate(startDay.getDate() + (day.day - 1))
    const end = new Date(when)
    end.setDate(when.getDate() + 1)
    const names = day.exercises
      .map((s) => {
        const row = lookup(s.exerciseId)
        return `${s.slot}. ${row?.name.en ?? s.exerciseId} — ${s.sets} × ${s.reps}`
      })
      .join('\\n')
    const summary = `SokKyaMal Day ${day.day} — ${FOCUS_LABEL[day.focus]}`
    events.push(
      'BEGIN:VEVENT',
      `UID:formcoach-day${day.day}-${plan.seed || 'plan'}@formcoach`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${icsDate(when)}`,
      `DTEND;VALUE=DATE:${icsDate(end)}`,
      `SUMMARY:${icsEscape(summary)}`,
      `DESCRIPTION:${icsEscape(`${plan.prescription.sets} × ${plan.prescription.reps}, rest ${plan.prescription.rest}\\n${names.replace(/\\n/g, '\n')}`)}`,
      'END:VEVENT',
    )
  }
  events.push('END:VCALENDAR')
  return events.join('\r\n') + '\r\n'
}

export function defaultPlanName(plan: WorkoutPlan): string {
  return `${plan.days}-day ${GOAL_LABEL[plan.goal]} · ${PRESET_LABEL[plan.preset]}`
}
