/**
 * Original front/back body map. Shapes are simple ellipses and rounded
 * rectangles drawn for FormCoach; primary muscles fill with the accent colour,
 * secondary muscles with a softer tint.
 */
type Shape =
  | { k: 'e'; cx: number; cy: number; rx: number; ry: number; r?: number }
  | { k: 'r'; x: number; y: number; w: number; h: number; r?: number }

type View = 'front' | 'back'

// Coordinates are for one 100x200 figure; mirrored shapes are listed once per side.
const REGIONS: Record<string, { view: View; shapes: Shape[] }[]> = {
  pectoralis_major: [{ view: 'front', shapes: [{ k: 'e', cx: 40, cy: 52, rx: 10, ry: 7 }, { k: 'e', cx: 60, cy: 52, rx: 10, ry: 7 }] }],
  anterior_deltoid: [{ view: 'front', shapes: [{ k: 'e', cx: 27, cy: 46, rx: 6, ry: 7 }, { k: 'e', cx: 73, cy: 46, rx: 6, ry: 7 }] }],
  lateral_deltoid: [
    { view: 'front', shapes: [{ k: 'e', cx: 24, cy: 47, rx: 4, ry: 6 }, { k: 'e', cx: 76, cy: 47, rx: 4, ry: 6 }] },
    { view: 'back', shapes: [{ k: 'e', cx: 24, cy: 47, rx: 4, ry: 6 }, { k: 'e', cx: 76, cy: 47, rx: 4, ry: 6 }] },
  ],
  posterior_deltoid: [{ view: 'back', shapes: [{ k: 'e', cx: 28, cy: 47, rx: 6, ry: 6 }, { k: 'e', cx: 72, cy: 47, rx: 6, ry: 6 }] }],
  biceps_brachii: [{ view: 'front', shapes: [{ k: 'e', cx: 23, cy: 64, rx: 4.5, ry: 9 }, { k: 'e', cx: 77, cy: 64, rx: 4.5, ry: 9 }] }],
  brachialis: [{ view: 'front', shapes: [{ k: 'e', cx: 21, cy: 70, rx: 3, ry: 5 }, { k: 'e', cx: 79, cy: 70, rx: 3, ry: 5 }] }],
  triceps_brachii: [{ view: 'back', shapes: [{ k: 'e', cx: 23, cy: 64, rx: 4.5, ry: 10 }, { k: 'e', cx: 77, cy: 64, rx: 4.5, ry: 10 }] }],
  forearm_flexors: [
    { view: 'front', shapes: [{ k: 'e', cx: 19, cy: 86, rx: 4, ry: 10 }, { k: 'e', cx: 81, cy: 86, rx: 4, ry: 10 }] },
    { view: 'back', shapes: [{ k: 'e', cx: 19, cy: 86, rx: 4, ry: 10 }, { k: 'e', cx: 81, cy: 86, rx: 4, ry: 10 }] },
  ],
  rectus_abdominis: [{ view: 'front', shapes: [{ k: 'r', x: 43, y: 61, w: 14, h: 30, r: 4 }] }],
  obliques: [{ view: 'front', shapes: [{ k: 'e', cx: 37, cy: 74, rx: 4, ry: 10 }, { k: 'e', cx: 63, cy: 74, rx: 4, ry: 10 }] }],
  serratus_anterior: [{ view: 'front', shapes: [{ k: 'e', cx: 33, cy: 62, rx: 3, ry: 5 }, { k: 'e', cx: 67, cy: 62, rx: 3, ry: 5 }] }],
  trapezius: [{ view: 'back', shapes: [{ k: 'e', cx: 50, cy: 46, rx: 15, ry: 8 }] }],
  rhomboids: [{ view: 'back', shapes: [{ k: 'r', x: 42, y: 50, w: 16, h: 12, r: 3 }] }],
  latissimus_dorsi: [{ view: 'back', shapes: [{ k: 'e', cx: 37, cy: 66, rx: 7, ry: 12 }, { k: 'e', cx: 63, cy: 66, rx: 7, ry: 12 }] }],
  erector_spinae: [{ view: 'back', shapes: [{ k: 'r', x: 44, y: 66, w: 12, h: 26, r: 4 }] }],
  gluteus_maximus: [{ view: 'back', shapes: [{ k: 'e', cx: 42, cy: 103, rx: 9, ry: 8 }, { k: 'e', cx: 58, cy: 103, rx: 9, ry: 8 }] }],
  gluteus_medius: [{ view: 'back', shapes: [{ k: 'e', cx: 35, cy: 95, rx: 5, ry: 4 }, { k: 'e', cx: 65, cy: 95, rx: 5, ry: 4 }] }],
  hip_flexors: [{ view: 'front', shapes: [{ k: 'e', cx: 41, cy: 98, rx: 5, ry: 4 }, { k: 'e', cx: 59, cy: 98, rx: 5, ry: 4 }] }],
  quadriceps: [{ view: 'front', shapes: [{ k: 'e', cx: 40, cy: 122, rx: 7, ry: 17 }, { k: 'e', cx: 60, cy: 122, rx: 7, ry: 17 }] }],
  adductors: [{ view: 'front', shapes: [{ k: 'e', cx: 46, cy: 114, rx: 3, ry: 10 }, { k: 'e', cx: 54, cy: 114, rx: 3, ry: 10 }] }],
  hamstrings: [{ view: 'back', shapes: [{ k: 'e', cx: 41, cy: 126, rx: 6.5, ry: 15 }, { k: 'e', cx: 59, cy: 126, rx: 6.5, ry: 15 }] }],
  gastrocnemius: [{ view: 'back', shapes: [{ k: 'e', cx: 41, cy: 158, rx: 5, ry: 11 }, { k: 'e', cx: 59, cy: 158, rx: 5, ry: 11 }] }],
  soleus: [{ view: 'back', shapes: [{ k: 'e', cx: 41, cy: 172, rx: 3.5, ry: 6 }, { k: 'e', cx: 59, cy: 172, rx: 3.5, ry: 6 }] }],
  tibialis_anterior: [{ view: 'front', shapes: [{ k: 'e', cx: 40, cy: 160, rx: 3, ry: 11 }, { k: 'e', cx: 60, cy: 160, rx: 3, ry: 11 }] }],
  neck: [
    { view: 'front', shapes: [{ k: 'r', x: 45, y: 30, w: 10, h: 8, r: 3 }] },
    { view: 'back', shapes: [{ k: 'r', x: 45, y: 30, w: 10, h: 8, r: 3 }] },
  ],
}

