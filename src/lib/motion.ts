export const MOTION_KEY = 'formcoach-motion'

export function motionFromStorage(saved: string | null, systemReduced: boolean): boolean {
  if (saved === 'on') return true
  if (saved === 'off') return false
  return !systemReduced
}

export function systemPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function readMotionEnabled(): boolean {
  if (typeof window === 'undefined') return true
  return motionFromStorage(localStorage.getItem(MOTION_KEY), systemPrefersReducedMotion())
}

export function persistMotionEnabled(on: boolean): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(MOTION_KEY, on ? 'on' : 'off')
  document.documentElement.dataset.motion = on ? 'on' : 'off'
}

export function applyMotionAttr(on: boolean): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.motion = on ? 'on' : 'off'
}
