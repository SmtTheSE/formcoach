import { Printer, Share2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ExerciseDrawer } from '../components/Drawer'
import { ExerciseMedia } from '../components/Media'
import { useAppContext } from '../lib/context'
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
  const generated = useMemo(() => buildPlan(data.exercises, input), [data.exercises, input])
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
    ? swapOptions(data.exercises, swapFor.id, input.preset, data.similar[swapFor.id] ?? [], 5)
    : []

  return (
    <div className="content">
      <p className="page-kicker">Planner</p>
      <h1 className="page-title">Smart workout planner</h1>
      <p className="page-lead">
        Rule-based only — not a trained model, and not medical advice. It can only pick from the{' '}
        {data.meta.previewCount} exercises in this preview, so some equipment or goal combinations will look sparse.
      </p>

      <form
        className="panel no-print"
        onSubmit={(e) => {
          e.preventDefault()
          setPatched(null)
          setSwapFor(null)
        }}
      >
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
            <Share2 size={14} /> {copied ? 'Copied link' : 'Copy shareable URL'}
          </button>
          <button type="button" className="btn" onClick={() => window.print()}>
            <Printer size={14} /> Print / Save as PDF
          </button>
        </div>
      </form>

      <p className="muted">
        Prescription: <strong>{plan.prescription.sets} sets × {plan.prescription.reps}</strong>
        {' · '}rest {plan.prescription.rest}
        {' · '}pool <span className="mono">{plan.poolSize}</span> exercises
        {' · '}
        {plan.perDay} movements per day
      </p>

      {plan.notes.map((note) => (
        <p key={note} className="note">
          {note}
        </p>
      ))}

      <h2 className="print-only" style={{ fontSize: 18 }}>
        {plan.days}-day {GOAL_LABEL[plan.goal].toLowerCase()} plan · {PRESET_LABEL[plan.preset]} · {plan.minutes} min
      </h2>

      {plan.week.map((day) => (
        <section key={day.day} className="plan-day">
          <header>
            <span>
              Day {day.day} — {day.focus.replaceAll('_', ' ')}
            </span>
            <span className="mono muted">{day.exercises.length} movements</span>
          </header>
          <div className="table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="data">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Exercise</th>
                  <th>Pattern</th>
                  <th>Equipment</th>
                  <th>Sets × reps</th>
                  <th>Primary</th>
                  <th className="no-print"> </th>
                </tr>
              </thead>
              <tbody>
                {day.exercises.map((slot) => {
                  const ex = data.exercises.find((e) => e.id === slot.exerciseId)
                  if (!ex) return null
                  return (
                    <tr key={`${day.day}-${slot.slot}`}>
                      <td className="mono">{slot.slot}</td>
                      <td>
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{ padding: 0, border: 0, cursor: 'pointer', display: 'flex', gap: 8, alignItems: 'center', background: 'transparent' }}
                          onClick={() => setOpenId(ex.id)}
                        >
                          <ExerciseMedia exercise={ex} character={character} forceStill playOnHover={false} className="table-thumb" />
                          <span style={{ fontWeight: 600, color: 'var(--text)' }}>{ex.name.en}</span>
                        </button>
                      </td>
                      <td>{slot.pattern}</td>
                      <td>{labelOf(data, 'equipment', ex.equipment)}</td>
                      <td className="mono">
                        {slot.sets} × {slot.reps}
                      </td>
                      <td>{listMuscles(data, ex.primaryMuscles)}</td>
                      <td className="no-print">
                        <button
                          type="button"
                          className="btn"
                          onClick={() => setSwapFor({ day: day.day, slot: slot.slot, id: ex.id })}
                        >
                          Swap
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      {swapFor && (
        <div className="panel no-print">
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
                  setPatched(applySwap(plan, swapFor.day, swapFor.slot, opt.id, opt.pattern))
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
