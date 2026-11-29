/**
 * FormCoach figure renderer: turns a solved skeleton into flat-illustration
 * SVG path data (shaped torso, tapered limbs, clothes, shoes, face, muscle
 * highlights, equipment). Pure geometry, no DOM: every part is a path string so
 * the animation loop can update `d` attributes directly.
 */
import type { Prop, Skeleton, Vec } from './sketch'
import { GROUND } from './sketch'

// ---------------------------------------------------------------------------
// Vector helpers

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1]]
const addv = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k]
const len = (a: Vec) => Math.hypot(a[0], a[1]) || 1
const unit = (a: Vec): Vec => {
  const l = len(a)
  return [a[0] / l, a[1] / l]
}
/** Left normal in screen space. For a limb pointing down this points backwards (left). */
const normal = (u: Vec): Vec => [-u[1], u[0]]
const f = (n: number) => (Math.round(n * 10) / 10).toString()
const pt = (p: Vec) => `${f(p[0])} ${f(p[1])}`

/** Tapered capsule from A (radius ra) to B (radius rb). */
export function capsule(a: Vec, b: Vec, ra: number, rb: number): string {
  const u = unit(sub(b, a))
  const n = normal(u)
  const a1 = addv(a, n, ra)
  const b1 = addv(b, n, rb)
  const b2 = addv(b, n, -rb)
  const a2 = addv(a, n, -ra)
  return `M${pt(a1)}L${pt(b1)}A${f(rb)} ${f(rb)} 0 0 0 ${pt(b2)}L${pt(a2)}A${f(ra)} ${f(ra)} 0 0 0 ${pt(a1)}Z`
}

export function circle(c: Vec, r: number): string {
  return `M${f(c[0] - r)} ${f(c[1])}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`
}

/** Ellipse with its major axis along `u`. */
export function ellipse(c: Vec, u: Vec, a: number, b: number): string {
  const rot = (Math.atan2(u[1], u[0]) * 180) / Math.PI
  const p1 = addv(c, u, a)
  const p2 = addv(c, u, -a)
  return `M${pt(p1)}A${f(a)} ${f(b)} ${f(rot)} 0 1 ${pt(p2)}A${f(a)} ${f(b)} ${f(rot)} 0 1 ${pt(p1)}Z`
}

/** Closed Catmull-Rom spline through points. */
export function smoothClosed(ps: Vec[]): string {
  const n = ps.length
  let d = `M${pt(ps[0]!)}`
  for (let i = 0; i < n; i++) {
    const p0 = ps[(i - 1 + n) % n]!
    const p1 = ps[i]!
    const p2 = ps[(i + 1) % n]!
    const p3 = ps[(i + 2) % n]!
    const c1: Vec = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2: Vec = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += `C${pt(c1)} ${pt(c2)} ${pt(p2)}`
  }
  return d + 'Z'
}

// ---------------------------------------------------------------------------
// Body proportions

type Body = {
  /** Torso profile: [t along hip->shoulder, offset] with + = front, - = back. */
  torso: [number, number][]
  shorts: [number, number][]
  thigh: [number, number]
  shin: [number, number]
  upper: [number, number]
  fore: [number, number]
  headR: number
}

const MALE: Body = {
  torso: [
    [-0.06, -10], [0.1, -12], [0.3, -9.4], [0.55, -10.4], [0.8, -11.2], [0.97, -9.6],
    [1.1, -2], [1.1, 2.5],
    [0.97, 9.6], [0.78, 13.4], [0.55, 11.2], [0.3, 9.4], [0.1, 9.8], [-0.06, 8.6], [-0.13, -1],
  ],
  shorts: [
    [-0.06, -9.5], [0.1, -11.5], [0.26, -9], [0.27, -3], [0.27, 3], [0.26, 8.8], [0.1, 9.2], [-0.06, 8], [-0.13, -1],
  ],
  thigh: [7.6, 5.2],
  shin: [5.2, 3.6],
  upper: [5.2, 3.9],
  fore: [3.9, 2.9],
  headR: 10.5,
}

