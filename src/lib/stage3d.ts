/**
 * Shared three.js stage for SokKyaMal 3D figures.
 *
 * One WebGLRenderer renders every visible card in turn and copies the frame
 * into that card's 2D canvas, so the page never exceeds the browser's WebGL
 * context limit. Models: Quaternius "Universal Base Characters" (CC0 1.0).
 */
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { ANCHOR_BONE, DRIVE_ORDER, FACE_DOWN, angleDelta, mirrorPose, boneAngles, sideAngle, to3 } from './pose3d'
import { GROUND, blend, easeCycle, type Pose, type Prop, type Scenery, type Template, type Vec } from './sketch'

const BASE = import.meta.env.BASE_URL

export type Gender = 'male' | 'female'

export type RenderSpec = {
  template: Template
  prop: Prop
  gender: Gender
  primary: string[]
  secondary: string[]
  anchor: Vec | null
  dark: boolean
}

// ---------------------------------------------------------------------------
// Muscle regions, assigned per vertex from the rest pose.

export const MUSCLES = [
  'pectoralis_major', 'rectus_abdominis', 'obliques', 'latissimus_dorsi', 'trapezius', 'rhomboids',
  'erector_spinae', 'gluteus_maximus', 'gluteus_medius', 'anterior_deltoid', 'lateral_deltoid',
  'posterior_deltoid', 'biceps_brachii', 'triceps_brachii', 'forearm_flexors', 'quadriceps', 'hamstrings',
  'adductors', 'hip_flexors', 'gastrocnemius', 'soleus', 'tibialis_anterior', 'serratus_anterior',
] as const

const MUSCLE_ALIAS: Record<string, string> = {
  abs: 'rectus_abdominis', transverse_abdominis: 'rectus_abdominis', glutes: 'gluteus_maximus',
  lats: 'latissimus_dorsi', traps: 'trapezius', calves: 'gastrocnemius', lower_back: 'erector_spinae',
  forearm_extensors: 'forearm_flexors', brachioradialis: 'forearm_flexors', brachialis: 'biceps_brachii',
  pectoralis_minor: 'pectoralis_major', teres_major: 'latissimus_dorsi', abductors: 'gluteus_medius',
}

export function muscleIndex(id: string): number {
  return MUSCLES.indexOf((MUSCLE_ALIAS[id] ?? id) as (typeof MUSCLES)[number])
}

type V3 = THREE.Vector3

/** Region classifier for one vertex in rest pose (Y up, facing +Z). */
function classify(p: V3, bone: string, J: Record<string, V3>): number {
  const ax = Math.abs(p.x)
  const side = bone.endsWith('_l') || bone.endsWith('_r') ? bone.slice(-2) : ''
  const m = (id: (typeof MUSCLES)[number]) => MUSCLES.indexOf(id) + 1
  const spine = J.spine_02!
  if (bone.startsWith('spine') || bone === 'pelvis' || bone.startsWith('clavicle') || bone === 'neck_01') {
    const front = p.z > spine.z + 0.03
    const back = p.z < spine.z - 0.02
    const y = p.y
    const chestY = J.spine_03!.y
    if (front) {
      if (y > chestY - 0.06 && y < J.neck_01!.y - 0.02 && ax < 0.21) return m('pectoralis_major')
      if (y > J.pelvis!.y - 0.02 && y < chestY - 0.06) return ax < 0.085 ? m('rectus_abdominis') : m('obliques')
      if (y >= chestY - 0.12 && ax >= 0.12) return m('serratus_anterior')
    }
    if (back) {
      if (y > J.neck_01!.y - 0.12) return ax < 0.18 ? m('trapezius') : 0
      if (y > chestY - 0.02 && ax < 0.08) return m('rhomboids')
      if (y > chestY - 0.22 && ax >= 0.06) return m('latissimus_dorsi')
      if (y > J.pelvis!.y + 0.02 && ax < 0.08) return m('erector_spinae')
      if (y <= J.pelvis!.y + 0.06) return ax > 0.13 ? m('gluteus_medius') : m('gluteus_maximus')
    }
    if (!front && !back && y < J.pelvis!.y + 0.04 && ax > 0.13) return m('gluteus_medius')
    return 0
  }
  if (bone.startsWith('upperarm') || (bone.startsWith('clavicle') && side)) {
    const sh = J[`upperarm${side}`]!
    const along = ax - Math.abs(sh.x)
    if (along < 0.11) {
      if (p.z > sh.z + 0.025) return m('anterior_deltoid')
      if (p.z < sh.z - 0.025) return m('posterior_deltoid')
      return m('lateral_deltoid')
    }
    return p.z > sh.z ? m('biceps_brachii') : m('triceps_brachii')
  }
  if (bone.startsWith('lowerarm') || bone.startsWith('hand')) return bone.startsWith('lowerarm') ? m('forearm_flexors') : 0
  if (bone.startsWith('thigh')) {
    const hip = J[`thigh${side}`]!
    if (ax < Math.abs(hip.x) - 0.045) return m('adductors')
    if (p.y > hip.y - 0.12 && p.z > hip.z) return m('hip_flexors')
    if (p.z < hip.z - 0.03 && p.y > hip.y - 0.1) return m('gluteus_maximus')
    return p.z > hip.z - 0.005 ? m('quadriceps') : m('hamstrings')
  }
  if (bone.startsWith('calf')) {
    const knee = J[`calf${side}`]!
    if (p.z > knee.z + 0.02) return m('tibialis_anterior')
    return p.y > knee.y - 0.22 ? m('gastrocnemius') : m('soleus')
  }
  return 0
}

