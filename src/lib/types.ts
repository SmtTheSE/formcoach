export type Locale = 'en' | 'de' | 'es' | 'fr'
export type Character = 'male' | 'female'
export type Theme = 'dark' | 'light'
export type LibraryView = 'table' | 'grid'
export type Goal = 'strength' | 'hypertrophy' | 'fat_loss' | 'mobility'
export type EquipmentPreset = 'full_gym' | 'home_dumbbells' | 'bodyweight'
export type Pattern = 'push' | 'pull' | 'legs' | 'core' | 'conditioning'
export type DayFocus = 'full_body' | 'upper' | 'lower' | 'push' | 'pull' | 'legs'
export type Coverage = 'full' | 'manifest'
export type AnimationFilter = 'all' | 'yes' | 'no'
export type MediaKind = 'video' | 'image_loop' | 'image' | 'none'

export type SourceRef = {
  id: string
  label: string
  url: string
  license: string
  licenseUrl: string
  role: string
  author?: string
  attribution?: string
  wgerId?: number
}

export type ShowcaseMedia = {
  kind: 'video' | 'image_loop' | 'image'
  source: string
  license: string
  licenseUrl: string
  credit: string
  author?: string
  local?: boolean
  videoUrl?: string
  frames?: string[]
  poster?: string
  /** Original file this self-hosted copy was made from. */
  sourceUrl?: string
  /** What was changed when adapting the original (CC BY-SA requires noting it). */
  changes?: string
  page?: string
}

export type Localized<T> = Record<Locale, T>

export type Relation = {
  to: string
  type: string
}

export type Exercise = {
  id: string
  name: Localized<string>
  category: string
  coverage: Coverage
  animation: boolean
  hasShowcase?: boolean
  mediaKind?: MediaKind
  media?: ShowcaseMedia
  sources?: SourceRef[]
  description?: Localized<string>
  instructions?: Localized<string[]>
  tips?: Localized<string[]>
  forceType?: string
  mechanic?: string
  difficulty?: string
  bodyPart?: string
  equipment?: string
  equipmentRaw?: string | null
  equipmentAlternatives?: string[]
  additionalEquipment?: string[]
  isBodyweight?: boolean
  isUnilateral?: boolean
  goals?: string[]
  tags?: string[]
  primaryMuscles?: string[]
  secondaryMuscles?: string[]
  relations?: Relation[]
  met?: number
  animationType?: string | null
  classicVariants?: string[]
  pattern?: Pattern
  synonyms?: string[]
  /** Closest demonstrated exercise, shown (labelled) when this one has no demo of its own. */
  /** Stand-in demo. `media` is filled in from the referenced exercise when the catalog loads. */
  demo?: { id: string; name: string; reason: 'name' | 'close' | 'muscle'; media?: ShowcaseMedia }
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

export type InventoryFile = {
  path: string
  kind: string
  rows?: number
  files?: number
  inApp?: number
  match?: boolean
  shipped?: boolean
  shippedAs?: string
  note?: string
  fields?: string[]
  countField?: number
  muscles?: number
  equipment?: number
  relationTargets?: number
  resolution?: string
  bytes?: number
  lookups?: number
}

export type InventoryCheck = {
  name: string
  expected: unknown
  actual: unknown
  ok: boolean
}

export type Inventory = {
  sourceRoot: string
  sourceFiles: InventoryFile[]
  checks: InventoryCheck[]
  allChecksPassed: boolean
  app: {
    exercises: number
    fullDetail: number
    manifestOnly: number
    muscles: number
    equipment: number
    relationTargets: number
    showcase?: number
    videos?: number
    imageLoops?: number
    stills?: number
    noMedia?: number
  }
  video?: {
    resolution: number
    files: number
    bytes: number
    source: string
  }
}

export type Insights = {
  previewCount: number
  catalogCount: number
  manifestOnlyCount: number
  share: number
  bodyweight: number
  unilateral: number
  animations: number
  videos?: number
  imageLoops?: number
  stills?: number
  noMedia?: number
  showcaseCount?: number
  fullCount?: number
  byMediaKind?: Record<string, number>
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
  previewByCategory: Record<string, number>
  muscleCoverage: {
    id: string
    name: string
    region: string | null
    asPrimary: number
    asSecondary: number
    image: string | null
  }[]
  relations: { total: number; inside: number; targets: number; targetsInCatalog: number }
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
    datasetUrl?: string
    kaggleNotebook?: string
    videoResolution?: number
    videoSource?: string
    sources?: Record<string, unknown>[]
    coverage?: {
      total: number
      video: number
      imageLoop: number
      image: number
      none: number
      showcase: number
      plannerReady: number
    }
    /** True when this payload is the first-paint slice, not the full catalog. */
    partial?: boolean
    partialCount?: number
  }
  enumLabels: Record<string, Record<string, string>>
  muscles: Record<string, Muscle>
  equipment: Record<string, Equipment>
  relationTargets?: Record<string, { name_en?: string } | string>
  exercises: Exercise[]
  similar: Record<string, SimilarHit[]>
  insights: Insights
  inventory: Inventory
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
  prescription: { sets: number; reps: string; rest: string; restSeconds: number }
  notes: string[]
  week: PlannedDay[]
  level: ExperienceLevel
  seed: number
}

export type ExperienceLevel = 'any' | 'beginner' | 'intermediate' | 'advanced'

export type PlannerInput = {
  goal: Goal
  preset: EquipmentPreset
  days: number
  minutes: number
  level?: ExperienceLevel
  seed?: number
}

export type SavedPlan = {
  id: string
  name: string
  savedAt: string
  input: PlannerInput
  plan: WorkoutPlan
}
