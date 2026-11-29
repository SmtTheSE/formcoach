import type { Character, Exercise } from './types'

export const BASE = import.meta.env.BASE_URL

export function animSrc(id: string, character: Character): string {
  return `${BASE}assets/anim/${character}/${id}.webp`
}

export function stillSrc(exercise: Exercise, character: Character, variant?: string): string {
  const chosen = variant ?? exercise.classicVariants[0] ?? 'start'
  return `${BASE}assets/still/${character}/${exercise.id}-${chosen}.webp`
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
