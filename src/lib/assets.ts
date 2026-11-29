import type { Character, Exercise } from './types'

export const BASE = import.meta.env.BASE_URL

export function isFull(exercise: Exercise): boolean {
  return exercise.coverage === 'full'
}

export function hasShowcase(exercise: Exercise): boolean {
  return Boolean(exercise.hasShowcase || exercise.media || exercise.animation)
}

export function mediaVideoUrl(exercise: Exercise, character: Character): string | null {
  const media = exercise.media
  if (!media || media.kind !== 'video') return null
  if (media.local) return videoSrc(exercise.id, character)
  return media.videoUrl ?? null
}

export function mediaPoster(exercise: Exercise, character: Character, detail = false): string | null {
  const media = exercise.media
  if (media?.poster) return media.poster
  if (media?.frames?.[0]) return media.frames[0]
  if (exercise.animation || media?.local) {
    return detail ? stillSrc(exercise, character) : thumbSrc(exercise, character, 256)
  }
  return null
}

export function mediaFrames(exercise: Exercise, character: Character): string[] {
  const media = exercise.media
  if (media?.frames && media.frames.length > 0) return media.frames
  const poster = mediaPoster(exercise, character, true)
  return poster ? [poster] : []
}

export function videoSrc(id: string, character: Character): string {
  return `${BASE}assets/video/${character}/${id}.mp4`
}

export function stillSrc(exercise: Exercise, character: Character, variant?: string): string | null {
  if (!isFull(exercise)) return null
  const chosen = variant ?? exercise.classicVariants?.[0] ?? 'start'
  return `${BASE}assets/still/${character}/${exercise.id}-${chosen}.webp`
}

export function thumbSrc(exercise: Exercise, character: Character, size: 128 | 256, variant?: string): string | null {
  if (!isFull(exercise)) return null
  const chosen = variant ?? exercise.classicVariants?.[0] ?? 'start'
  return `${BASE}assets/thumb/${size}/${character}/${exercise.id}-${chosen}.webp`
}

export function stillSrcSet(exercise: Exercise, character: Character): string | undefined {
  const a = thumbSrc(exercise, character, 128)
  const b = thumbSrc(exercise, character, 256)
  const full = stillSrc(exercise, character)
  if (!a || !b || !full) return undefined
  return `${a} 128w, ${b} 256w, ${full} 1024w`
}

export function muscleSrc(image: string): string {
  return `${BASE}assets/muscles/${image}`
}

export function equipmentSrc(image: string): string {
  return `${BASE}assets/equipment/${image}`
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
