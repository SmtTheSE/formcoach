/**
 * FormCoach Sketch: original, procedurally animated figure drawings.
 *
 * Every exercise maps to a motion template (squat, hinge, press...). A template
 * is two key poses described as absolute joint angles on a side-view skeleton;
 * the renderer eases between them. Nothing here is traced from third-party art.
 *
 * Angles are degrees in SVG space: 0 = right, 90 = down, 180 = left, -90 = up.
 * The figure faces right. "Near" limbs are drawn solid, "far" limbs lighter.
 */
import type { Exercise } from './types'

export type Vec = [number, number]

export type Pose = {
  /** Where the chain is pinned, and which joint that is. */
  anchor: 'ankle' | 'hip' | 'hand'
  at: Vec
  torso: number // hip -> shoulder
  head?: number // tilt added to torso for the neck
  ua: number // shoulder -> elbow
  fa: number // elbow -> hand
  th: number // hip -> knee
  sh: number // knee -> ankle
  foot?: number // ankle -> toe
  ua2?: number
  fa2?: number
  th2?: number
  sh2?: number
  foot2?: number
}

export type Prop =
  | 'none'
  | 'barbell'
  | 'dumbbell'
  | 'kettlebell'
  | 'cable'
  | 'band'
  | 'ball'
  | 'plate'

export type Scenery = 'floor' | 'bench' | 'bar' | 'dipbars' | 'seat' | 'box' | 'mat'

export type Focus = 'arms' | 'legs' | 'torso' | 'all'

export type Template = {
  id: string
  label: string
  a: Pose
  b: Pose
  scenery: Scenery
  focus: Focus[]
  /** Seconds for a full A -> B -> A cycle. */
  period?: number
  /** Hold briefly at each end (fraction of half-cycle). */
  hold?: number
}

export const SEG = { torso: 52, ua: 29, fa: 27, th: 40, sh: 40, foot: 13, neck: 15, head: 9 }
export const GROUND = 182
export const VIEW = 200

const STAND: Omit<Pose, 'anchor' | 'at'> = { torso: -90, ua: 90, fa: 90, th: 90, sh: 90 }

function stand(extra: Partial<Pose> = {}): Pose {
  return { anchor: 'ankle', at: [100, GROUND], ...STAND, ...extra }
}

/** Lying on a bench, head to the left. */
function lying(extra: Partial<Pose> = {}): Pose {
  return { anchor: 'hip', at: [126, 124], torso: 180, head: 0, ua: 90, fa: 90, th: 22, sh: 86, ...extra }
}

function seated(extra: Partial<Pose> = {}): Pose {
  return { anchor: 'hip', at: [84, 128], torso: -95, ua: 90, fa: 90, th: 0, sh: 90, ...extra }
}

