import { describe, expect, it } from 'vitest'
import { motionFromStorage } from './motion'

describe('motion preference', () => {
  it('defaults to on unless the system asks for reduced motion', () => {
    expect(motionFromStorage(null, false)).toBe(true)
    expect(motionFromStorage(null, true)).toBe(false)
  })

  it('lets the in-app toggle override the system preference', () => {
    expect(motionFromStorage('on', true)).toBe(true)
    expect(motionFromStorage('off', false)).toBe(false)
  })
})
