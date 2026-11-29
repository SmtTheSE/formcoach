import { useEffect, useMemo, useRef, useState } from 'react'
import { PART_ORDER, figureParts, hasSpot, type FigureOptions, type Parts } from '../lib/figure'
import {
  GROUND,
  TEMPLATE_MUSCLES,
  VIEW,
  phaseOffset,
  poseAt,
  sketchFor,
  type Scenery,
  type Template,
  type Vec,
} from '../lib/sketch'
import type { Character, Exercise } from '../lib/types'

// One requestAnimationFrame loop drives every mounted sketch.
type Tick = (now: number) => void
const subscribers = new Set<Tick>()
let frame = 0
function loop(now: number) {
  subscribers.forEach((fn) => fn(now))
  frame = subscribers.size ? requestAnimationFrame(loop) : 0
}
function subscribe(fn: Tick) {
  subscribers.add(fn)
  if (!frame) frame = requestAnimationFrame(loop)
  return () => {
    subscribers.delete(fn)
  }
}

function SceneryShape({ kind }: { kind: Scenery }) {
  switch (kind) {
    case 'bench':
      return (
        <g className="sk-scn">
          <rect className="sk-steel" x="50" y="134" width="5" height={GROUND - 134} />
          <rect className="sk-steel" x="132" y="134" width="5" height={GROUND - 134} />
          <rect className="sk-steel" x="42" y={GROUND - 4} width="22" height="4" rx="2" />
          <rect className="sk-steel" x="124" y={GROUND - 4} width="22" height="4" rx="2" />
          <rect className="sk-pad" x="34" y="127" width="114" height="9" rx="4" />
          <rect className="sk-pad-hi" x="38" y="128" width="106" height="2" rx="1" />
        </g>
      )
    case 'seat':
      return (
        <g className="sk-scn">
          <rect className="sk-steel" x="82" y="139" width="6" height={GROUND - 139} />
          <rect className="sk-steel" x="66" y={GROUND - 4} width="40" height="4" rx="2" />
          <rect className="sk-steel" x="60" y="70" width="4" height="70" />
          <rect className="sk-pad" x="52" y="66" width="9" height="64" rx="4" />
          <rect className="sk-pad" x="60" y="131" width="50" height="9" rx="4" />
          <rect className="sk-pad-hi" x="63" y="132" width="44" height="2" rx="1" />
        </g>
      )
    case 'bar':
      return (
        <g className="sk-scn">
          <rect className="sk-steel" x="28" y="4" width="5" height={GROUND - 4} />
          <rect className="sk-steel" x="172" y="4" width="5" height={GROUND - 4} />
          <rect className="sk-steel" x="20" y={GROUND - 4} width="20" height="4" rx="2" />
          <rect className="sk-steel" x="164" y={GROUND - 4} width="20" height="4" rx="2" />
          <rect className="sk-bar" x="26" y="6" width="153" height="4" rx="2" />
        </g>
      )
    case 'dipbars':
      return (
        <g className="sk-scn">
          <rect className="sk-steel" x="128" y="104" width="5" height={GROUND - 104} />
          <rect className="sk-steel" x="120" y={GROUND - 4} width="22" height="4" rx="2" />
          <rect className="sk-bar" x="62" y="103" width="76" height="4" rx="2" />
        </g>
      )
    case 'box':
      return (
        <g className="sk-scn">
          <rect className="sk-wood" x="128" y="148" width="44" height={GROUND - 148} rx="3" />
        </g>
      )
    case 'mat':
      return (
        <g className="sk-scn">
          <rect className="sk-mat" x="14" y={GROUND - 3} width="172" height="4" rx="2" />
        </g>
      )
    default:
      return null
  }
}

function cableAnchorFor(t: Template): Vec {
  if (t.id === 'pulldown') return [96, 6]
  if (['seated_row', 'row', 'seated_press'].includes(t.id)) return [186, 142]
  if (t.id === 'triceps') return [156, 22]
  if (['curl', 'upright', 'raise'].includes(t.id)) return [156, GROUND - 4]
  if (t.id === 'rear_raise') return [184, 110]
  return [182, 100]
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
    const io = new IntersectionObserver(([e]) => setInView(Boolean(e?.isIntersecting)), { rootMargin: '80px' })
    io.observe(node)
    return () => io.disconnect()
  }, [])
  return { ref, inView }
}