export const TEMPLATES: Record<string, Template> = {
  squat: {
    id: 'squat',
    label: 'Squat',
    a: stand({ ua: 12, fa: 0 }),
    b: stand({ torso: -58, th: 8, sh: 112, ua: 2, fa: -4 }),
    scenery: 'floor',
    focus: ['legs'],
  },
  squat_bar: {
    id: 'squat_bar',
    label: 'Back squat',
    a: stand({ ua: 140, fa: -60 }),
    b: stand({ torso: -58, th: 8, sh: 112, ua: 168, fa: -32 }),
    scenery: 'floor',
    focus: ['legs'],
  },
  lunge: {
    id: 'lunge',
    label: 'Lunge',
    a: stand({ at: [118, GROUND], th2: 92, sh2: 92 }),
    b: stand({ at: [118, GROUND], th: 0, sh: 90, th2: 112, sh2: 172, foot2: 40 }),
    scenery: 'floor',
    focus: ['legs'],
  },
  hinge: {
    id: 'hinge',
    label: 'Hip hinge',
    a: stand({ at: [92, GROUND] }),
    b: stand({ at: [92, GROUND], torso: -14, th: 68, sh: 96, ua: 90, fa: 90 }),
    scenery: 'floor',
    focus: ['legs', 'torso'],
  },
  swing: {
    id: 'swing',
    label: 'Swing',
    a: stand({ at: [92, GROUND], torso: -18, th: 66, sh: 98, ua: 120, fa: 120 }),
    b: stand({ at: [92, GROUND], torso: -92, ua: -2, fa: -4 }),
    scenery: 'floor',
    focus: ['legs', 'torso'],
    period: 1.6,
  },
  bridge: {
    id: 'bridge',
    label: 'Glute bridge',
    a: { anchor: 'ankle', at: [156, GROUND], torso: 178, head: 0, ua: 178, fa: 178, th: -52, sh: 100 },
    b: { anchor: 'ankle', at: [156, GROUND], torso: 141, head: 20, ua: 172, fa: 178, th: -2, sh: 100 },
    scenery: 'floor',
    focus: ['legs'],
  },
  bench: {
    id: 'bench',
    label: 'Bench press',
    a: lying({ ua: 112, fa: -88 }),
    b: lying({ ua: -90, fa: -90 }),
    scenery: 'bench',
    focus: ['arms', 'torso'],
  },
  fly: {
    id: 'fly',
    label: 'Fly',
    a: lying({ ua: -90, fa: -90 }),
    b: lying({ ua: 100, fa: 96 }),
    scenery: 'bench',
    focus: ['arms', 'torso'],
  },
  pullover: {
    id: 'pullover',
    label: 'Pullover',
    a: lying({ ua: -90, fa: -90 }),
    b: lying({ ua: 185, fa: 185 }),
    scenery: 'bench',
    focus: ['arms', 'torso'],
  },
  overhead: {
    id: 'overhead',
    label: 'Overhead press',
    a: stand({ ua: 100, fa: -82 }),
    b: stand({ ua: -88, fa: -90 }),
    scenery: 'floor',
    focus: ['arms'],
  },
  pushup: {
    id: 'pushup',
    label: 'Push-up',
    a: { anchor: 'hand', at: [58, GROUND], torso: 203, head: 0, ua: 90, fa: 90, th: 23, sh: 23, foot: 100 },
    b: { anchor: 'hand', at: [58, GROUND], torso: 195, head: 0, ua: 32, fa: 116, th: 15, sh: 15, foot: 100 },
    scenery: 'floor',
    focus: ['arms', 'torso'],
  },
  plank: {
    id: 'plank',
    label: 'Plank',
    a: { anchor: 'hand', at: [68, GROUND], torso: 191, head: 0, ua: 70, fa: 0, th: 11, sh: 11, foot: 100 },
    b: { anchor: 'hand', at: [68, GROUND], torso: 189, head: -6, ua: 72, fa: 0, th: 9, sh: 9, foot: 100 },
    scenery: 'mat',
    focus: ['torso'],
    period: 3.6,
  },
  row: {
    id: 'row',
    label: 'Bent-over row',
    a: stand({ at: [74, GROUND], torso: -22, th: 72, sh: 98, ua: 90, fa: 90 }),
    b: stand({ at: [74, GROUND], torso: -22, th: 72, sh: 98, ua: 205, fa: 95 }),
    scenery: 'floor',
    focus: ['arms', 'torso'],
  },
  seated_row: {
    id: 'seated_row',
    label: 'Seated row',
    a: { anchor: 'hip', at: [70, 150], torso: -70, ua: 10, fa: 5, th: -6, sh: 10 },
    b: { anchor: 'hip', at: [70, 150], torso: -92, ua: 165, fa: 2, th: -6, sh: 10 },
    scenery: 'mat',
    focus: ['arms', 'torso'],
  },
  pullup: {
    id: 'pullup',
    label: 'Pull-up',
    a: { anchor: 'hand', at: [104, 8], torso: -92, ua: -92, fa: -92, th: 98, sh: 120 },
    b: { anchor: 'hand', at: [104, 8], torso: -80, ua: 68, fa: -72, th: 100, sh: 125 },
    scenery: 'bar',
    focus: ['arms', 'torso'],
  },
  pulldown: {
    id: 'pulldown',
    label: 'Pulldown',
    a: seated({ ua: -84, fa: -86 }),
    b: seated({ torso: -100, ua: 100, fa: -74 }),
    scenery: 'seat',
    focus: ['arms', 'torso'],
  },
  dip: {
    id: 'dip',
    label: 'Dip',
    a: { anchor: 'hand', at: [100, 104], torso: -90, ua: 90, fa: 90, th: 100, sh: 150 },
    b: { anchor: 'hand', at: [100, 104], torso: -76, ua: 140, fa: 46, th: 104, sh: 152 },
    scenery: 'dipbars',
    focus: ['arms'],
  },
  curl: {
    id: 'curl',
    label: 'Curl',
    a: stand({ ua: 92, fa: 90 }),
    b: stand({ ua: 98, fa: -72 }),
    scenery: 'floor',
    focus: ['arms'],
  },
  triceps: {
    id: 'triceps',
    label: 'Triceps extension',
    a: stand({ torso: -84, ua: 98, fa: -50 }),
    b: stand({ torso: -84, ua: 98, fa: 92 }),
    scenery: 'floor',
    focus: ['arms'],
  },
  triceps_overhead: {
    id: 'triceps_overhead',
    label: 'Overhead extension',
    a: stand({ ua: -100, fa: 110 }),
    b: stand({ ua: -100, fa: -92 }),
    scenery: 'floor',
    focus: ['arms'],
  },
  raise: {
    id: 'raise',
    label: 'Raise',
    a: stand({ ua: 86, fa: 86 }),
    b: stand({ ua: 0, fa: -4 }),
    scenery: 'floor',
    focus: ['arms'],
  },
  rear_raise: {
    id: 'rear_raise',
    label: 'Rear-delt raise',
    a: stand({ at: [78, GROUND], torso: -18, th: 70, sh: 98, ua: 90, fa: 92 }),
    b: stand({ at: [78, GROUND], torso: -18, th: 70, sh: 98, ua: 172, fa: 170 }),
    scenery: 'floor',
    focus: ['arms', 'torso'],
  },
  upright: {
    id: 'upright',
    label: 'Upright row',
    a: stand({ ua: 92, fa: 88 }),
    b: stand({ ua: -12, fa: 118 }),
    scenery: 'floor',
    focus: ['arms'],
  },
  calf: {
    id: 'calf',
    label: 'Calf raise',
    a: stand({ at: [100, GROUND], foot: 0, foot2: 0 }),
    b: stand({ at: [103, GROUND - 8], foot: 38, foot2: 38 }),
    scenery: 'floor',
    focus: ['legs'],
    period: 1.8,
  },
  crunch: {
    id: 'crunch',
    label: 'Crunch',
    a: { anchor: 'hip', at: [108, 172], torso: 180, head: 0, ua: -30, fa: -20, th: -48, sh: 48 },
    b: { anchor: 'hip', at: [108, 172], torso: 222, head: 18, ua: -8, fa: -4, th: -48, sh: 48 },
    scenery: 'mat',
    focus: ['torso'],
  },
  situp: {
    id: 'situp',
    label: 'Sit-up',
    a: { anchor: 'hip', at: [108, 172], torso: 180, head: 0, ua: -40, fa: -30, th: -48, sh: 48 },
    b: { anchor: 'hip', at: [108, 172], torso: 262, head: 10, ua: 10, fa: 6, th: -48, sh: 48 },
    scenery: 'mat',
    focus: ['torso'],
  },
  leg_raise: {
    id: 'leg_raise',
    label: 'Leg raise',
    a: { anchor: 'hip', at: [92, 172], torso: 180, head: 0, ua: 0, fa: 0, th: -4, sh: -4, foot: -80 },
    b: { anchor: 'hip', at: [92, 172], torso: 180, head: 0, ua: 0, fa: 0, th: -84, sh: -84, foot: 0 },
    scenery: 'mat',
    focus: ['torso', 'legs'],
  },
  hanging_raise: {
    id: 'hanging_raise',
    label: 'Hanging raise',
    a: { anchor: 'hand', at: [100, 8], torso: -90, ua: -90, fa: -90, th: 95, sh: 125 },
    b: { anchor: 'hand', at: [100, 8], torso: -96, ua: -90, fa: -90, th: -4, sh: 70 },
    scenery: 'bar',
    focus: ['torso', 'legs'],
  },
  rotation: {
    id: 'rotation',
    label: 'Rotation',
    a: stand({ torso: -96, ua: -130, fa: -128 }),
    b: stand({ torso: -70, th: 80, sh: 104, ua: 62, fa: 64 }),
    scenery: 'floor',
    focus: ['torso'],
    period: 2,
  },
  kickback: {
    id: 'kickback',
    label: 'Kickback',
    a: stand({ ua: 20, fa: 20, th2: 92, sh2: 92 }),
    b: stand({ torso: -80, ua: 20, fa: 20, th2: 140, sh2: 120, foot2: 60 }),
    scenery: 'floor',
    focus: ['legs'],
  },
  leg_ext: {
    id: 'leg_ext',
    label: 'Leg extension',
    a: seated({ ua: 100, fa: 60, sh: 92 }),
    b: seated({ ua: 100, fa: 60, sh: 4 }),
    scenery: 'seat',
    focus: ['legs'],
  },
  leg_curl: {
    id: 'leg_curl',
    label: 'Leg curl',
    a: seated({ ua: 100, fa: 60, sh: 6 }),
    b: seated({ ua: 100, fa: 60, sh: 112 }),
    scenery: 'seat',
    focus: ['legs'],
  },
  seated_press: {
    id: 'seated_press',
    label: 'Machine press',
    a: seated({ ua: 165, fa: 4 }),
    b: seated({ ua: 2, fa: 0 }),
    scenery: 'seat',
    focus: ['arms', 'torso'],
  },
  march: {
    id: 'march',
    label: 'March',
    a: stand({ ua: 60, fa: 20, ua2: 120, fa2: 100, th: 92, sh: 92, th2: 10, sh2: 92 }),
    b: stand({ ua: 120, fa: 100, ua2: 60, fa2: 20, th: 92, sh: 92, th2: 92, sh2: 92 }),
    scenery: 'floor',
    focus: ['legs', 'all'],
    period: 1.2,
    hold: 0,
  },
  jump: {
    id: 'jump',
    label: 'Jump',
    a: stand({ torso: -60, th: 10, sh: 112, ua: 150, fa: 150 }),
    b: stand({ at: [100, GROUND - 10], ua: -30, fa: -45, foot: 45, foot2: 45 }),
    scenery: 'floor',
    focus: ['legs', 'all'],
    period: 1.3,
  },
  stretch: {
    id: 'stretch',
    label: 'Stretch',
    a: stand({ ua: -80, fa: -82 }),
    b: stand({ at: [92, GROUND], torso: 40, th: 72, sh: 92, ua: 92, fa: 84, head: 16 }),
    scenery: 'mat',
    focus: ['all'],
    period: 4,
    hold: 0.35,
  },
}

