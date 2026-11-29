import { useEffect, useMemo, useRef, useState } from 'react'
import { hasSpot } from '../lib/figure'
import { TEMPLATE_MUSCLES, phaseOffset, sketchFor, type Vec } from '../lib/sketch'
import type { Character, Exercise } from '../lib/types'
import { Sketch } from './Sketch'

type StageModule = typeof import('../lib/stage3d')
let stageModule: Promise<StageModule> | null = null
const loadStage = () => (stageModule ??= import('../lib/stage3d'))

// One loop renders every visible, animating figure in step with the display.
// Each figure's pose comes from the clock, so frames stay evenly spaced; if a
// frame's work runs long, drop to every other frame (an even half rate) rather
// than skipping irregularly.
type Job = (now: number) => void
const jobs = new Set<Job>()
let raf = 0
let frameNo = 0
let halfRate = false
let slowFrames = 0
function tick(now: number) {
  raf = jobs.size ? requestAnimationFrame(tick) : 0
  frameNo += 1
  if (halfRate && frameNo % 2) return
  const t0 = performance.now()
  jobs.forEach((j) => j(now))
  const spent = performance.now() - t0
  slowFrames = spent > 9 ? slowFrames + 1 : Math.max(0, slowFrames - 1)
  if (!halfRate && slowFrames > 20) halfRate = true
  if (halfRate && slowFrames === 0 && spent < 4) halfRate = false
}
function addJob(j: Job) {
  jobs.add(j)
  if (!raf) raf = requestAnimationFrame(tick)
  return () => {
    jobs.delete(j)
  }
}

function useInView<T extends Element>() {
  const ref = useRef<T | null>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const node = ref.current
    if (!node || typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }
    // Start right away when already on screen; the observer handles later scrolling.
    const r = node.getBoundingClientRect()
    if (r.bottom > -120 && r.top < window.innerHeight + 120 && r.width > 0) setInView(true)
    const io = new IntersectionObserver(([e]) => setInView(Boolean(e?.isIntersecting)), { rootMargin: '120px' })
    io.observe(node)
    return () => io.disconnect()
  }, [])
  return { ref, inView }
}

function isDark() {
  if (typeof document === 'undefined') return true
  return document.documentElement.dataset.theme !== 'light'
}

function cableAnchor(id: string): Vec {
  if (id === 'pulldown') return [96, 6]
  if (['seated_row', 'row', 'seated_press'].includes(id)) return [186, 142]
  if (id === 'triceps') return [156, 22]
  if (['curl', 'upright', 'raise'].includes(id)) return [156, 178]
  if (id === 'rear_raise') return [184, 110]
  return [182, 100]
}

type Props = {
  exercise: Exercise
  character?: Character
  animate?: boolean
  className?: string
  label?: string
  detail?: boolean
  /** Pixel size of the canvas backing store (CSS size is 100%). */
  resolution?: number
}

/** Realistic 3D FormCoach figure; falls back to the SVG sketch until ready or without WebGL. */
export function Human3D({ exercise, character = 'male', animate = true, className, label, detail = false, resolution }: Props) {
  const { template, prop } = useMemo(() => sketchFor(exercise), [exercise])
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const { ref: wrap, inView } = useInView<HTMLSpanElement>()
  const [ready, setReady] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const gender = character === 'female' ? 'female' : 'male'
  const offset = useMemo(() => phaseOffset(exercise.id), [exercise.id])
  const period = (template.period ?? 2.6) * (detail ? 1.15 : 1)
  const size = resolution ?? (detail ? 720 : 360)

  const spec = useMemo(() => {
    const prim = (exercise.primaryMuscles ?? []).filter(hasSpot)
    const sec = (exercise.secondaryMuscles ?? []).filter(hasSpot)
    const fallback = TEMPLATE_MUSCLES[template.id] ?? [[], []]
    return {
      template,
      prop,
      gender,
      primary: prim.length ? prim : fallback[0],
      secondary: prim.length ? sec : fallback[1],
      anchor: prop === 'cable' || prop === 'band' ? cableAnchor(template.id) : null,
    } as const
  }, [exercise.primaryMuscles, exercise.secondaryMuscles, template, prop, gender])

  useEffect(() => {
    if (!inView) return
    let cancelled = false
    let stop: (() => void) | undefined
    void loadStage().then(async (st) => {
      const rig = await st.preloadRig(gender)
      if (cancelled) return
      if (!rig) {
        setUnavailable(true)
        return
      }
      const el = canvas.current
      if (!el) return
      const draw = (phase: number) => st.drawInto(el, { ...spec, dark: isDark() }, phase, rig)
      draw(0.25)
      setReady(true)
      if (animate) stop = addJob((now) => draw(now / 1000 / period + offset))
    })
    return () => {
      cancelled = true
      stop?.()
    }
  }, [inView, animate, spec, gender, period, offset])

  const name = label ?? `${exercise.name.en}: FormCoach 3D demonstration (${template.label.toLowerCase()})`
  return (
    <span ref={wrap} className={`human3d ${detail ? 'human3d-detail' : ''} ${ready ? 'is-ready' : ''} ${className ?? ''}`}>
      {(!ready || unavailable) && (
        <Sketch exercise={exercise} character={character} animate={animate && unavailable} detail={detail} label={name} />
      )}
      {!unavailable && <canvas ref={canvas} width={size} height={size} role="img" aria-label={name} />}
    </span>
  )
}