/** Synonyms the data may use for the regions above. */
const ALIAS: Record<string, string> = {
  abs: 'rectus_abdominis',
  transverse_abdominis: 'rectus_abdominis',
  core: 'rectus_abdominis',
  lats: 'latissimus_dorsi',
  traps: 'trapezius',
  lower_back: 'erector_spinae',
  glutes: 'gluteus_maximus',
  calves: 'gastrocnemius',
  forearms: 'forearm_flexors',
  forearm_extensors: 'forearm_flexors',
  brachioradialis: 'forearm_flexors',
  chest: 'pectoralis_major',
  pectoralis_minor: 'pectoralis_major',
  teres_major: 'latissimus_dorsi',
  infraspinatus: 'posterior_deltoid',
  rotator_cuff: 'posterior_deltoid',
  abductors: 'gluteus_medius',
  tensor_fasciae_latae: 'gluteus_medius',
}

function Silhouette() {
  return (
    <g className="mm-body">
      <circle cx="50" cy="20" r="11" />
      <rect x="44" y="28" width="12" height="10" rx="4" />
      <path d="M26 40 Q50 32 74 40 L72 94 Q50 102 28 94 Z" />
      <rect x="16" y="42" width="12" height="36" rx="6" />
      <rect x="72" y="42" width="12" height="36" rx="6" />
      <rect x="14" y="74" width="10" height="28" rx="5" />
      <rect x="76" y="74" width="10" height="28" rx="5" />
      <path d="M30 92 L70 92 L68 112 L32 112 Z" />
      <rect x="31" y="102" width="17" height="44" rx="8" />
      <rect x="52" y="102" width="17" height="44" rx="8" />
      <rect x="34" y="144" width="12" height="40" rx="6" />
      <rect x="54" y="144" width="12" height="40" rx="6" />
    </g>
  )
}

function ShapeEl({ s, className }: { s: Shape; className: string }) {
  if (s.k === 'e') return <ellipse className={className} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} />
  return <rect className={className} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r ?? 2} />
}

function resolve(id: string): string {
  return REGIONS[id] ? id : ALIAS[id] ?? id
}

export function MuscleMap({
  primary,
  secondary = [],
  label,
  className,
}: {
  primary: string[]
  secondary?: string[]
  label?: string
  className?: string
}) {
  const prim = new Set(primary.map(resolve))
  const sec = new Set(secondary.map(resolve).filter((m) => !prim.has(m)))
  const views: View[] = ['front', 'back']
  return (
    <svg className={`muscle-map ${className ?? ''}`} viewBox="0 0 220 200" role="img" aria-label={label ?? 'Muscles worked'}>
      {views.map((view, i) => (
        <g key={view} transform={`translate(${i * 115 + 2} 0)`}>
          <Silhouette />
          {[...sec].flatMap((m) =>
            (REGIONS[m] ?? []).filter((r) => r.view === view).flatMap((r, ri) =>
              r.shapes.map((s, si) => <ShapeEl key={`s-${m}-${ri}-${si}`} s={s} className="mm-secondary" />),
            ),
          )}
          {[...prim].flatMap((m) =>
            (REGIONS[m] ?? []).filter((r) => r.view === view).flatMap((r, ri) =>
              r.shapes.map((s, si) => <ShapeEl key={`p-${m}-${ri}-${si}`} s={s} className="mm-primary" />),
            ),
          )}
          <text x="50" y="198" textAnchor="middle" className="mm-caption">
            {view}
          </text>
        </g>
      ))}
    </svg>
  )
}
