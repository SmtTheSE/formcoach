export const MOTION_KEY = 'formcoach-motion'
export const MOTION_EVENT = 'formcoach-motion'

export type MotionChangeDetail = { on: boolean; toast?: boolean }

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
  try {
    return motionFromStorage(localStorage.getItem(MOTION_KEY), systemPrefersReducedMotion())
  } catch {
    return true
  }
}

export function applyMotionAttr(on: boolean): void {
  if (typeof document === 'undefined') return
  document.documentElement.dataset.motion = on ? 'on' : 'off'
}

export function pauseAllVideos(): void {
  if (typeof document === 'undefined') return
  document.querySelectorAll('video').forEach((node) => {
    if (!(node instanceof HTMLVideoElement)) return
    node.pause()
    try {
      if (node.readyState >= 1) node.currentTime = 0
    } catch {
      // Ignore seeks on a detached or not-yet-ready element.
    }
  })
}

export function persistMotionEnabled(on: boolean, opts?: { toast?: boolean }): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(MOTION_KEY, on ? 'on' : 'off')
  } catch {
    // Private mode may block storage; still apply the in-memory preference.
  }
  applyMotionAttr(on)
  if (!on) pauseAllVideos()
  window.dispatchEvent(
    new CustomEvent<MotionChangeDetail>(MOTION_EVENT, {
      detail: { on, toast: opts?.toast ?? true },
    }),
  )
}