// ---------------------------------------------------------------------------
// Rig

type Rig = {
  root: THREE.Object3D
  bones: Record<string, THREE.Bone>
  restLocal: Map<THREE.Bone, THREE.Quaternion>
  restWorld: Record<string, THREE.Quaternion>
  restAngle: Record<string, number>
  armAlign: Record<string, THREE.Quaternion>
  bodyMaterial: THREE.MeshStandardMaterial
  levels: Float32Array
  fingers: { bone: THREE.Bone; restWorld: THREE.Quaternion }[]
}

const loader = new GLTFLoader()
const rigs: Partial<Record<Gender, Promise<Rig>>> = {}

function loadGltf(url: string) {
  return new Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTF>((resolve, reject) => loader.load(url, resolve, undefined, reject))
}

async function buildRig(gender: Gender): Promise<Rig> {
  const body = await loadGltf(`${BASE}models/${gender}.glb`)
  const root = body.scene
  root.updateMatrixWorld(true)
  const bones: Record<string, THREE.Bone> = {}
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones[o.name] = o as THREE.Bone
  })
  const restLocal = new Map<THREE.Bone, THREE.Quaternion>()
  for (const b of Object.values(bones)) restLocal.set(b, b.quaternion.clone())

  const wp = (n: string) => bones[n]!.getWorldPosition(new THREE.Vector3())
  const J: Record<string, V3> = {}
  for (const n of Object.keys(bones)) J[n] = wp(n)

  const child: Record<string, string> = {
    pelvis: 'spine_01', spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'Head',
    upperarm_r: 'lowerarm_r', lowerarm_r: 'hand_r', upperarm_l: 'lowerarm_l', lowerarm_l: 'hand_l',
    thigh_r: 'calf_r', calf_r: 'foot_r', foot_r: 'ball_r', thigh_l: 'calf_l', calf_l: 'foot_l', foot_l: 'ball_l',
  }
  const restWorld: Record<string, THREE.Quaternion> = {}
  const restAngle: Record<string, number> = {}
  const armAlign: Record<string, THREE.Quaternion> = {}
  const down = new THREE.Vector3(0, -1, 0)
  for (const n of DRIVE_ORDER) {
    const b = bones[n]!
    restWorld[n] = b.getWorldQuaternion(new THREE.Quaternion())
    const d = n === 'Head' ? new THREE.Vector3(0, 1, 0.08).normalize() : J[child[n]!]!.clone().sub(J[n]!).normalize()
    if (n.startsWith('upperarm') || n.startsWith('lowerarm')) {
      // Bring T-pose arms down to the sides (palms facing the thighs) first.
      armAlign[n] = new THREE.Quaternion().setFromUnitVectors(d, down)
      restAngle[n] = 90
    } else {
      restAngle[n] = sideAngle(d.y, d.z)
    }
  }

  const fingers: Rig['fingers'] = []
  for (const side of ['_r', '_l']) {
    for (const f of ['index', 'middle', 'ring', 'pinky']) {
      for (const i of ['01', '02', '03']) {
        const b = bones[`${f}_${i}${side}`]
        if (b) fingers.push({ bone: b, restWorld: b.getWorldQuaternion(new THREE.Quaternion()) })
      }
    }
  }

  // Body material with a muscle-highlight layer.
  let bodyMaterial: THREE.MeshStandardMaterial | null = null
  const levels = new Float32Array(MUSCLES.length + 1)
  root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh
    if (!mesh.isSkinnedMesh) return
    mesh.frustumCulled = false
    const mat = mesh.material as THREE.MeshStandardMaterial
    if (!/Superhero/.test(mat.name)) return
    const geo = mesh.geometry
    const pos = geo.getAttribute('position')
    const si = geo.getAttribute('skinIndex')
    const sw = geo.getAttribute('skinWeight')
    const ids = new Float32Array(pos.count)
    const v = new THREE.Vector3()
    const boneNames = mesh.skeleton.bones.map((b) => b.name)
    mesh.updateMatrixWorld(true)
    for (let i = 0; i < pos.count; i++) {
      let best = 0
      let bw = -1
      for (let k = 0; k < 4; k++) {
        const w = sw.getComponent(i, k)
        if (w > bw) {
          bw = w
          best = si.getComponent(i, k)
        }
      }
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
      ids[i] = classify(v, boneNames[best] ?? '', J)
    }
    geo.setAttribute('aMuscle', new THREE.BufferAttribute(ids, 1))
    const m = mat.clone()
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uLevels = { value: levels }
      shader.uniforms.uHot = { value: new THREE.Color('#e0241b') }
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nattribute float aMuscle;\nuniform float uLevels[${MUSCLES.length + 1}];\nvarying float vHot;`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHot = uLevels[int(aMuscle + 0.5)];')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uHot;\nvarying float vHot;')
        .replace(
          '#include <map_fragment>',
          [
            '#include <map_fragment>',
            // Studio "clay" look to match the CC0 studio renders: keep the painted
            // muscle shading as luminance, grey skin, charcoal clothing.
            'vec3 srcCol = diffuseColor.rgb;',
            'float mxC = max(srcCol.r, max(srcCol.g, srcCol.b));',
            'float mnC = min(srcCol.r, min(srcCol.g, srcCol.b));',
            'float satC = (mxC - mnC) / max(mxC, 1e-3);',
            'float cloth = 1.0 - smoothstep(0.10, 0.22, satC);',
            'float lum = dot(srcCol, vec3(0.299, 0.587, 0.114));',
            'vec3 clay = vec3(0.79, 0.80, 0.81) * clamp(0.62 + lum * 1.1, 0.55, 1.08);',
            'diffuseColor.rgb = mix(clay, vec3(0.085, 0.09, 0.095), cloth);',
          ].join('\n'),
        )
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\nfloat hot = smoothstep(0.05, 1.0, clamp(vHot, 0.0, 1.0));\ndiffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.55, 0.38, 0.32) + uHot * 0.18, hot * 0.78);',
        )
        .replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uHot * 0.07 * clamp(vHot, 0.0, 1.0);',
        )
    }
    m.customProgramCacheKey = () => 'fc-muscle'
    mesh.material = m
    bodyMaterial = m
  })

  // Studio mannequin look (matches the CC0 studio renders): no hair, brows or eyes.
  root.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    const mm = mesh.material as THREE.MeshStandardMaterial
    if (/Hair|Eye/.test(mm.name)) mesh.visible = false
  })

  return { root, bones, restLocal, restWorld, restAngle, armAlign, bodyMaterial: bodyMaterial!, levels, fingers }
}

export function loadRig(g: Gender) {
  return (rigs[g] ??= buildRig(g))
}

const xAxis = new THREE.Vector3(1, 0, 0)
const tmpQ = new THREE.Quaternion()
const tmpQ2 = new THREE.Quaternion()

/** Blend a template at phase, turning face-down templates to face right. */
function poseFor(t: Template, phase: number): Pose {
  // (ground contact is applied in poseTemplate)
  const p = blend(t.a, t.b, easeCycle(phase, t.hold ?? 0.12))
  return FACE_DOWN.has(t.id) ? mirrorPose(p) : p
}

/** Approximate skin thickness below each joint, for floor contact. */
const CONTACT: [string, number][] = [
  ['foot_r', 0.075], ['foot_l', 0.075], ['ball_r', 0.02], ['ball_l', 0.02], ['ball_leaf_r', 0.02], ['ball_leaf_l', 0.02],
  ['pelvis', 0.11], ['spine_01', 0.12], ['spine_02', 0.12], ['spine_03', 0.12], ['Head', 0.1],
  ['calf_r', 0.055], ['calf_l', 0.055], ['hand_r', 0.025], ['hand_l', 0.025], ['lowerarm_r', 0.04], ['lowerarm_l', 0.04],
]

/** Templates whose figure legitimately leaves the floor or rests on equipment. */
const NO_GROUND = new Set(['pullup', 'hanging_raise', 'dip', 'jump'])

function groundContact(rig: Rig) {
  let min = Infinity
  const v = new THREE.Vector3()
  for (const [n, r] of CONTACT) {
    const b = rig.bones[n]
    if (!b) continue
    min = Math.min(min, b.getWorldPosition(v).y - r)
  }
  if (Number.isFinite(min)) {
    rig.root.position.y -= min
    rig.root.updateMatrixWorld(true)
  }
}

/**
 * How the hands meet the load. Axes measured from the rig's rest pose:
 * hand bone local +Y runs along the fingers, local -X is the palm, local +Z the
 * thumb side; each finger bone curls toward the palm about its own local +X.
 */
export type Grip = 'neutral' | 'pronated' | 'supinated' | 'flat'

export function gripFor(templateId: string, prop: Prop): Grip {
  if (templateId === 'pushup' || templateId === 'plank') return 'flat'
  if (templateId === 'curl') return 'supinated'
  if (['pullup', 'hanging_raise', 'pulldown', 'triceps', 'upright'].includes(templateId)) return 'pronated'
  if (prop === 'barbell') return 'pronated'
  return 'neutral'
}

const Y_AXIS = new THREE.Vector3(0, 1, 0)
const X_AXIS = new THREE.Vector3(1, 0, 0)
const Z_AXIS = new THREE.Vector3(0, 0, 1)

/** Rotate `bone` in world space by `q` (premultiplied), keeping its parent. */
function rotateWorld(bone: THREE.Bone, q: THREE.Quaternion) {
  const world = bone.getWorldQuaternion(new THREE.Quaternion()).premultiply(q)
  const parentWorld = bone.parent!.getWorldQuaternion(new THREE.Quaternion())
  bone.quaternion.copy(parentWorld.invert().multiply(world))
  bone.updateMatrixWorld(true)
}

function handAxes(hand: THREE.Bone) {
  const q = hand.getWorldQuaternion(new THREE.Quaternion())
  return {
    finger: Y_AXIS.clone().applyQuaternion(q),
    palm: X_AXIS.clone().negate().applyQuaternion(q),
    thumb: Z_AXIS.clone().applyQuaternion(q),
  }
}

/** Signed angle (rad) from a to b around axis n (all roughly unit). */
function signedAngle(a: THREE.Vector3, b: THREE.Vector3, n: THREE.Vector3) {
  const ap = a.clone().addScaledVector(n, -a.dot(n)).normalize()
  const bp = b.clone().addScaledVector(n, -b.dot(n)).normalize()
  return Math.atan2(n.dot(ap.clone().cross(bp)), ap.dot(bp))
}

function poseHands(rig: Rig, grip: Grip, holding: boolean) {
  for (const side of ['r', 'l'] as const) {
    const lower = rig.bones[`lowerarm_${side}`]!
    const hand = rig.bones[`hand_${side}`]!
    const fore = rig.bones[`hand_${side}`]!.getWorldPosition(new THREE.Vector3())
      .sub(lower.getWorldPosition(new THREE.Vector3()))
      .normalize()
    if (grip === 'flat') {
      // Wrist extended: palm on the floor, fingers pointing forward (+Z).
      const { finger, palm } = handAxes(hand)
      const from = new THREE.Matrix4().makeBasis(finger, palm, finger.clone().cross(palm))
      const tf = new THREE.Vector3(0, 0, 1)
      const tp = new THREE.Vector3(0, -1, 0)
      const to = new THREE.Matrix4().makeBasis(tf, tp, tf.clone().cross(tp))
      const q = new THREE.Quaternion().setFromRotationMatrix(to.multiply(from.transpose()))
      rotateWorld(hand, q)
    } else if (grip !== 'neutral') {
      // Palm faces behind the arm's swing (overhand) or in front of it (underhand).
      const want = new THREE.Vector3(0, -fore.z, fore.y).normalize()
      if (grip === 'supinated') want.negate()
      const twist = signedAngle(handAxes(hand).palm, want, fore)
      // Share the twist between forearm and wrist, like a real radius/ulna.
      rotateWorld(lower, new THREE.Quaternion().setFromAxisAngle(fore, twist * 0.6))
      rotateWorld(hand, new THREE.Quaternion().setFromAxisAngle(fore, twist * 0.4))
    }
    // Fingers: curl toward the palm about each bone's local +X.
    const base = grip === 'flat' ? 4 : holding ? 72 : 14
    for (const f of ['index', 'middle', 'ring', 'pinky']) {
      for (const [i, k] of [['01', 1], ['02', 1.1], ['03', 0.8]] as const) {
        const b = rig.bones[`${f}_${i}_${side}`]
        if (!b) continue
        b.quaternion.copy(rig.restLocal.get(b)!).multiply(tmpQ.setFromAxisAngle(X_AXIS, ((base * k) * Math.PI) / 180))
      }
    }
    // Thumb wraps across the grip a little.
    for (const [i, a] of [['02', holding ? 25 : 6], ['03', holding ? 30 : 6]] as const) {
      const b = rig.bones[`thumb_${i}_${side}`]
      if (b) b.quaternion.copy(rig.restLocal.get(b)!).multiply(tmpQ.setFromAxisAngle(X_AXIS, (a * Math.PI) / 180))
    }
    hand.updateMatrixWorld(true)
  }
}

/**
 * Second floor contact per template: [pivot joint, joint that must also touch, its skin radius].
 * The body is rotated about the pivot until the second joint reaches the floor.
 */
const SECOND_CONTACT: Record<string, [string, string, number]> = {
  pushup: ['ball_leaf_r', 'hand_r', 0.035],
  plank: ['ball_leaf_r', 'lowerarm_r', 0.045],
  bridge: ['foot_r', 'spine_03', 0.11],
  crunch: ['foot_r', 'pelvis', 0.1],
  situp: ['foot_r', 'pelvis', 0.1],
}

function settleSecondContact(rig: Rig, id: string) {
  const c = SECOND_CONTACT[id]
  if (!c) return
  const [pivotName, otherName, radius] = c
  const pivot = rig.bones[pivotName]!.getWorldPosition(new THREE.Vector3())
  const other = rig.bones[otherName]!.getWorldPosition(new THREE.Vector3())
  const vy = other.y - pivot.y
  const vz = other.z - pivot.z
  const len = Math.hypot(vy, vz)
  const targetY = radius - pivot.y
  if (len < 1e-3 || Math.abs(targetY) > len) return
  const beta = Math.atan2(vy, vz)
  const betaWant = Math.atan2(targetY, Math.sign(vz || 1) * Math.sqrt(len * len - targetY * targetY))
  const phi = beta - betaWant
  const rot = new THREE.Quaternion().setFromAxisAngle(X_AXIS, phi)
  rig.root.quaternion.premultiply(rot)
  rig.root.position.sub(pivot).applyQuaternion(rot).add(pivot)
  rig.root.updateMatrixWorld(true)
}

function poseRig(rig: Rig, pose: Pose, grip: Grip, holding: boolean) {
  for (const [b, q] of rig.restLocal) b.quaternion.copy(q)
  rig.root.position.set(0, 0, 0)
  rig.root.quaternion.identity()
  rig.root.updateMatrixWorld(true)
  const target = boneAngles(pose)
  for (const n of DRIVE_ORDER) {
    const b = rig.bones[n]!
    let goal = target[n]!
    if (n.startsWith('foot')) goal = rig.restAngle[n]! + goal // foot param is relative to standing flat
    const hinge = tmpQ.setFromAxisAngle(xAxis, (angleDelta(goal, rig.restAngle[n]!) * Math.PI) / 180)
    const world = tmpQ2.copy(rig.restWorld[n]!)
    if (rig.armAlign[n]) world.premultiply(rig.armAlign[n]!)
    world.premultiply(hinge)
    const parentWorld = b.parent!.getWorldQuaternion(new THREE.Quaternion())
    b.quaternion.copy(parentWorld.invert().multiply(world))
    b.updateMatrixWorld(true)
  }
  poseHands(rig, grip, holding)
  rig.root.updateMatrixWorld(true)
  // Pin the anchor joint.
  const anchor = rig.bones[ANCHOR_BONE[pose.anchor]]!
  const now = anchor.getWorldPosition(new THREE.Vector3())
  const [, y, z] = to3(pose.at)
  const lift = pose.anchor === 'ankle' ? 0.085 : pose.anchor === 'hip' ? 0.09 : 0
  rig.root.position.set(0, y + lift - now.y, z - now.z)
  rig.root.updateMatrixWorld(true)
}

function poseTemplate(rig: Rig, spec: RenderSpec, phase: number) {
  const t = spec.template
  const hanging = t.scenery === 'bar' || t.scenery === 'dipbars'
  const holding = (spec.prop !== 'none' && spec.prop !== 'band') || hanging || spec.prop === 'band'
  poseRig(rig, poseFor(t, phase), gripFor(t.id, spec.prop), holding)
  const onFloor = t.scenery === 'floor' || t.scenery === 'mat'
  if (onFloor && !NO_GROUND.has(t.id)) {
    groundContact(rig)
    if (SECOND_CONTACT[t.id]) {
      settleSecondContact(rig, t.id)
      groundContact(rig)
    }
  }
}

// ---------------------------------------------------------------------------
// Props and scenery (simple, clean studio geometry)

type Kit = {
  group: THREE.Group
  barbell: THREE.Group
  dumbbellR: THREE.Group
  dumbbellL: THREE.Group
  kettlebell: THREE.Group
  ball: THREE.Mesh
  plate: THREE.Mesh
  cable: THREE.Mesh
  cableBar: THREE.Mesh
  column: THREE.Group
  bench: THREE.Group
  seat: THREE.Group
  bar: THREE.Group
  dipbars: THREE.Group
  mat: THREE.Mesh
  box: THREE.Mesh
  floor: THREE.Mesh
  shadow: THREE.Mesh
}

function mat(color: string, rough = 0.5, metal = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal })
}

function makeKit(): Kit {
  const group = new THREE.Group()
  const steel = mat('#b9c0c4', 0.32, 0.85)
  const black = mat('#1c1f22', 0.55, 0.1)
  const rubber = mat('#2a2d31', 0.8)
  const pad = mat('#30363d', 0.7)
  const cyl = (r: number, h: number, m: THREE.Material, seg = 28) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m)

  const barbell = new THREE.Group()
  const shaft = cyl(0.014, 1.9, steel)
  shaft.rotation.z = Math.PI / 2
  barbell.add(shaft)
  for (const s of [-1, 1]) {
    for (const [off, r, w] of [[0.62, 0.225, 0.05], [0.675, 0.2, 0.04]] as const) {
      const plate = cyl(r, w, rubber, 40)
      plate.rotation.z = Math.PI / 2
      plate.position.x = s * off
      barbell.add(plate)
    }
    const collar = cyl(0.03, 0.03, steel)
    collar.rotation.z = Math.PI / 2
    collar.position.x = s * 0.575
    barbell.add(collar)
  }

  const makeDumbbell = () => {
    const g = new THREE.Group()
    const h = cyl(0.016, 0.16, steel)
    h.rotation.z = Math.PI / 2
    g.add(h)
    for (const s of [-1, 1]) {
      const head = cyl(0.062, 0.06, black, 6)
      head.rotation.z = Math.PI / 2
      head.position.x = s * 0.1
      g.add(head)
    }
    return g
  }
  const dumbbellR = makeDumbbell()
  const dumbbellL = makeDumbbell()

  const kettlebell = new THREE.Group()
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 20), black)
  bell.position.y = -0.11
  bell.scale.y = 0.92
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.012, 12, 32, Math.PI), black)
  handle.rotation.y = Math.PI / 2
  handle.position.y = -0.04
  kettlebell.add(bell, handle)

  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 32, 20), mat('#7b4b2a', 0.85))
  const plate = cyl(0.2, 0.04, rubber, 40)
  plate.rotation.z = Math.PI / 2

  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 6), steel)
  const cableBar = cyl(0.014, 0.9, steel)
  cableBar.rotation.z = Math.PI / 2

  const column = new THREE.Group()
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 0.12), mat('#5c6469', 0.5, 0.4))
  post.position.y = 1.1
  const pulley = cyl(0.04, 0.03, steel)
  pulley.rotation.z = Math.PI / 2
  pulley.name = 'pulley'
  column.add(post, pulley)

  const bench = new THREE.Group()
  const benchPad = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 1.2), pad)
  benchPad.name = 'pad'
  const legA = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.06), steel)
  const legB = legA.clone()
  legA.name = 'legA'
  legB.name = 'legB'
  bench.add(benchPad, legA, legB)

  const seat = new THREE.Group()
  const seatPad = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.5), pad)
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.7, 0.08), pad)
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1, 0.07), steel)
  seatPad.name = 'seat'
  back.name = 'back'
  stem.name = 'stem'
  const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 24), pad)
  roller.rotation.z = Math.PI / 2
  roller.name = 'roller'
  seat.add(seatPad, back, stem, roller)

  const bar = new THREE.Group()
  const rail = cyl(0.016, 1.75, steel)
  rail.rotation.z = Math.PI / 2
  rail.name = 'rail'
  const postA = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1, 0.06), mat('#5c6469', 0.5, 0.4))
  const postB = postA.clone()
  postA.name = 'postA'
  postB.name = 'postB'
  bar.add(rail, postA, postB)

  const dipbars = new THREE.Group()
  for (const s of [-1, 1]) {
    const r = cyl(0.02, 0.9, steel)
    r.rotation.x = Math.PI / 2
    r.position.x = s * 0.3
    r.name = `dip${s}`
    dipbars.add(r)
  }

  const matMesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.01, 1.75), mat('#3a3e42', 0.9))
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.45), mat('#a87b4f', 0.75))

  // Soft studio floor that fades into the background.
  const floorTex = (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const g = c.getContext('2d')!
    const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128)
    // alphaMap reads luminance: white = opaque, black = transparent.
    grd.addColorStop(0, '#ffffff')
    grd.addColorStop(0.55, '#7a7a7a')
    grd.addColorStop(1, '#000000')
    g.fillStyle = grd
    g.fillRect(0, 0, 256, 256)
    return new THREE.CanvasTexture(c)
  })()
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(4.5, 4.5),
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, alphaMap: floorTex, opacity: 0.55, depthWrite: false }),
  )
  floor.rotation.x = -Math.PI / 2
  const shadowTex = (() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')!
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64)
    grd.addColorStop(0, 'rgba(0,0,0,0.55)')
    grd.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(c)
  })()
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.002

  group.add(barbell, dumbbellR, dumbbellL, kettlebell, ball, plate, cable, cableBar, column, bench, seat, bar, dipbars, matMesh, box, floor, shadow)
  return { group, barbell, dumbbellR, dumbbellL, kettlebell, ball, plate, cable, cableBar, column, bench, seat, bar, dipbars, mat: matMesh, box, floor, shadow }
}

/** Place a 2D rectangle (x0..x1, y0..y1 in sketch units) as a box. */
function place(o: THREE.Object3D, x0: number, x1: number, y0: number, y1: number) {
  const [, ya, za] = to3([x0, y1])
  const [, yb, zb] = to3([x1, y0])
  o.position.set(0, (ya + yb) / 2, (za + zb) / 2)
  return { h: yb - ya, d: zb - za }
}

function layoutScenery(kit: Kit, scenery: Scenery, rig: Rig, templateId: string) {
  for (const o of [kit.bench, kit.seat, kit.bar, kit.dipbars, kit.mat, kit.box]) o.visible = false
  const pelvis = rig.bones.pelvis!.getWorldPosition(new THREE.Vector3())
  if (scenery === 'bench') {
    kit.bench.visible = true
    const padY = pelvis.y - 0.15
    const pad = kit.bench.getObjectByName('pad')!
    pad.position.set(0, padY, pelvis.z - 0.3)
    for (const [n, dz] of [['legA', -0.75], ['legB', 0.15]] as const) {
      const leg = kit.bench.getObjectByName(n)!
      leg.scale.y = padY
      leg.position.set(0, padY / 2, pelvis.z + dz)
    }
  } else if (scenery === 'seat') {
    kit.seat.visible = true
    const seatY = pelvis.y - 0.13
    const seat = kit.seat.getObjectByName('seat')!
    seat.position.set(0, seatY, pelvis.z + 0.12)
    const back = kit.seat.getObjectByName('back')!
    back.position.set(0, seatY + 0.4, pelvis.z - 0.17)
    const stem = kit.seat.getObjectByName('stem')!
    stem.scale.y = seatY
    stem.position.set(0, seatY / 2, pelvis.z + 0.05)
    // Ankle roller for leg extension / curl machines.
    const roller = kit.seat.getObjectByName('roller')!
    roller.visible = /^leg_(ext|curl)$/.test(templateId)
    if (roller.visible) {
      const ankle = rig.bones.foot_r!.getWorldPosition(new THREE.Vector3())
      const knee = rig.bones.calf_r!.getWorldPosition(new THREE.Vector3())
      const dir = ankle.clone().sub(knee).normalize()
      const side = templateId === 'leg_ext' ? 1 : -1 // in front of the shin, or behind it
      roller.position.set(0, ankle.y - dir.y * 0.04 + side * dir.z * 0.07, ankle.z - dir.z * 0.04 - side * dir.y * 0.07)
    }
  } else if (scenery === 'bar') {
    kit.bar.visible = true
    const hand = rig.bones.hand_r!.getWorldPosition(new THREE.Vector3())
    const rail = kit.bar.getObjectByName('rail')!
    rail.position.set(0, hand.y + 0.04, hand.z)
    for (const [n, x] of [['postA', -0.82], ['postB', 0.82]] as const) {
      const p = kit.bar.getObjectByName(n)!
      p.scale.y = hand.y + 0.06
      p.position.set(x, (hand.y + 0.06) / 2, hand.z)
    }
  } else if (scenery === 'dipbars') {
    kit.dipbars.visible = true
    const hand = rig.bones.hand_r!.getWorldPosition(new THREE.Vector3())
    const handL = rig.bones.hand_l!.getWorldPosition(new THREE.Vector3())
    const w = Math.max(0.18, (Math.abs(hand.x) + Math.abs(handL.x)) / 2 + 0.02)
    for (const s of [-1, 1]) kit.dipbars.getObjectByName(`dip${s}`)!.position.set(s * w, hand.y - 0.03, hand.z)
  } else if (scenery === 'mat') {
    kit.mat.visible = true
    kit.mat.position.set(0, 0.006, pelvis.z + 0.1)
  } else if (scenery === 'box') {
    kit.box.visible = true
    place(kit.box, 128, 172, 148, GROUND)
  }
}

/** Centre of the closed fist: forward along the fingers and in from the palm. */
function gripPoint(rig: Rig, side: 'r' | 'l', out: THREE.Vector3) {
  const hand = rig.bones[`hand_${side}`]!
  hand.getWorldPosition(out)
  const { finger, palm } = handAxes(hand)
  return out.addScaledVector(finger, 0.075).addScaledVector(palm, 0.03)
}

function layoutProps(kit: Kit, spec: RenderSpec, rig: Rig) {
  for (const o of [kit.barbell, kit.dumbbellR, kit.dumbbellL, kit.kettlebell, kit.ball, kit.plate, kit.cable, kit.cableBar, kit.column]) o.visible = false
  const r = gripPoint(rig, 'r', new THREE.Vector3())
  const l = gripPoint(rig, 'l', new THREE.Vector3())
  switch (spec.prop) {
    case 'barbell':
      kit.barbell.visible = true
      kit.barbell.position.set(0, (r.y + l.y) / 2, (r.z + l.z) / 2)
      break
    case 'dumbbell':
      kit.dumbbellR.visible = kit.dumbbellL.visible = true
      kit.dumbbellR.position.copy(r)
      kit.dumbbellL.position.copy(l)
      // Handle runs through the fist, along the thumb side of each hand.
      kit.dumbbellR.quaternion.setFromUnitVectors(X_AXIS, handAxes(rig.bones.hand_r!).thumb)
      kit.dumbbellL.quaternion.setFromUnitVectors(X_AXIS, handAxes(rig.bones.hand_l!).thumb)
      break
    case 'kettlebell':
      kit.kettlebell.visible = true
      kit.kettlebell.position.set(0, (r.y + l.y) / 2, (r.z + l.z) / 2)
      break
    case 'ball':
      kit.ball.visible = true
      kit.ball.position.set(0, r.y, r.z + 0.06)
      break
    case 'plate':
      kit.plate.visible = true
      kit.plate.position.set(0, r.y, r.z)
      break
    case 'cable':
    case 'band': {
      if (!spec.anchor) break
      const [, ay, az] = to3(spec.anchor)
      const overhead = ay > 1.6
      const a = new THREE.Vector3(0, ay, overhead ? r.z - 0.05 : az)
      kit.cable.visible = true
      const mid = a.clone().add(r).multiplyScalar(0.5)
      const len = a.distanceTo(r)
      kit.cable.position.copy(mid)
      kit.cable.scale.set(spec.prop === 'band' ? 3 : 1, len, spec.prop === 'band' ? 3 : 1)
      kit.cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), r.clone().sub(a).normalize())
      ;(kit.cable.material as THREE.MeshStandardMaterial).color.set(spec.prop === 'band' ? '#e98a3a' : '#b9c0c4')
      if (spec.prop === 'cable' && ['pulldown', 'triceps', 'upright'].includes(spec.template.id)) {
        kit.cableBar.visible = true
        kit.cableBar.position.set(0, (r.y + l.y) / 2, (r.z + l.z) / 2)
        kit.cable.position.x = 0
      }
      if (spec.prop === 'cable') {
        kit.column.visible = true
        // Column stands in the body's plane: ahead of the hands, or behind the body for overhead pulleys.
        const cz = overhead ? rig.bones.pelvis!.getWorldPosition(new THREE.Vector3()).z - 0.42 : az + 0.08
        kit.column.position.set(0, 0, cz)
        kit.column.getObjectByName('pulley')!.position.set(0, ay, a.z - cz)
      }
      break
    }
  }
}

// ---------------------------------------------------------------------------
// Stage

type Stage = {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.OrthographicCamera
  kit: Kit
  hemi: THREE.HemisphereLight
  current: THREE.Object3D | null
}

let stage: Stage | null = null
let failed = false

export function webglAvailable(): boolean {
  if (failed) return false
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

const RENDER_SIZE = 640

function getStage(): Stage | null {
  if (stage || failed) return stage
  try {
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false })
    renderer.setPixelRatio(1)
    renderer.setSize(RENDER_SIZE, RENDER_SIZE, false)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05
    renderer.setClearColor(0x000000, 0)
    const scene = new THREE.Scene()
    const hemi = new THREE.HemisphereLight('#f3f6ff', '#5b5248', 1.25)
    const key = new THREE.DirectionalLight('#fff4e8', 2.4)
    key.position.set(-2.2, 3.4, 2.6)
    const rim = new THREE.DirectionalLight('#cfe1ff', 1.6)
    rim.position.set(2.5, 2.2, -2.8)
    const fill = new THREE.DirectionalLight('#ffffff', 0.6)
    fill.position.set(-3, 0.8, -0.5)
    scene.add(hemi, key, rim, fill)
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
    const kit = makeKit()
    scene.add(kit.group)
    stage = { renderer, scene, camera, kit, hemi, current: null }
  } catch {
    failed = true
  }
  return stage
}

/** Camera direction: three-quarter view from the figure's right-front, slightly above. */
const CAM_DIR = new THREE.Vector3(-0.83, 0.2, 0.52).normalize()

type Frame = { center: THREE.Vector3; half: number }
const frames = new Map<string, Frame>()

function frameFor(key: string, rig: Rig, spec: RenderSpec, s: Stage): Frame {
  const hit = frames.get(key)
  if (hit) return hit
  const cam = s.camera
  cam.position.copy(CAM_DIR).multiplyScalar(6)
  cam.lookAt(0, 0, 0)
  cam.updateMatrixWorld(true)
  const inv = cam.matrixWorldInverse
  const box = new THREE.Box3()
  const v = new THREE.Vector3()
  for (const ph of [0, 0.15, 0.25, 0.35, 0.5]) {
    poseTemplate(rig, spec, ph)
    layoutProps(s.kit, spec, rig)
    for (const b of Object.values(rig.bones)) box.expandByPoint(b.getWorldPosition(v).applyMatrix4(inv))
    const head = rig.bones.Head!.getWorldPosition(v)
    box.expandByPoint(v.set(head.x, head.y + 0.16, head.z).applyMatrix4(inv))
    for (const o of [s.kit.barbell, s.kit.dumbbellR, s.kit.kettlebell, s.kit.plate]) {
      if (!o.visible) continue
      const ob = new THREE.Box3().setFromObject(o)
      for (const c of [ob.min, ob.max]) box.expandByPoint(c.clone().applyMatrix4(inv))
    }
    // Keep the floor under the feet in view.
    const foot = rig.bones.foot_r!.getWorldPosition(v)
    box.expandByPoint(v.set(foot.x, 0, foot.z).applyMatrix4(inv))
  }
  const size = box.getSize(new THREE.Vector3())
  const centerCam = box.getCenter(new THREE.Vector3())
  const half = Math.max(size.x, size.y) / 2 + 0.07
  const center = centerCam.applyMatrix4(cam.matrixWorld)
  const f = { center, half }
  frames.set(key, f)
  return f
}

const rigCache: Partial<Record<Gender, Rig>> = {}

/** Load (once) and return the rig for `g`, or null when WebGL or the model is unavailable. */
export async function preloadRig(g: Gender): Promise<Rig | null> {
  if (rigCache[g]) return rigCache[g]!
  if (!webglAvailable() || !getStage()) return null
  try {
    const r = await loadRig(g)
    rigCache[g] = r
    return r
  } catch {
    return null
  }
}

export function cachedRig(g: Gender): Rig | null {
  return rigCache[g] ?? null
}

/** Render one frame of `spec` at `phase` into a 2D canvas. */
export function drawInto(target: HTMLCanvasElement, spec: RenderSpec, phase: number, rig: Rig): void {
  const s = getStage()
  if (s) drawFrame(s, rig, target, spec, phase)
}

export type { Rig }

function drawFrame(s: Stage, rig: Rig, target: HTMLCanvasElement, spec: RenderSpec, phase: number) {
  if (s.current !== rig.root) {
    if (s.current) s.scene.remove(s.current)
    s.scene.add(rig.root)
    s.current = rig.root
  }
  const key = `${spec.template.id}|${spec.prop}|${spec.gender}`
  const fr = frameFor(key, rig, spec, s)

  poseTemplate(rig, spec, phase)
  layoutScenery(s.kit, spec.template.scenery, rig, spec.template.id)
  layoutProps(s.kit, spec, rig)

  // Muscle levels
  rig.levels.fill(0)
  for (const m of spec.secondary) {
    const i = muscleIndex(m)
    if (i >= 0) rig.levels[i + 1] = 0.45
  }
  for (const m of spec.primary) {
    const i = muscleIndex(m)
    if (i >= 0) rig.levels[i + 1] = 1
  }

  // Floor + contact shadow
  const pelvis = rig.bones.pelvis!.getWorldPosition(new THREE.Vector3())
  const footR = rig.bones.foot_r!.getWorldPosition(new THREE.Vector3())
  s.kit.floor.position.set(0, 0, fr.center.z)
  ;(s.kit.floor.material as THREE.MeshStandardMaterial).color.set('#2b2e30')
  ;(s.kit.floor.material as THREE.MeshStandardMaterial).opacity = 0.85
  // Contact shadow spans whatever is near the floor.
  let zMin = Infinity
  let zMax = -Infinity
  const v = new THREE.Vector3()
  for (const b of Object.values(rig.bones)) {
    b.getWorldPosition(v)
    if (v.y < 0.3) {
      zMin = Math.min(zMin, v.z)
      zMax = Math.max(zMax, v.z)
    }
  }
  if (!Number.isFinite(zMin)) zMin = zMax = (pelvis.z + footR.z) / 2
  s.kit.shadow.visible = zMax - zMin < 3
  s.kit.shadow.position.set(0, 0.003, (zMin + zMax) / 2)
  s.kit.shadow.scale.set(0.6, Math.max(0.45, zMax - zMin + 0.35), 1)
  s.hemi.intensity = 0.75

  const cam = s.camera
  cam.left = -fr.half
  cam.right = fr.half
  cam.top = fr.half
  cam.bottom = -fr.half
  cam.position.copy(fr.center).addScaledVector(CAM_DIR, 6)
  cam.lookAt(fr.center)
  cam.updateProjectionMatrix()

  s.renderer.render(s.scene, cam)
  const ctx = target.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, target.width, target.height)
  ctx.drawImage(s.renderer.domElement, 0, 0, target.width, target.height)
}