/** Ordered keyword rules. First match wins. */
const RULES: [RegExp, string][] = [
  [/\b(foam roll|smr|stretch|mobility|yoga|pose|circles?|release|massage)\b/, 'stretch'],
  [/\b(plank|hollow|bird.?dog|dead.?bug|l-?sit|wall sit|isometric|hold)\b/, 'plank'],
  [/\b(muscle.?up|pull.?ups?|chin.?ups?|pullups?|chinups?)\b/, 'pullup'],
  [/\b(pull.?downs?|pulldowns?)\b/, 'pulldown'],
  [/\b(dips?)\b/, 'dip'],
  [/\b(push.?ups?|pushups?|press.?ups?)\b/, 'pushup'],
  [/\b(hanging|toes.?to.?bar|knee raise|captain)\b/, 'hanging_raise'],
  [/\b(leg raise|leg lift|flutter|scissor)/, 'leg_raise'],
  [/\b(sit.?ups?|situps?|v.?ups?|jack.?knife|toe touch)\b/, 'situp'],
  [/\b(crunch(es)?|ab roll|rollout|roll.?out)\b/, 'crunch'],
  [/\b(twist|wood.?chop|chop|rotation|russian|pallof|windmill)\b/, 'rotation'],
  [/\b(calf|calves|heel raise|tibialis)\b/, 'calf'],
  [/\bleg extensions?\b/, 'leg_ext'],
  [/\b(leg curl|hamstring curl|nordic)\b/, 'leg_curl'],
  [/\b(hip thrust|bridge|glute raise)\b/, 'bridge'],
  [/\b(triceps? kickback|skull|lying triceps|french press)\b/, 'triceps'],
  [/\b(overhead (triceps|extension)|triceps? overhead)\b/, 'triceps_overhead'],
  [/\b(kickback|donkey|hydrant|abduct|adduct|clam)\b/, 'kickback'],
  [/\b(swing)\b/, 'swing'],
  [/\b(deadlift|rdl|romanian|good.?morning|hyperextension|back extension|hinge|clean|snatch|pull.?through)\b/, 'hinge'],
  [/\b(lunge|split squat|step.?up|bulgarian|curtsy|cossack)\b/, 'lunge'],
  [/\b(jump squat|squat jump|box jump|burpee|jumping|jack|hop|bound|skip|plyo)\b/, 'jump'],
  [/\b(squat|leg press|hack|sissy|wall ball|thruster)\b/, 'squat'],
  [/\b(jump|box)\b/, 'jump'],
  [/\b(run|sprint|jog|walk|carry|march|climber|bike|cycling|elliptical|stair|rowing|rower|treadmill|sled)\b/, 'march'],
  [/\b(rear delt|reverse fly|reverse flye|face pull|bent.?over (lateral|fly))/, 'rear_raise'],
  [/\b(pec deck|fly|flye|flyes|crossover)\b/, 'fly'],
  [/\bpullover\b/, 'pullover'],
  [/\b(upright row|shrug|high pull)\b/, 'upright'],
  [/\b(lateral raise|front raise|side raise|raise|y.?raise)\b/, 'raise'],
  [/\b(seated row|cable row|machine row|low row|inverted row)\b/, 'seated_row'],
  [/\brows?\b/, 'row'],
  [/\b(pushdown|press.?down|triceps?|extension)\b/, 'triceps'],
  [/\bcurls?\b/, 'curl'],
  [/\b(chest press|machine press)\b/, 'seated_press'],
  [/\b(bench|floor press|incline press|decline press|chest)\b/, 'bench'],
  [/\b(overhead|shoulder press|military|push press|arnold|jerk|landmine press|press(es)?)\b/, 'overhead'],
]

