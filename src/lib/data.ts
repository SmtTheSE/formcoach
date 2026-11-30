import type { AnimationFilter, AppData, Exercise } from './types'
import { BASE } from './assets'
import { isFull } from './assets'
import { isPartialData } from './media-motion'

let cache: AppData | null = null

export type DataPhase = 'preview' | 'full'

export function resetAppDataCache(): void {
  cache = null
}

async function fetchJson(url: string): Promise<AppData> {
  const res = await fetch(url, { priority: 'high' } as RequestInit & { priority: 'high' })
  if (!res.ok) throw new Error(`Failed to load app data (${res.status})`)
  return hydrateDemos((await res.json()) as AppData)
}

/** The catalog stores only a stand-in demo's id; copy that exercise's media onto it. */
export function hydrateDemos(data: AppData): AppData {
  const media = new Map(data.exercises.map((e) => [e.id, e.media]))
  for (const e of data.exercises) {
    if (!e.demo || e.demo.media) continue
    const m = media.get(e.demo.id)
    if (m) e.demo.media = m
    else delete e.demo
  }
  return data
}

export async function loadAppData(): Promise<AppData> {
  if (cache && !isPartialData(cache)) return cache
  const data = await fetchJson(`${BASE}data/app-data.json`)
  cache = data
  return data
}

/** Yield the first-paint slice as soon as it arrives, then the full catalog. */
export async function loadAppDataProgressive(
  onData: (data: AppData, phase: DataPhase) => void,
): Promise<AppData> {
  if (cache && !isPartialData(cache)) {
    onData(cache, 'full')
    return cache
  }
  if (cache && isPartialData(cache)) onData(cache, 'preview')

  let settled: DataPhase | null = cache && isPartialData(cache) ? 'preview' : null
  const previewUrl = `${BASE}data/app-data-preview.json`
  const fullUrl = `${BASE}data/app-data.json`

  const previewP = fetchJson(previewUrl)
    .then((data) => {
      if (settled === 'full') return
      cache = cache && !isPartialData(cache) ? cache : data
      settled = 'preview'
      onData(data, 'preview')
    })
    .catch(() => undefined)

  const full = await fetchJson(fullUrl).then((data) => {
    cache = data
    settled = 'full'
    onData(data, 'full')
    return data
  })
  await previewP
  return full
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
    if (filters.animation === 'yes' && !isFull(e)) return false
    if (filters.animation === 'no' && isFull(e)) return false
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
  if (!q) return isFull(e) ? 1 : 0
  const name = e.name.en.toLowerCase()
  const id = e.id.toLowerCase()
  let s = 0
  if (name === q || id === q) s += 100
  else if (name.startsWith(q) || id.startsWith(q)) s += 80
  else if (name.includes(q)) s += 50
  else if ((e.synonyms ?? []).some((x) => x.toLowerCase().includes(q))) s += 30
  else s += 10
  if (e.coverage === 'full') s += 4
  return s
}