const FEMALE: Body = {
  torso: [
    [-0.06, -10.5], [0.1, -12.8], [0.3, -8], [0.55, -8.6], [0.78, -9], [0.96, -7.6],
    [1.08, 0],
    [0.96, 7.4], [0.74, 13], [0.58, 9.6], [0.3, 7.6], [0.1, 9.4], [-0.06, 8.6], [-0.13, -1],
  ],
  shorts: [
    [-0.06, -10.5], [0.1, -12.8], [0.26, -8.4], [0.27, -3], [0.27, 3], [0.26, 7.8], [0.1, 9.4], [-0.06, 8.6], [-0.13, -1],
  ],
  thigh: [8, 5],
  shin: [5, 3.4],
  upper: [4.5, 3.4],
  fore: [3.4, 2.6],
  headR: 10,
}

// ---------------------------------------------------------------------------
// Muscles

/** Highlight region on a body segment. `t` is along the segment, `side` +1 front / -1 back. */
type MuscleSpot = { seg: 'torso' | 'thigh' | 'shin' | 'upper' | 'fore'; t: number; side: number; a: number; b: number }

const SPOTS: Record<string, MuscleSpot[]> = {
  pectoralis_major: [{ seg: 'torso', t: 0.76, side: 6.8, a: 7.5, b: 4.6 }],
  rectus_abdominis: [{ seg: 'torso', t: 0.42, side: 5.6, a: 9.5, b: 3.2 }],
  obliques: [{ seg: 'torso', t: 0.42, side: 1.5, a: 8.5, b: 3.4 }],
  serratus_anterior: [{ seg: 'torso', t: 0.62, side: 4, a: 4.5, b: 2.6 }],
  latissimus_dorsi: [{ seg: 'torso', t: 0.66, side: -5.4, a: 10, b: 4.2 }],
  trapezius: [{ seg: 'torso', t: 0.95, side: -3.4, a: 5.5, b: 3.6 }],
  rhomboids: [{ seg: 'torso', t: 0.8, side: -6.6, a: 5.5, b: 2.8 }],
  erector_spinae: [{ seg: 'torso', t: 0.34, side: -6.3, a: 9.5, b: 2.6 }],
  gluteus_maximus: [{ seg: 'torso', t: 0.06, side: -7.4, a: 6.5, b: 5 }],
  gluteus_medius: [{ seg: 'torso', t: 0.16, side: -4, a: 4, b: 3 }],
  hip_flexors: [{ seg: 'thigh', t: 0.12, side: 3.2, a: 5, b: 2.6 }],
  quadriceps: [{ seg: 'thigh', t: 0.52, side: 2.4, a: 15, b: 3.8 }],
  hamstrings: [{ seg: 'thigh', t: 0.55, side: -2.6, a: 14, b: 3.4 }],
  adductors: [{ seg: 'thigh', t: 0.35, side: 0, a: 9, b: 2.8 }],
  gastrocnemius: [{ seg: 'shin', t: 0.3, side: -2, a: 9, b: 3.2 }],
  soleus: [{ seg: 'shin', t: 0.55, side: -1.6, a: 7, b: 2.4 }],
  tibialis_anterior: [{ seg: 'shin', t: 0.4, side: 1.6, a: 9, b: 1.8 }],
  anterior_deltoid: [{ seg: 'upper', t: 0.1, side: 2.4, a: 4.8, b: 3.4 }],
  lateral_deltoid: [{ seg: 'upper', t: 0.1, side: 0, a: 5.4, b: 4.2 }],
  posterior_deltoid: [{ seg: 'upper', t: 0.1, side: -2.4, a: 4.8, b: 3.4 }],
  biceps_brachii: [{ seg: 'upper', t: 0.55, side: 1.8, a: 8, b: 2.8 }],
  brachialis: [{ seg: 'upper', t: 0.72, side: 0.8, a: 4.5, b: 2.2 }],
  triceps_brachii: [{ seg: 'upper', t: 0.5, side: -1.9, a: 9, b: 2.8 }],
  forearm_flexors: [{ seg: 'fore', t: 0.35, side: 0.6, a: 7.5, b: 2.6 }],
}

