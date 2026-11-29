import type { AnimationFilter, AppData, Exercise } from './types'
import { BASE } from './assets'
import { hasShowcase, isFull } from './assets'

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
  const hits = data.exercises.filter((e) => {
    if (filters.category && e.category !== filters.category) return false
    if (filters.animation === 'yes' && !hasShowcase(e)) return false
    if (filters.animation === 'no' && hasShowcase(e)) return false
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
  if (!q) return hits
  return hits
    .map((e) => ({ e, s: rankExercise(e, q) }))
    .sort((a, b) => b.s - a.s || a.e.name.en.localeCompare(b.e.name.en))
    .map((x) => x.e)
}

export function rankExercise(e: Exercise, raw: string): number {
  const q = raw.trim().toLowerCase()
  if (!q) return hasShowcase(e) ? 1 : 0
  const name = e.name.en.toLowerCase()
  const id = e.id.toLowerCase()
  let s = 0
  if (name === q || id === q) s += 100
  else if (name.startsWith(q) || id.startsWith(q)) s += 80
  else if (name.includes(q)) s += 50
  else if ((e.synonyms ?? []).some((x) => x.toLowerCase().includes(q))) s += 30
  else s += 10
  if (hasShowcase(e)) s += 4
  if (e.mediaKind === 'video') s += 3
  else if (e.mediaKind === 'image_loop') s += 2
  if (e.coverage === 'full') s += 1
  return s
}
