// @vitest-environment jsdom
import { describe, expect, it, beforeEach } from 'vitest'
import {
  MOTION_EVENT,
  MOTION_KEY,
  applyMotionAttr,
  motionFromStorage,
  pauseAllVideos,
  persistMotionEnabled,
  readMotionEnabled,
} from './motion'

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

describe('motion persistence and media pause', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-motion')
    document.body.innerHTML = ''
  })

  it('writes localStorage, the html data attribute, and a same-tab event', () => {
    const seen: boolean[] = []
    const onEvent = (event: Event) => {
      const detail = (event as CustomEvent).detail as { on: boolean; toast?: boolean }
      seen.push(detail.on)
      expect(detail.toast).toBe(true)
    }
    window.addEventListener(MOTION_EVENT, onEvent)
    persistMotionEnabled(false)
    expect(localStorage.getItem(MOTION_KEY)).toBe('off')
    expect(document.documentElement.dataset.motion).toBe('off')
    persistMotionEnabled(true)
    expect(localStorage.getItem(MOTION_KEY)).toBe('on')
    expect(document.documentElement.dataset.motion).toBe('on')
    window.removeEventListener(MOTION_EVENT, onEvent)
    expect(seen).toEqual([false, true])
  })

  it('pauses every video and rewinds to the first frame when motion turns off', () => {
    const video = document.createElement('video')
    Object.defineProperty(video, 'readyState', { configurable: true, get: () => 2 })
    let paused = false
    let time = 4
    video.pause = () => {
      paused = true
    }
    Object.defineProperty(video, 'currentTime', {
      configurable: true,
      get: () => time,
      set: (value: number) => {
        time = value
      },
    })
    document.body.appendChild(video)
    applyMotionAttr(true)
    persistMotionEnabled(false, { toast: false })
    expect(paused).toBe(true)
    expect(time).toBe(0)
  })

  it('reads an explicit off preference even when the system wants motion', () => {
    localStorage.setItem(MOTION_KEY, 'off')
    expect(readMotionEnabled()).toBe(false)
  })

  it('pauseAllVideos ignores a video that cannot seek', () => {
    const video = document.createElement('video')
    Object.defineProperty(video, 'readyState', { configurable: true, get: () => 2 })
    video.pause = () => undefined
    Object.defineProperty(video, 'currentTime', {
      configurable: true,
      get: () => 1,
      set: () => {
        throw new Error('seek failed')
      },
    })
    document.body.appendChild(video)
    expect(() => pauseAllVideos()).not.toThrow()
  })
})
