import { describe, expect, it } from 'vitest'
import { TEMPLATES } from './sketch'
import { FACE_DOWN, angleDelta, boneAngles, mirrorPose, sideAngle, to3 } from './pose3d'

describe('pose3d helpers', () => {
  it('maps 2D side-view points into the Y-up, +Z-forward rig space', () => {
    const [x, y, z] = to3([100, 182])
    expect(x).toBe(0)
    expect(y).toBeCloseTo(0)
    expect(z).toBeCloseTo(0)
    expect(to3([110, 172])[1]).toBeGreaterThan(0) // up
    expect(to3([110, 172])[2]).toBeGreaterThan(0) // forward
  })

  it('reads side angles the same way the 2D templates do', () => {
    expect(sideAngle(-1, 0)).toBeCloseTo(90) // pointing down
    expect(sideAngle(0, 1)).toBeCloseTo(0) // pointing forward
    expect(sideAngle(1, 0)).toBeCloseTo(-90) // pointing up
  })

  it('takes the short way round between angles', () => {
    expect(angleDelta(170, -170)).toBeCloseTo(-20)
    expect(angleDelta(-90, 180)).toBeCloseTo(90)
  })

  it('drives every bone for every template', () => {
    for (const t of Object.values(TEMPLATES)) {
      const a = boneAngles(t.a)
      for (const v of Object.values(a)) expect(Number.isFinite(v)).toBe(true)
    }
  })

  it('turns face-down templates to face forward with the chest toward the floor', () => {
    expect(FACE_DOWN.has('pushup')).toBe(true)
    const m = mirrorPose(TEMPLATES.pushup!.a)
    // Torso now points up-forward (between -90 and 0), so hinging forward leaves the chest facing down.
    expect(m.torso).toBeGreaterThan(-90)
    expect(m.torso).toBeLessThan(0)
    expect(m.at[0]).toBe(200 - TEMPLATES.pushup!.a.at[0])
  })
})