const PATTERN_FALLBACK: Record<string, string> = {
  push: 'pushup',
  pull: 'row',
  legs: 'squat',
  core: 'crunch',
  conditioning: 'march',
}

export function templateIdFor(exercise: Pick<Exercise, 'name' | 'pattern' | 'category' | 'equipment' | 'bodyPart'>): string {
  const raw = (exercise.name?.en ?? '').toLowerCase()
  // Second pass drops a trailing "s" so "lunges", "rows", "squats" match too.
  const names = [raw, raw.replace(/(?<=[a-z]{3})s\b/g, '')]
  if (exercise.category === 'stretching') return 'stretch'
  const name = raw
  const hit = (re: RegExp) => names.some((n) => re.test(n))
  for (const [re, id] of RULES) {
    if (hit(re)) {
      if (id === 'squat' && /barbell|smith|back squat|front squat/.test(name)) return 'squat_bar'
      if (id === 'squat' && exercise.equipment && /barbell|smith/.test(exercise.equipment)) return 'squat_bar'
      if (id === 'bench' && /machine/.test(name)) return 'seated_press'
      return id
    }
  }
  if (exercise.category === 'cardio') return 'march'
  if (exercise.category === 'plyometrics') return 'jump'
  if (exercise.bodyPart === 'upper_arms') return 'curl'
  if (exercise.bodyPart === 'lower_legs') return 'calf'
  return PATTERN_FALLBACK[exercise.pattern ?? ''] ?? 'stretch'
}