type Props = {
  exercise: Exercise
  character?: Character
  animate?: boolean
  className?: string
  label?: string
  /** Larger view: shows a faint ghost of the end position. */
  detail?: boolean
}

export function Sketch({ exercise, character = 'male', animate = true, className, label, detail = false }: Props) {
  const { template, prop } = useMemo(() => sketchFor(exercise), [exercise])
  const { ref: svgRef, inView } = useInView<SVGSVGElement>()
  const paths = useRef<Record<string, SVGPathElement | null>>({})
  const offset = useMemo(() => phaseOffset(exercise.id), [exercise.id])
  const period = (template.period ?? 2.6) * (detail ? 1.15 : 1)

  const options = useMemo<FigureOptions>(() => {
    const prim = (exercise.primaryMuscles ?? []).filter(hasSpot)
    const sec = (exercise.secondaryMuscles ?? []).filter(hasSpot)
    const fallback = TEMPLATE_MUSCLES[template.id] ?? [[], []]
    return {
      female: character === 'female',
      primary: prim.length ? prim : fallback[0],
      secondary: prim.length ? sec : fallback[1],
      prop,
      anchor: prop === 'cable' || prop === 'band' ? cableAnchorFor(template) : null,
      barOnBack: template.id === 'squat_bar',
    }
  }, [exercise.primaryMuscles, exercise.secondaryMuscles, template, prop, character])

  // First paint and still frame: a quarter of the way through the rep.
  const still = useMemo(() => figureParts(poseAt(template, 0.25), options), [template, options])
  const ghost = useMemo(() => (detail ? figureParts(poseAt(template, 0.5), options) : null), [detail, template, options])

  useEffect(() => {
    const apply = (parts: Parts) => {
      for (const id of PART_ORDER) {
        const el = paths.current[id]
        if (el) el.setAttribute('d', parts[id] ?? '')
      }
    }
    if (!animate || !inView) {
      apply(still)
      return
    }
    return subscribe((now) => {
      apply(figureParts(poseAt(template, now / 1000 / period + offset), options))
    })
  }, [animate, inView, template, period, offset, options, still])

  const name = label ?? `${exercise.name.en}: FormCoach sketch (${template.label.toLowerCase()})`

  return (
    <svg
      ref={svgRef}
      className={`sketch ${detail ? 'sketch-detail' : ''} ${prop === 'band' ? 'sk-is-band' : ''} ${className ?? ''}`}
      viewBox={`0 0 ${VIEW} ${VIEW}`}
      role="img"
      aria-label={name}
      data-template={template.id}
    >
      {/* Floor runs past the viewBox so letterboxed views stay seamless. */}
      <rect className="sk-floor" x={-VIEW} y={GROUND + 1} width={VIEW * 3} height={VIEW} />
      <line className="sk-ground" x1={-VIEW} y1={GROUND + 1} x2={VIEW * 2} y2={GROUND + 1} />
      <SceneryShape kind={template.scenery} />
      {options.anchor && (
        <g className="sk-scn">
          {prop === 'cable' && <rect className="sk-steel" x={options.anchor[0] + 2} y="4" width="8" height={GROUND - 4} rx="2" />}
          <circle className={prop === 'cable' ? 'sk-pulley' : 'sk-band-anchor'} cx={options.anchor[0]} cy={options.anchor[1]} r="4" />
        </g>
      )}
      {ghost && (
        <g className="sk-ghost" aria-hidden opacity={0.09}>
          {PART_ORDER.filter((id) => !/shadow|cable|muscle|Muscle|eye/.test(id)).map((id) =>
            ghost[id] ? <path key={id} d={ghost[id]} /> : null,
          )}
        </g>
      )}
      {PART_ORDER.map((id) => (
        <path
          key={id}
          className={`sk-${id}`}
          d={still[id] ?? ''}
          ref={(el) => {
            paths.current[id] = el
          }}
        />
      ))}
    </svg>
  )
}
