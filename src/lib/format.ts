import type { AppData } from './types'

export function labelOf(data: AppData, field: string, value: string | null | undefined): string {
  if (value == null || value === '') return '—'
  if (value === 'bodyweight') return 'Bodyweight'
  const table = data.enumLabels[field]
  if (table && table[value]) return table[value]
  if (field === 'equipment' && data.equipment[value]?.name_en) {
    return data.equipment[value].name_en
  }
  if (field === 'muscle' && data.muscles[value]?.name_en) {
    return data.muscles[value].name_en
  }
  return value.replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export function muscleName(data: AppData, id: string): string {
  return data.muscles[id]?.name_en ?? id.replaceAll('_', ' ')
}

export function listMuscles(data: AppData, ids: string[]): string {
  return ids.map((id) => muscleName(data, id)).join(', ')
}

export function pct(n: number, digits = 1): string {
  return `${(n * 100).toFixed(digits)}%`
}