export function propFor(exercise: Pick<Exercise, 'equipment' | 'name'>, template: string): Prop {
  const eq = (exercise.equipment ?? '').toLowerCase()
  const name = (exercise.name?.en ?? '').toLowerCase()
  if (['pullup', 'hanging_raise', 'dip', 'plank', 'pushup', 'stretch', 'march', 'jump', 'leg_ext', 'leg_curl', 'pulldown', 'seated_press', 'seated_row', 'kickback', 'bridge', 'crunch', 'leg_raise', 'calf'].includes(template)) {
    if (template === 'pulldown' || template === 'seated_row') return 'cable'
    return 'none'
  }
  if (/barbell|ez_bar|smith|trap_bar/.test(eq) || /barbell|ez.?bar|smith/.test(name)) return 'barbell'
  if (/dumbbell/.test(eq) || /dumbbell/.test(name)) return 'dumbbell'
  if (/kettlebell/.test(eq) || /kettlebell/.test(name)) return 'kettlebell'
  if (/cable/.test(eq) || /cable/.test(name)) return 'cable'
  if (/band/.test(eq) || /band/.test(name)) return 'band'
  if (/medicine|ball/.test(eq) || /medicine ball|med ball/.test(name)) return 'ball'
  if (/plate/.test(eq) || /plate/.test(name)) return 'plate'
  return 'none'
}