const MUSCLE_ALIAS: Record<string, string> = {
  abs: 'rectus_abdominis',
  transverse_abdominis: 'rectus_abdominis',
  glutes: 'gluteus_maximus',
  lats: 'latissimus_dorsi',
  traps: 'trapezius',
  calves: 'gastrocnemius',
  lower_back: 'erector_spinae',
  forearm_extensors: 'forearm_flexors',
  brachioradialis: 'forearm_flexors',
  pectoralis_minor: 'pectoralis_major',
  teres_major: 'latissimus_dorsi',
  abductors: 'gluteus_medius',
}

export function hasSpot(id: string): boolean {
  return Boolean(SPOTS[MUSCLE_ALIAS[id] ?? id])
}

// ---------------------------------------------------------------------------
// Parts

export type Parts = Record<string, string>

export type FigureOptions = {
  female: boolean
  primary: string[]
  secondary: string[]
  prop: Prop
  /** Pulley / anchor point for cable and band props. */
  anchor: Vec | null
  /** Barbell resting on the upper back: draw it behind the head. */
  barOnBack?: boolean
}

/** Order back-to-front. Sketch.tsx renders one <path> per id with the class `sk-<id>`. */
export const PART_ORDER = [
  'shadow',
  'cable',
  'farShin', 'farFoot', 'farThigh', 'farShorts',
  'farUpper', 'farSleeve', 'farFore', 'farHand',
  'farPropA', 'farPropB', 'farPropC',
  'hairBack',
  'neck',
  'torso', 'shorts',
  'backPropA', 'backPropB', 'backPropC',
  'shin', 'shoe', 'sole', 'thigh', 'legShorts',
  'muscle2', 'muscle1',
  'hair', 'head', 'ear', 'nose', 'eye',
  'upper', 'sleeve', 'fore', 'hand',
  'armMuscle2', 'armMuscle1',
  'propA', 'propB', 'propC',
] as const

type Seg = { a: Vec; b: Vec; u: Vec; n: Vec; l: number }
function seg(a: Vec, b: Vec): Seg {
  const d = sub(b, a)
  const u = unit(d)
  return { a, b, u, n: normal(u), l: len(d) }
}
function along(s: Seg, t: number, off: number): Vec {
  return addv(addv(s.a, s.u, s.l * t), s.n, off)
}

function propParts(kind: Prop, wrist: Vec, grip: Vec, far: boolean, parts: Parts) {
  const k = far ? 'farProp' : 'prop'
  if (kind === 'barbell') {
    parts[`${k}A`] = circle(grip, far ? 15 : 17)
    parts[`${k}B`] = circle(grip, far ? 10 : 11.5)
    parts[`${k}C`] = circle(grip, 3.4)
  } else if (kind === 'dumbbell') {
    parts[`${k}A`] = circle(grip, 7.4)
    parts[`${k}B`] = circle(grip, 4.6)
    parts[`${k}C`] = circle(grip, 1.8)
  } else if (kind === 'kettlebell') {
    const body: Vec = [grip[0], grip[1] + 10]
    parts[`${k}A`] = `M${f(grip[0] - 5)} ${f(grip[1] + 4)}C${f(grip[0] - 6)} ${f(grip[1] - 5)} ${f(grip[0] + 6)} ${f(grip[1] - 5)} ${f(grip[0] + 5)} ${f(grip[1] + 4)}`
    parts[`${k}B`] = circle(body, 8)
    parts[`${k}C`] = circle([body[0] - 2.5, body[1] - 2.5], 2)
  } else if (kind === 'ball') {
    parts[`${k}A`] = circle(addv(grip, [3, 0]), 9.5)
    parts[`${k}B`] = `M${f(grip[0] - 6)} ${f(grip[1] - 2)}Q${f(grip[0] + 3)} ${f(grip[1] + 4)} ${f(grip[0] + 12)} ${f(grip[1] - 2)}`
  } else if (kind === 'plate') {
    parts[`${k}A`] = circle(grip, 12)
    parts[`${k}B`] = circle(grip, 7.5)
    parts[`${k}C`] = circle(grip, 2.6)
  } else if (kind === 'cable' || kind === 'band') {
    parts[`${k}A`] = capsule(addv(grip, [0, -3.5]), addv(grip, [0, 3.5]), 2.2, 2.2)
  }
  void wrist
}

