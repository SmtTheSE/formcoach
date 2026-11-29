import type { AnimationFilter } from './types'

/** Library detail filter, persisted as the `show` search param. Default is fully detailed rows (muscles + equipment). */
export type ShowFilter = 'visual' | 'all' | 'none'

export function showFromSearchParams(params: { get(name: string): string | null }): ShowFilter {
  const show = params.get('show')
  if (show === 'all') return 'all'
  if (show === 'none') return 'none'
  return 'visual'
}

export function animationFromShow(show: ShowFilter): AnimationFilter {
  if (show === 'all') return 'all'
  if (show === 'none') return 'no'
  return 'yes'
}

export function applyShowParam(params: URLSearchParams, show: ShowFilter): URLSearchParams {
  const next = new URLSearchParams(params)
  if (show === 'visual') next.delete('show')
  else next.set('show', show)
  return next
}
