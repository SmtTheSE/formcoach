import { Dumbbell, Flame, Minus, PersonStanding, Plus, Printer, Share2, StretchHorizontal, TrendingUp, Weight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ExerciseDrawer } from '../components/Drawer'
import { ExerciseMedia } from '../components/Media'
import { useAppContext } from '../lib/context'
import { fullExercises } from '../lib/data'
import { labelOf, listMuscles } from '../lib/format'
import {
  applySwap,
  buildPlan,
  GOALS,
  parsePlannerInput,
  PRESETS,
  serializePlannerInput,
  swapOptions,
} from '../lib/planner'
import type { AppData, EquipmentPreset, Goal, WorkoutPlan } from '../lib/types'

const GOAL_LABEL: Record<Goal, string> = {
  hypertrophy: 'Hypertrophy',
  strength: 'Strength',
  fat_loss: 'Fat loss',
  mobility: 'Mobility',
}
const PRESET_LABEL: Record<EquipmentPreset, string> = {
  full_gym: 'Full gym',
  home_dumbbells: 'Home dumbbells',
  bodyweight: 'Bodyweight only',
}

export function PlannerPage({ data }: { data: AppData }) {
  const { character } = useAppContext()
  const [params, setParams] = useSearchParams()
  const input = useMemo(() => parsePlannerInput(params.toString()), [params])
  const pool = useMemo(() => fullExercises(data), [data])
  const generated = useMemo(() => buildPlan(pool, input), [pool, input])
  const [patched, setPatched] = useState<WorkoutPlan | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [swapFor, setSwapFor] = useState<{ day: number; slot: number; id: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const plan =
    patched &&
    patched.goal === input.goal &&
    patched.preset === input.preset &&
    patched.days === input.days &&
    patched.minutes === input.minutes
      ? patched
      : generated

  function update(partial: Partial<typeof input>) {
    const next = { ...input, ...partial }
    setPatched(null)
    setSwapFor(null)
    setParams(serializePlannerInput(next), { replace: true })
  }

  async function share() {
    const url = `${window.location.origin}${window.location.pathname}#/planner?${serializePlannerInput(input)}`
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this plan URL', url)
    }
  }

  const open = data.exercises.find((e) => e.id === openId)
  const swapList = swapFor
    ? swapOptions(pool, swapFor.id, input.preset, data.similar[swapFor.id] ?? [], 5)
    : []

  return (
    <div className="content">
      <div className="page-head">
        <h1 className="page-title">Planner</h1>
        <p className="page-sub">
          Rule-based, not a trained model. Uses the {data.meta.previewCount} fully described exercises only — the other{' '}
          {data.insights.manifestOnlyCount} catalog rows do not include equipment or programming fields.
        </p>
      </div>


      <div className="ios-plan">
        <p className="ios-section-label">Goal</p>
        <div className="ios-seg-icons" role="group" aria-label="Goal">
          {([
            ['strength', 'Strength', Dumbbell],
            ['hypertrophy', 'Hypertrophy', TrendingUp],
            ['fat_loss', 'Fat loss', Flame],
            ['mobility', 'Mobility', StretchHorizontal],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              className={input.goal === id ? 'active' : undefined}
              aria-label={label}
              aria-pressed={input.goal === id}
              onClick={() => update({ goal: id })}
            >
              <Icon size={22} strokeWidth={1.75} />
            </button>
          ))}
        </div>
        <p className="ios-section-label">Equipment</p>
        <div className="ios-equip-toggles" role="group" aria-label="Equipment">
          {([
            ['full_gym', 'Full gym', Weight],
            ['home_dumbbells', 'Home dumbbells', Dumbbell],
            ['bodyweight', 'Bodyweight', PersonStanding],
          ] as const).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              className={input.preset === id ? 'active' : undefined}
              aria-label={label}
              aria-pressed={input.preset === id}
              onClick={() => update({ preset: id })}
            >
              <Icon size={22} strokeWidth={1.75} />
            </button>
          ))}
        </div>
        <p className="ios-section-label">Days</p>
        <div className="ios-group">
          <div className="ios-row">
            Days
            <div className="ios-stepper">
              <button type="button" aria-label="Fewer days" onClick={() => update({ days: Math.max(2, input.days - 1) })}>
                <Minus size={18} />
              </button>
              <span className="mono" aria-live="polite">{input.days}</span>
              <button type="button" aria-label="More days" onClick={() => update({ days: Math.min(6, input.days + 1) })}>
                <Plus size={18} />
              </button>
            </div>
          </div>
          <div className="ios-row">
            Minutes
            <div className="ios-stepper">
              <button type="button" aria-label="Shorter session" onClick={() => update({ minutes: Math.max(30, input.minutes - 15) })}>
                <Minus size={18} />
              </button>
              <span className="mono" aria-live="polite">{input.minutes}</span>
              <button type="button" aria-label="Longer session" onClick={() => update({ minutes: Math.min(75, input.minutes + 15) })}>
                <Plus size={18} />
              </button>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, margin: '0 0 16px' }}>
          <button type="button" className="btn" style={{ flex: 1, height: 44 }} onClick={share} aria-label={copied ? 'Link copied' : 'Copy plan link'}>
            <Share2 size={18} />
          </button>
          <button type="button" className="btn" style={{ flex: 1, height: 44 }} onClick={() => window.print()} aria-label="Print plan">
            <Printer size={18} />
          </button>
        </div>
        {plan.week.map((day) => (
          <details key={day.day} className="ios-plan-day" open={day.day === 1}>
            <summary>
              Day {day.day}
              <span className="ios-row-meta">{day.focus.replaceAll('_', ' ')}</span>
            </summary>
            {day.exercises.map((slot) => {
              const ex = data.exercises.find((e) => e.id === slot.exerciseId)
              if (!ex) return null
              return (
                <button
                  key={`${day.day}-${slot.slot}`}
                  type="button"
                  className="ios-plan-item"
                  style={{ width: '100%', border: 0, background: 'transparent', textAlign: 'left' }}
                  onClick={() => setOpenId(ex.id)}
                >
                  <ExerciseMedia exercise={ex} character={character} forceStill playOnHover={false} className="table-thumb" sizes="56px" />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ex.name.en}</span>
                    <span className="muted" style={{ fontSize: 13 }}>{slot.sets} × {slot.reps}</span>
                  </span>
                </button>
              )
            })}
          </details>
        ))}
      </div>

      <div className="planner-layout">
        <form
          className="panel planner-form no-print"
          onSubmit={(e) => {
            e.preventDefault()
            setPatched(null)
            setSwapFor(null)
          }}
        >
          <h2>Session</h2>
          <div className="form-grid">
            <label>
              Goal
              <select className="select" value={input.goal} onChange={(e) => update({ goal: e.target.value as Goal })}>
                {GOALS.map((g) => (
                  <option key={g} value={g}>
                    {GOAL_LABEL[g]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Equipment
              <select
                className="select"
                value={input.preset}
                onChange={(e) => update({ preset: e.target.value as EquipmentPreset })}
              >
                {PRESETS.map((p) => (
                  <option key={p} value={p}>
                    {PRESET_LABEL[p]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Days per week
              <select className="select" value={input.days} onChange={(e) => update({ days: Number(e.target.value) })}>
                {[2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} days
                  </option>
                ))}
              </select>
            </label>
            <label>
              Minutes per session
              <select className="select" value={input.minutes} onChange={(e) => update({ minutes: Number(e.target.value) })}>
                {[30, 45, 60, 75].map((n) => (
                  <option key={n} value={n}>
                    {n} min
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary">
              Build plan
            </button>
            <button type="button" className="btn" onClick={share}>
              <Share2 size={16} /> {copied ? 'Copied' : 'Copy link'}
            </button>
            <button type="button" className="btn" onClick={() => window.print()}>
              <Printer size={16} /> Print
            </button>
          </div>
          <p className="muted" style={{ marginTop: 12, marginBottom: 0 }}>
            {plan.prescription.sets} × {plan.prescription.reps}
            {' · '}rest {plan.prescription.rest}
            {' · '}
            <span className="mono">{plan.poolSize}</span> in pool
          </p>
        </form>

        <div>
          <h2 className="print-only" style={{ fontSize: 16 }}>
            {plan.days}-day {GOAL_LABEL[plan.goal].toLowerCase()} plan · {PRESET_LABEL[plan.preset]} · {plan.minutes} min
          </h2>
          {plan.notes.map((note) => (
            <p key={note} className="note">
              {note}
            </p>
          ))}
          <div className="plan-board">
            {plan.week.map((day) => (
              <section key={day.day} className="plan-day">
                <header>
                  <span>
                    Day {day.day} · {day.focus.replaceAll('_', ' ')}
                  </span>
                  <span className="mono muted">{day.exercises.length}</span>
                </header>
                {day.exercises.map((slot) => {
                  const ex = data.exercises.find((e) => e.id === slot.exerciseId)
                  if (!ex) return null
                  return (
                    <div key={`${day.day}-${slot.slot}`} className="plan-slot">
                      <ExerciseMedia exercise={ex} character={character} forceStill playOnHover={false} className="table-thumb" sizes="44px" />
                      <div>
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ padding: 0, border: 0, cursor: 'pointer', background: 'transparent', height: 'auto', fontWeight: 600 }}
                          onClick={() => setOpenId(ex.id)}
                        >
                          {ex.name.en}
                        </button>
                        <div className="muted" style={{ fontSize: 11 }}>
                          {slot.pattern} · {slot.sets} × {slot.reps}
                          {ex.primaryMuscles ? ` · ${listMuscles(data, ex.primaryMuscles)}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn no-print"
                        onClick={() => setSwapFor({ day: day.day, slot: slot.slot, id: ex.id })}
                      >
                        Swap
                      </button>
                    </div>
                  )
                })}
              </section>
            ))}
          </div>

          {swapFor && (
            <div className="panel no-print" style={{ marginTop: 12 }}>
              <h3>
                Swap {data.exercises.find((e) => e.id === swapFor.id)?.name.en} (day {swapFor.day}, slot {swapFor.slot})
              </h3>
              {swapList.length === 0 && <p className="muted">No alternatives in this equipment pool.</p>}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {swapList.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="btn"
                    style={{ justifyContent: 'space-between' }}
                    onClick={() => {
                      setPatched(applySwap(plan, swapFor.day, swapFor.slot, opt.id, opt.pattern ?? 'core'))
                      setSwapFor(null)
                    }}
                  >
                    <span>
                      {opt.name.en} · {opt.pattern} · {labelOf(data, 'equipment', opt.equipment)}
                    </span>
                    <span className="muted">Use this</span>
                  </button>
                ))}
              </div>
              <button type="button" className="btn btn-ghost" style={{ marginTop: 8 }} onClick={() => setSwapFor(null)}>
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {open && (
        <ExerciseDrawer
          data={data}
          exercise={open}
          character={character}
          onClose={() => setOpenId(null)}
          onOpen={setOpenId}
        />
      )}
    </div>
  )
}
