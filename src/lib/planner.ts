import type {
  DayFocus,
  EquipmentPreset,
  Exercise,
  Goal,
  Pattern,
  PlannerInput,
  WorkoutPlan,
} from './types'

export const GOALS: Goal[] = ['hypertrophy', 'strength', 'fat_loss', 'mobility']
export const PRESETS: EquipmentPreset[] = ['full_gym', 'home_dumbbells', 'bodyweight']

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
  return score
}

export function buildPlan(exercises: Exercise[], input: PlannerInput): WorkoutPlan {
  const { goal, preset } = input
  const days = Math.max(2, Math.min(6, Math.round(input.days)))
  const minutes = Math.max(20, Math.min(90, Math.round(input.minutes)))
  const perDay = exercisesForMinutes(minutes)
  const pool = exercises.filter((e) => inPreset(e, preset))
  const weekFocus = splitForDays(days)
  const used = new Set<string>()
  let prevPrimaries = new Set<string>()
  const notes: string[] = []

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
      let bestScore = scoreExercise(best, goal, needed, usedIds, prevPrimaries)
      for (const row of eligible.slice(1)) {
        const s = scoreExercise(row, goal, needed, usedIds, prevPrimaries)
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
    },
    notes,
    week,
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
  })
  return params.toString()
}

export function parsePlannerInput(search: string): PlannerInput {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search)
  const goal = (params.get('goal') ?? 'hypertrophy') as Goal
  const preset = (params.get('preset') ?? 'full_gym') as EquipmentPreset
  const days = Number(params.get('days') ?? 4)
  const minutes = Number(params.get('mins') ?? 45)
  return {
    goal: GOALS.includes(goal) ? goal : 'hypertrophy',
    preset: PRESETS.includes(preset) ? preset : 'full_gym',
    days: Number.isFinite(days) ? Math.max(2, Math.min(6, Math.round(days))) : 4,
    minutes: Number.isFinite(minutes) ? Math.max(20, Math.min(90, Math.round(minutes))) : 45,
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
