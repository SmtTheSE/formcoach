import { Sketch } from '../components/Sketch'
import { useAppContext } from '../lib/context'
import { TEMPLATES } from '../lib/sketch'
import type { Exercise } from '../lib/types'

/** Sample exercise names that resolve to each template, with a matching prop. */
const SAMPLES: Record<string, [string, string?]> = {
  squat: ['Goblet Squat', 'kettlebell'],
  squat_bar: ['Barbell Back Squat', 'barbell'],
  lunge: ['Dumbbell Lunge', 'dumbbell'],
  hinge: ['Romanian Deadlift', 'barbell'],
  swing: ['Kettlebell Swing', 'kettlebell'],
  bridge: ['Glute Bridge'],
  bench: ['Barbell Bench Press', 'barbell'],
  fly: ['Dumbbell Fly', 'dumbbell'],
  pullover: ['Dumbbell Pullover', 'dumbbell'],
  overhead: ['Dumbbell Shoulder Press', 'dumbbell'],
  pushup: ['Push-Up'],
  plank: ['Plank'],
  row: ['Barbell Bent-Over Row', 'barbell'],
  seated_row: ['Seated Cable Row', 'cable'],
  pullup: ['Pull-Up'],
  pulldown: ['Lat Pulldown', 'cable'],
  dip: ['Parallel Bar Dip'],
  curl: ['Dumbbell Biceps Curl', 'dumbbell'],
  triceps: ['Cable Triceps Pushdown', 'cable'],
  triceps_overhead: ['Overhead Triceps Extension', 'dumbbell'],
  raise: ['Dumbbell Front Raise', 'dumbbell'],
  rear_raise: ['Rear Delt Fly Bent Over', 'dumbbell'],
  upright: ['Barbell Upright Row', 'barbell'],
  calf: ['Standing Calf Raise'],
  crunch: ['Crunch'],
  situp: ['Sit-Up'],
  leg_raise: ['Lying Leg Raise'],
  hanging_raise: ['Hanging Knee Raise'],
  rotation: ['Cable Woodchop', 'cable'],
  kickback: ['Band Glute Kickback', 'resistance_band'],
  leg_ext: ['Leg Extension', 'machine'],
  leg_curl: ['Seated Leg Curl', 'machine'],
  seated_press: ['Machine Chest Press', 'machine'],
  march: ['High Knee March'],
  jump: ['Squat Jump'],
  stretch: ['Standing Hamstring Stretch'],
}

function sample(id: string): Exercise {
  const [name, equipment] = SAMPLES[id] ?? [TEMPLATES[id]!.label]
  return {
    id: `sample-${id}`,
    name: { en: name, de: name, es: name, fr: name },
    category: id === 'stretch' ? 'stretching' : 'strength',
    coverage: 'full',
    animation: false,
    equipment,
  }
}

/** Unlisted review page: every motion template at a large size. */
export function SketchesPage() {
  const { character, motion } = useAppContext()
  return (
    <div className="content">
      <div className="page-head">
        <h1 className="page-title">Sketch templates</h1>
        <p className="page-sub">All {Object.keys(TEMPLATES).length} FormCoach motion templates, with the faint end position shown behind.</p>
      </div>
      <div className="sketch-gallery">
        {Object.keys(TEMPLATES).map((id) => (
          <figure key={id}>
            <Sketch exercise={sample(id)} character={character} animate={motion} detail />
            <figcaption>
              <strong>{TEMPLATES[id]!.label}</strong> <span className="mono muted">{id}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}
