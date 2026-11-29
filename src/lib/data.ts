import type { AnimationFilter, AppData, Exercise } from './types'
import { BASE } from './assets'
import { isFull } from './assets'

let cache: AppData | null = null

export async function loadAppData(): Promise<AppData> {
  if (cache) return cache
  const res = await fetch(`${BASE}data/app-data.json`)
  if (!res.ok) throw new Error(`Failed to load app data (${res.status})`)
  cache = (await res.json()) as AppData
  return cache
}

export function byId(data: AppData, id: string): Exercise | undefined {
  return data.exercises.find((e) => e.id === id)
}

export function fullExercises(data: AppData): Exercise[] {
  return data.exercises.filter(isFull)
}

export function searchExercises(
  data: AppData,
  query: string,
  filters: {
    muscle?: string
    equipment?: string
    category?: string
    difficulty?: string
    animation?: AnimationFilter
  },
): Exercise[] {
  const q = query.trim().toLowerCase()
  return data.exercises.filter((e) => {
    if (filters.category && e.category !== filters.category) return false
    if (filters.animation === 'yes' && !e.animation) return false
    if (filters.animation === 'no' && e.animation) return false
    if (filters.difficulty) {
      if (!isFull(e) || e.difficulty !== filters.difficulty) return false
    }
    if (filters.equipment) {
      if (!isFull(e)) return false
      if (filters.equipment === 'bodyweight') {
        if (!e.isBodyweight) return false
      } else if (e.equipment !== filters.equipment) {
        return false
      }
    }
    if (filters.muscle) {
      if (!isFull(e)) return false
      const hit =
        (e.primaryMuscles ?? []).includes(filters.muscle) ||
        (e.secondaryMuscles ?? []).includes(filters.muscle)
      if (!hit) return false
    }
    if (!q) return true
    const hay = [
      e.name.en,
      e.name.de,
      e.name.es,
      e.name.fr,
      e.id,
      e.description?.en ?? '',
      e.category,
      e.bodyPart ?? '',
      e.equipment ?? '',
      ...(e.tags ?? []),
      ...(e.goals ?? []),
      ...(e.synonyms ?? []),
      ...(e.primaryMuscles ?? []),
      ...(e.secondaryMuscles ?? []),
    ]
      .join(' ')
      .toLowerCase()
    return hay.includes(q)
  })
}