export function figureParts(s: Skeleton, o: FigureOptions): Parts {
  const body = o.female ? FEMALE : MALE
  const parts: Parts = {}

  // Ground shadow under whatever touches the floor.
  const contacts = [s.ankle, s.ankle2, s.toe, s.toe2, s.hip, s.shoulder, s.hand, s.hand2].filter((p) => p[1] > GROUND - 14)
  const xs = contacts.length ? contacts.map((p) => p[0]) : [s.hip[0]]
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2
  const spread = Math.max(...xs) - Math.min(...xs)
  parts.shadow = ellipse([cx, GROUND + 1], [1, 0], Math.min(70, 18 + spread / 2), 3.4)

  // Torso
  const torso = seg(s.hip, s.shoulder)
  // The torso normal already points to the figure's front.
  const ring = body.torso.map(([t, off]) => along(torso, t, off))
  parts.torso = smoothClosed(ring)
  parts.shorts = smoothClosed(body.shorts.map(([t, off]) => along(torso, t, off)))

  // Neck and head
  const neckDir = unit(sub(s.head, s.shoulder))
  const neckBase = addv(s.shoulder, neckDir, 2)
  const headC = addv(s.shoulder, neckDir, 6 + body.headR)
  parts.neck = capsule(neckBase, addv(headC, neckDir, -body.headR * 0.4), 4.4, 3.8)
  const faceN = normal(neckDir) // front of the head (same side as the torso front)
  const up = neckDir
  parts.hair = circle(addv(addv(headC, faceN, -1.8), up, 1.4), body.headR + 0.6)
  parts.head = circle(addv(headC, faceN, 0.9), body.headR - 0.4)
  parts.ear = ellipse(addv(addv(headC, faceN, -1.6), up, -0.8), up, 2.8, 1.9)
  parts.nose = circle(addv(addv(headC, faceN, body.headR - 0.2), up, -1.2), 2)
  parts.eye = circle(addv(addv(headC, faceN, body.headR - 4), up, 1.4), 1)
  if (o.female) {
    const tieBase = addv(addv(headC, faceN, -body.headR + 1), up, 2)
    const tail = addv(addv(tieBase, faceN, -6), up, -11)
    parts.hairBack = capsule(tieBase, tail, 4, 2.2)
  } else {
    parts.hairBack = ''
  }

  // Legs
  function leg(hip: Vec, knee: Vec, ankle: Vec, toe: Vec, far: boolean) {
    const p = far ? 'far' : ''
    const scale = far ? 0.94 : 1
    const thigh = seg(hip, knee)
    const shinS = seg(knee, ankle)
    const footU = unit(sub(toe, ankle))
    const heel = addv(ankle, footU, -3.2)
    const toeEnd = addv(toe, footU, 0.6)
    const shinPath = capsule(knee, ankle, body.shin[0] * scale, body.shin[1] * scale)
    const thighPath = capsule(hip, knee, body.thigh[0] * scale, body.thigh[1] * scale)
    const shortsPath = capsule(hip, along(thigh, 0.55, 0), body.thigh[0] * scale + 0.6, body.thigh[0] * 0.86 * scale + 0.6)
    const shoe = capsule(addv(heel, normal(footU), 0.6), toeEnd, 4.2 * scale, 3.4 * scale)
    if (far) {
      parts.farShin = shinPath
      parts.farThigh = thighPath
      parts.farShorts = shortsPath
      parts.farFoot = shoe
    } else {
      parts.shin = shinPath
      parts.thigh = thighPath
      parts.legShorts = shortsPath
      parts.shoe = shoe
      // Sole: a thin strip along the bottom of the shoe.
      const sn = normal(footU)
      const soleSide = sn[1] >= 0 ? 1 : -1 // the side facing down
      parts.sole = capsule(addv(heel, sn, soleSide * 3.4), addv(toeEnd, sn, soleSide * 2.6), 1.3, 1.1)
    }
    void p
    void shinS
  }
  leg(s.hip, s.knee2, s.ankle2, s.toe2, true)
  leg(s.hip, s.knee, s.ankle, s.toe, false)

  // Arms
  function arm(elbow: Vec, wrist: Vec, far: boolean) {
    const scale = far ? 0.94 : 1
    const fu = unit(sub(wrist, elbow))
    const handEnd = addv(wrist, fu, 6.5)
    const upper = capsule(s.shoulder, elbow, body.upper[0] * scale, body.upper[1] * scale)
    const sleeve = capsule(s.shoulder, addv(s.shoulder, unit(sub(elbow, s.shoulder)), len(sub(elbow, s.shoulder)) * 0.42), body.upper[0] * scale + 0.9, body.upper[0] * 0.9 * scale + 0.9)
    const fore = capsule(elbow, wrist, body.fore[0] * scale, body.fore[1] * scale)
    const hand = capsule(wrist, handEnd, 3.2 * scale, 2.8 * scale)
    if (far) {
      parts.farUpper = upper
      parts.farSleeve = sleeve
      parts.farFore = fore
      parts.farHand = hand
    } else {
      parts.upper = upper
      parts.sleeve = sleeve
      parts.fore = fore
      parts.hand = hand
    }
    return addv(wrist, fu, 3.6)
  }
  const farGrip = arm(s.elbow2, s.hand2, true)
  const grip = arm(s.elbow, s.hand, false)

  // Muscles (near side only)
  const segs = {
    torso,
    thigh: seg(s.hip, s.knee),
    shin: seg(s.knee, s.ankle),
    upper: seg(s.shoulder, s.elbow),
    fore: seg(s.elbow, s.hand),
  }
  // Limb normals point backward; torso normal points forward.
  const sideSign = { torso: 1, thigh: -1, shin: -1, upper: -1, fore: -1 }
  function spots(ids: string[]) {
    let bodyD = ''
    let armD = ''
    for (const raw of ids) {
      for (const sp of SPOTS[MUSCLE_ALIAS[raw] ?? raw] ?? []) {
        const sg = segs[sp.seg]
        const c = along(sg, sp.t, sp.side * sideSign[sp.seg])
        const d = ellipse(c, sg.u, sp.a, sp.b)
        if (sp.seg === 'upper' || sp.seg === 'fore') armD += d
        else bodyD += d
      }
    }
    return [bodyD, armD] as const
  }
  const [b1, a1] = spots(o.primary)
  const [b2, a2] = spots(o.secondary.filter((m) => !o.primary.includes(m)))
  parts.muscle1 = b1
  parts.muscle2 = b2
  parts.armMuscle1 = a1
  parts.armMuscle2 = a2

  // Props
  for (const id of ['propA', 'propB', 'propC', 'farPropA', 'farPropB', 'farPropC', 'backPropA', 'backPropB', 'backPropC']) parts[id] = ''
  if (o.barOnBack && o.prop === 'barbell') {
    const tmp: Parts = {}
    propParts('barbell', s.hand, grip, false, tmp)
    parts.backPropA = circle(grip, 15)
    parts.backPropB = circle(grip, 10)
    parts.backPropC = tmp.propC ?? ''
  } else {
    propParts(o.prop, s.hand, grip, false, parts)
  }
  if (o.prop === 'dumbbell') propParts(o.prop, s.hand2, farGrip, true, parts)
  parts.cable = o.anchor && (o.prop === 'cable' || o.prop === 'band') ? `M${pt(o.anchor)}L${pt(grip)}` : ''

  return parts
}
