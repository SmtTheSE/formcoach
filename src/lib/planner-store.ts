import type { SavedPlan, WorkoutPlan } from './types'

export const SAVED_PLANS_KEY = 'formcoach-saved-plans'
export const MAX_SAVED_PLANS = 12

function isSavedPlan(value: unknown): value is SavedPlan {
  if (!value || typeof value !== 'object') return false
  const row = value as SavedPlan
  return (
    typeof row.id === 'string' &&
    typeof row.name === 'string' &&
    typeof row.savedAt === 'string' &&
    !!row.input &&
    !!row.plan &&
    Array.isArray(row.plan.week)
  )
}

export function loadSavedPlans(): SavedPlan[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(SAVED_PLANS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isSavedPlan)
  } catch {
    return []
  }
}

export function persistSavedPlans(plans: SavedPlan[]): SavedPlan[] {
  const next = plans.slice(0, MAX_SAVED_PLANS)
  localStorage.setItem(SAVED_PLANS_KEY, JSON.stringify(next))
  return next
}

export function savePlan(plans: SavedPlan[], plan: WorkoutPlan, name: string): SavedPlan[] {
  const trimmed = name.trim() || 'Untitled plan'
  const entry: SavedPlan = {
    id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `plan-${Date.now()}`,
    name: trimmed,
    savedAt: new Date().toISOString(),
    input: {
      goal: plan.goal,
      preset: plan.preset,
      days: plan.days,
      minutes: plan.minutes,
      level: plan.level,
      seed: plan.seed,
    },
    plan,
  }
  return persistSavedPlans([entry, ...plans.filter((p) => p.id !== entry.id)])
}

export function deleteSavedPlan(plans: SavedPlan[], id: string): SavedPlan[] {
  return persistSavedPlans(plans.filter((p) => p.id !== id))
}
