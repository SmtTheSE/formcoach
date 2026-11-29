import type { Exercise } from './types'

export const BASE = import.meta.env.BASE_URL

export function isFull(exercise: Exercise): boolean {
  return exercise.coverage === 'full'
}

/** Every exercise has an original FormCoach sketch. */
export function hasShowcase(_exercise: Exercise): boolean {
  return true
}

/** Consistent realistic studio render (Open Exercise Illustrations, CC0) used as the primary visual. */
export function hasStudioRender(exercise: Exercise): boolean {
  return exercise.media?.source === 'open_illustrations' && Boolean(exercise.media.frames?.length)
}

/** Licensed third-party reference media (linked, credited), if any. */
export function hasReferenceMedia(exercise: Exercise): boolean {
  return Boolean(exercise.media && (exercise.media.videoUrl || exercise.media.frames?.length || exercise.media.poster))
}

export function mediaVideoUrl(exercise: Exercise): string | null {
  const media = exercise.media
  if (!media || media.kind !== 'video') return null
  return media.videoUrl ?? null
}

export function mediaPoster(exercise: Exercise): string | null {
  const media = exercise.media
  return media?.poster ?? media?.frames?.[0] ?? null
}

export function mediaFrames(exercise: Exercise): string[] {
  const media = exercise.media
  if (media?.frames && media.frames.length > 0) return media.frames
  const poster = mediaPoster(exercise)
  return poster ? [poster] : []
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
