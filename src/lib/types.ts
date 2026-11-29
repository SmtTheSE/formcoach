export type Locale = 'en' | 'de' | 'es' | 'fr'
export type Character = 'male' | 'female'
export type Theme = 'dark' | 'light'
export type LibraryView = 'table' | 'grid'
export type Goal = 'strength' | 'hypertrophy' | 'fat_loss' | 'mobility'
export type EquipmentPreset = 'full_gym' | 'home_dumbbells' | 'bodyweight'
export type Pattern = 'push' | 'pull' | 'legs' | 'core' | 'conditioning'
export type DayFocus = 'full_body' | 'upper' | 'lower' | 'push' | 'pull' | 'legs'

export type Localized<T> = Record<Locale, T>

export type Relation = {
  to: string
  type: string
}

export type Exercise = {
  id: string
  name: Localized<string>
  description: Localized<string>
  instructions: Localized<string[]>
  tips: Localized<string[]>
  category: string
  forceType: string
  mechanic: string
  difficulty: string
  bodyPart: string
  equipment: string
  equipmentRaw: string | null
  equipmentAlternatives: string[]
  additionalEquipment: string[]
  isBodyweight: boolean
  isUnilateral: boolean
  goals: string[]
  tags: string[]
  primaryMuscles: string[]
  secondaryMuscles: string[]
  relations: Relation[]
  met: number
  animation: boolean
  animationType: string | null
  classicVariants: string[]
  pattern: Pattern
  synonyms: string[]
}

export type Muscle = {
  name_en: string
  name_de?: string
  name_es?: string
  name_fr?: string
  name_scientific?: string
  region?: string
  synonyms?: string[]
  image: string
}

export type Equipment = {
  name_en: string
  name_de?: string
  name_es?: string
  name_fr?: string
  tags?: string[]
  synonyms?: string[]
  image: string
}

export type SimilarHit = { id: string; score: number }

export type Insights = {
  previewCount: number
  catalogCount: number
  share: number
  bodyweight: number
  unilateral: number
  animations: number
  met: { min: number; max: number; mean: number }
  byCategory: Record<string, number>
  byBodyPart: Record<string, number>
  byDifficulty: Record<string, number>
  byForce: Record<string, number>
  byMechanic: Record<string, number>
  byEquipment: Record<string, number>
  byGoal: Record<string, number>
  byTag: Record<string, number>
  catalogByCategory: Record<string, number>
  muscleCoverage: {
    id: string
    name: string
    region: string | null
    asPrimary: number
    asSecondary: number
    image: string | null
  }[]
  relations: { total: number; inside: number }
  qualityNotes: string[]
}

export type AppData = {
  meta: {
    schemaVersion: number
    generatedAt: string
    source: string
    locales: Locale[]
    previewCount: number
    catalogCount: number
    license: string
    credit: string
    repdbUrl: string
    datasetUrl: string
    kaggleNotebook: string
    kaggleDataset: string
  }
  enumLabels: Record<string, Record<string, string>>
  muscles: Record<string, Muscle>
  equipment: Record<string, Equipment>
  exercises: Exercise[]
  similar: Record<string, SimilarHit[]>
  insights: Insights
}

export type PlannedSlot = {
  slot: number
  exerciseId: string
  pattern: Pattern
  sets: number
  reps: string
}

export type PlannedDay = {
  day: number
  focus: DayFocus
  exercises: PlannedSlot[]
}

export type WorkoutPlan = {
  goal: Goal
  preset: EquipmentPreset
  days: number
  minutes: number
  perDay: number
  poolSize: number
  prescription: { sets: number; reps: string; rest: string }
  notes: string[]
  week: PlannedDay[]
}

export type PlannerInput = {
  goal: Goal
  preset: EquipmentPreset
  days: number
  minutes: number
}