/** Muscles highlighted when the exercise row has none we can draw. */
export const TEMPLATE_MUSCLES: Record<string, [string[], string[]]> = {
  squat: [['quadriceps', 'gluteus_maximus'], ['hamstrings', 'erector_spinae']],
  squat_bar: [['quadriceps', 'gluteus_maximus'], ['hamstrings', 'erector_spinae']],
  lunge: [['quadriceps', 'gluteus_maximus'], ['hamstrings']],
  hinge: [['hamstrings', 'gluteus_maximus'], ['erector_spinae']],
  swing: [['gluteus_maximus', 'hamstrings'], ['erector_spinae', 'anterior_deltoid']],
  bridge: [['gluteus_maximus'], ['hamstrings']],
  bench: [['pectoralis_major'], ['triceps_brachii', 'anterior_deltoid']],
  fly: [['pectoralis_major'], ['anterior_deltoid']],
  pullover: [['latissimus_dorsi'], ['pectoralis_major', 'triceps_brachii']],
  overhead: [['anterior_deltoid', 'lateral_deltoid'], ['triceps_brachii', 'trapezius']],
  pushup: [['pectoralis_major'], ['triceps_brachii', 'anterior_deltoid', 'rectus_abdominis']],
  plank: [['rectus_abdominis'], ['obliques', 'anterior_deltoid']],
  row: [['latissimus_dorsi', 'rhomboids'], ['biceps_brachii', 'posterior_deltoid']],
  seated_row: [['latissimus_dorsi', 'rhomboids'], ['biceps_brachii']],
  pullup: [['latissimus_dorsi'], ['biceps_brachii', 'rhomboids']],
  pulldown: [['latissimus_dorsi'], ['biceps_brachii']],
  dip: [['triceps_brachii'], ['pectoralis_major', 'anterior_deltoid']],
  curl: [['biceps_brachii'], ['forearm_flexors']],
  triceps: [['triceps_brachii'], []],
  triceps_overhead: [['triceps_brachii'], []],
  raise: [['lateral_deltoid', 'anterior_deltoid'], ['trapezius']],
  rear_raise: [['posterior_deltoid'], ['rhomboids', 'trapezius']],
  upright: [['lateral_deltoid', 'trapezius'], ['biceps_brachii']],
  calf: [['gastrocnemius'], ['soleus']],
  crunch: [['rectus_abdominis'], ['obliques']],
  situp: [['rectus_abdominis'], ['hip_flexors']],
  leg_raise: [['rectus_abdominis', 'hip_flexors'], []],
  hanging_raise: [['rectus_abdominis', 'hip_flexors'], ['forearm_flexors']],
  rotation: [['obliques'], ['rectus_abdominis']],
  kickback: [['gluteus_maximus'], ['hamstrings']],
  leg_ext: [['quadriceps'], []],
  leg_curl: [['hamstrings'], ['gastrocnemius']],
  seated_press: [['pectoralis_major'], ['triceps_brachii']],
  march: [['quadriceps', 'gastrocnemius'], ['gluteus_maximus']],
  jump: [['quadriceps', 'gluteus_maximus'], ['gastrocnemius']],
  stretch: [['hamstrings'], ['erector_spinae']],
}

export type SketchSpec = { template: Template; prop: Prop }

export function sketchFor(exercise: Exercise): SketchSpec {
  const id = templateIdFor(exercise)
  const template = TEMPLATES[id] ?? TEMPLATES.stretch
  return { template, prop: propFor(exercise, template.id) }
}

// ---------------------------------------------------------------------------
// Kinematics

const rad = (d: number) => (d * Math.PI) / 180
const dir = (d: number): Vec => [Math.cos(rad(d)), Math.sin(rad(d))]
const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k]

export type Skeleton = {
  head: Vec
  neck: Vec
  shoulder: Vec
  hip: Vec
  elbow: Vec
  hand: Vec
  knee: Vec
  ankle: Vec
  toe: Vec
  elbow2: Vec
  hand2: Vec
  knee2: Vec
  ankle2: Vec
  toe2: Vec
}

