/**
 * Maps a SokKyaMal 2D side-view pose onto the 3D humanoid rig.
 *
 * The rig (Quaternius Universal Base Characters, CC0) stands Y-up, faces +Z,
 * T-pose arms along X. The 2D templates live in a 200x200 side view where x is
 * forward and y is down. Every driven bone is turned as a hinge about the X axis
 * (the side plane's normal), so elbows, knees, hips and spine bend cleanly.
 *
 * Near limbs in 2D are the figure's right side (-X), which faces the camera.
 */
import type { Pose, Vec } from './sketch'
import { GROUND } from './sketch'

/** Metres per 2D unit (thigh 40 units ~ 0.43 m). */
export const K = 0.0107

/** 2D point -> 3D [x, y, z]. */
export function to3(p: Vec, x = 0): [number, number, number] {
  return [x, (GROUND - p[1]) * K, (p[0] - 100) * K]
}

export type BoneTargets = Record<string, number>

/**
 * Target 2D angle (degrees, 0 = forward, 90 = down) for each driven bone.
 * Bones not listed keep their rest pose relative to their parent.
 */
export function boneAngles(p: Pose): BoneTargets {
  const head = p.head ?? 0
  const ua2 = p.ua2 ?? p.ua
  const fa2 = p.fa2 ?? p.fa
  const th2 = p.th2 ?? p.th
  const sh2 = p.sh2 ?? p.sh
  const foot = p.foot ?? 0
  const foot2 = p.foot2 ?? foot
  return {
    pelvis: p.torso,
    spine_01: p.torso,
    spine_02: p.torso,
    spine_03: p.torso + head * 0.15,
    neck_01: p.torso + head * 0.6,
    Head: p.torso + head,
    upperarm_r: p.ua,
    lowerarm_r: p.fa,
    upperarm_l: ua2,
    lowerarm_l: fa2,
    thigh_r: p.th,
    calf_r: p.sh,
    foot_r: foot,
    thigh_l: th2,
    calf_l: sh2,
    foot_l: foot2,
  }
}

/** Driven bones in parent-before-child order. */
export const DRIVE_ORDER = [
  'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head',
  'upperarm_r', 'lowerarm_r', 'upperarm_l', 'lowerarm_l',
  'thigh_r', 'calf_r', 'foot_r', 'thigh_l', 'calf_l', 'foot_l',
] as const

const ANGLE_KEYS = ['torso', 'ua', 'fa', 'th', 'sh', 'ua2', 'fa2', 'th2', 'sh2'] as const satisfies readonly (keyof Pose)[]

/**
 * Templates drawn head-left and face-down (push-up, plank) can't be reached by
 * hinging alone without ending up face-up, so turn them to face right instead.
 */
export function mirrorPose(p: Pose): Pose {
  const out: Pose = { ...p, at: [200 - p.at[0], p.at[1]] }
  for (const k of ANGLE_KEYS) {
    const v = p[k]
    if (v !== undefined) out[k] = 180 - v
  }
  if (p.head !== undefined) out.head = -p.head
  if (p.foot !== undefined) out.foot = 180 - p.foot
  if (p.foot2 !== undefined) out.foot2 = 180 - p.foot2
  return out
}

export const FACE_DOWN = new Set(['pushup', 'plank'])

/** Which joint the 2D anchor pins, per side of the rig. */
export const ANCHOR_BONE = { ankle: 'foot_r', hip: 'pelvis', hand: 'hand_r' } as const

/** 2D angle (deg) of a 3D direction projected into the side (Y-Z) plane. */
export function sideAngle(dy: number, dz: number): number {
  return (Math.atan2(-dy, dz) * 180) / Math.PI
}

/** Smallest signed difference a - b in degrees. */
export function angleDelta(a: number, b: number): number {
  return ((((a - b) % 360) + 540) % 360) - 180
}
