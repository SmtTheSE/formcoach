import type { Exercise } from './types'

export const BASE = import.meta.env.BASE_URL

export function isFull(exercise: Exercise): boolean {
  return exercise.coverage === 'full'
}

/** Every exercise has a visual: studio render or muscle map. */
export function hasShowcase(_exercise: Exercise): boolean {
  return true
}

/** Consistent realistic studio render (Open Exercise Illustrations, CC0) used as the primary visual. */
export function hasStudioRender(exercise: Exercise): boolean {
  return exercise.media?.source === 'open_illustrations' && Boolean(exercise.media.frames?.length)
}

/** Real exercise video (self-hosted wger or approved Wikimedia clip), shown when there is no studio render. */
export function hasDemoVideo(exercise: Exercise): boolean {
  return exercise.media?.kind === 'video' && Boolean(exercise.media.videoUrl)
}

/** The exercise to borrow a demo from: itself if it has one, else its labelled similar exercise. */
export function demoSource(
  exercise: Exercise,
): { exercise: Exercise; similarTo: string | null; sameMuscles?: boolean } | null {
  if (hasStudioRender(exercise) || hasDemoVideo(exercise)) return { exercise, similarTo: null }
  if (exercise.demo?.media) {
    const borrowed = { ...exercise, media: exercise.demo.media }
    if (hasStudioRender(borrowed) || hasDemoVideo(borrowed)) {
      return { exercise: borrowed, similarTo: exercise.demo.name, sameMuscles: exercise.demo.reason === 'muscle' }
    }
  }
  return null
}

/** Licensed third-party reference media (linked, credited), if any. */
export function hasReferenceMedia(exercise: Exercise): boolean {
  return Boolean(exercise.media && (exercise.media.videoUrl || exercise.media.frames?.length || exercise.media.poster))
}

/** Self-hosted media is stored base-relative (e.g. "media/oi/x/start.webp"). */
export function mediaUrl(url: string): string {
  return /^(https?:|data:|blob:)/.test(url) ? url : `${BASE}${url.replace(/^\//, '')}`
}

export function mediaVideoUrl(exercise: Exercise): string | null {
  const media = exercise.media
  if (!media || media.kind !== 'video' || !media.videoUrl) return null
  return mediaUrl(media.videoUrl)
}

export function mediaPoster(exercise: Exercise): string | null {
  const media = exercise.media
  const u = media?.poster ?? media?.frames?.[0]
  return u ? mediaUrl(u) : null
}

export function mediaFrames(exercise: Exercise): string[] {
  const media = exercise.media
  if (media?.frames && media.frames.length > 0) return media.frames.map(mediaUrl)
  const poster = mediaPoster(exercise)
  return poster ? [poster] : []
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