export function solve(p: Pose): Skeleton {
  let hip: Vec
  let shoulder: Vec
  let elbow: Vec
  let hand: Vec
  let knee: Vec
  let ankle: Vec
  if (p.anchor === 'ankle') {
    ankle = p.at
    knee = add(ankle, dir(p.sh), -SEG.sh)
    hip = add(knee, dir(p.th), -SEG.th)
    shoulder = add(hip, dir(p.torso), SEG.torso)
    elbow = add(shoulder, dir(p.ua), SEG.ua)
    hand = add(elbow, dir(p.fa), SEG.fa)
  } else if (p.anchor === 'hand') {
    hand = p.at
    elbow = add(hand, dir(p.fa), -SEG.fa)
    shoulder = add(elbow, dir(p.ua), -SEG.ua)
    hip = add(shoulder, dir(p.torso), -SEG.torso)
    knee = add(hip, dir(p.th), SEG.th)
    ankle = add(knee, dir(p.sh), SEG.sh)
  } else {
    hip = p.at
    shoulder = add(hip, dir(p.torso), SEG.torso)
    elbow = add(shoulder, dir(p.ua), SEG.ua)
    hand = add(elbow, dir(p.fa), SEG.fa)
    knee = add(hip, dir(p.th), SEG.th)
    ankle = add(knee, dir(p.sh), SEG.sh)
  }
  const neckDir = p.torso + (p.head ?? 0)
  const neck = add(shoulder, dir(neckDir), 4)
  const head = add(shoulder, dir(neckDir), SEG.neck)
  const toe = add(ankle, dir(p.foot ?? 0), SEG.foot)
  const elbow2 = add(shoulder, dir(p.ua2 ?? p.ua), SEG.ua)
  const hand2 = add(elbow2, dir(p.fa2 ?? p.fa), SEG.fa)
  const knee2 = add(hip, dir(p.th2 ?? p.th), SEG.th)
  const ankle2 = add(knee2, dir(p.sh2 ?? p.sh), SEG.sh)
  const toe2 = add(ankle2, dir(p.foot2 ?? p.foot ?? 0), SEG.foot)
  return { head, neck, shoulder, hip, elbow, hand, knee, ankle, toe, elbow2, hand2, knee2, ankle2, toe2 }
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Shortest-path angle interpolation. */
function lerpAngle(a: number, b: number, t: number) {
  let d = ((b - a + 540) % 360) - 180
  if (d === -180 && b > a) d = 180
  return a + d * t
}

const ANGLES = ['torso', 'head', 'ua', 'fa', 'th', 'sh', 'foot', 'ua2', 'fa2', 'th2', 'sh2', 'foot2'] as const

export function blend(a: Pose, b: Pose, t: number): Pose {
  const out: Pose = { ...a, at: [lerp(a.at[0], b.at[0], t), lerp(a.at[1], b.at[1], t)] }
  for (const k of ANGLES) {
    const av = a[k] ?? (k.endsWith('2') ? a[k.slice(0, -1) as 'ua'] : k === 'head' || k === 'foot' ? 0 : undefined)
    const bv = b[k] ?? (k.endsWith('2') ? b[k.slice(0, -1) as 'ua'] : k === 'head' || k === 'foot' ? 0 : undefined)
    if (av === undefined || bv === undefined) continue
    ;(out as Record<string, unknown>)[k] = lerpAngle(av, bv, t)
  }
  return out
}

/** 0..1 phase -> eased 0..1..0 with optional holds at both ends. */
export function easeCycle(phase: number, hold = 0.12): number {
  const p = phase - Math.floor(phase)
  const half = p < 0.5 ? p * 2 : (1 - p) * 2 // 0..1..0 linear
  const h = Math.min(Math.max(hold, 0), 0.45)
  const x = Math.min(Math.max((half - h) / (1 - 2 * h), 0), 1)
  return x * x * (3 - 2 * x)
}

export function poseAt(template: Template, phase: number): Skeleton {
  const t = easeCycle(phase, template.hold ?? 0.12)
  return solve(blend(template.a, template.b, t))
}

/** Stable small offset per id so a grid of sketches doesn't move in lockstep. */
export function phaseOffset(id: string): number {
  let h = 0
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
  return (h % 1000) / 1000
}
