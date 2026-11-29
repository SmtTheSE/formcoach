import {
  CalendarPlus,
  Copy,
  Dumbbell,
  Flame,
  Minus,
  PersonStanding,
  Play,
  Plus,
  Printer,
  Share2,
  StretchHorizontal,
  Trash2,
  TrendingUp,
  Weight,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ExerciseDrawer } from '../components/Drawer'
import { ExerciseMedia } from '../components/Media'
import { useAppContext } from '../lib/context'
import { fullExercises } from '../lib/data'
import { labelOf, listMuscles } from '../lib/format'
import { deleteSavedPlan, loadSavedPlans, savePlan } from '../lib/planner-store'
import {
  addOptions,
  applyAdd,
  applyRemove,
  applySwap,
  buildPlan,
  defaultPlanName,
  FOCUS_LABEL,
  GOAL_LABEL,
  GOALS,
  LEVEL_LABEL,
  LEVELS,
  newPlanSeed,
  parsePlannerInput,
  planToIcs,
  planToText,
  PRESET_LABEL,
  PRESETS,
  serializePlannerInput,
  swapOptions,
} from '../lib/planner'
import type { AppData, EquipmentPreset, Exercise, ExperienceLevel, Goal, PlannerInput, SavedPlan, WorkoutPlan } from '../lib/types'

type WorkoutPhase = 'work' | 'rest' | 'done'
type WorkoutSession = {
  day: number
  exerciseIndex: number
  setIndex: number
  phase: WorkoutPhase
  restLeft: number
  checked: boolean[][]
}

const GOAL_ICONS = [
  ['strength', 'Strength', Dumbbell],
  ['hypertrophy', 'Hypertrophy', TrendingUp],
  ['fat_loss', 'Fat loss', Flame],
  ['mobility', 'Mobility', StretchHorizontal],
] as const

const PRESET_ICONS = [
  ['full_gym', 'Full gym', Weight],
  ['home_dumbbells', 'Home dumbbells', Dumbbell],
  ['bodyweight', 'Bodyweight', PersonStanding],
] as const

function lookupIn(data: AppData) {
  return (id: string) => data.exercises.find((e) => e.id === id)
}


function useDesktopPlanner(): boolean {
  const [desktop, setDesktop] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const onChange = () => setDesktop(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return desktop
}

function formatClock(seconds: number): string {
  const m = Math.floor(Math.max(0, seconds) / 60)
  const s = Math.max(0, seconds) % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

function sameOptions(a: PlannerInput, b: Pick<WorkoutPlan, 'goal' | 'preset' | 'days' | 'minutes' | 'level'>): boolean {
  return a.goal === b.goal && a.preset === b.preset && a.days === b.days && a.minutes === b.minutes && (a.level ?? 'any') === (b.level ?? 'any')
}

function emptyChecks(plan: WorkoutPlan, dayNum: number): boolean[][] {
  const day = plan.week.find((d) => d.day === dayNum)
  return (day?.exercises ?? []).map((slot) => Array.from({ length: slot.sets }, () => false))
}

export function PlannerPage({ data }: { data: AppData }) {
  const { character } = useAppContext()
  const desktop = useDesktopPlanner()
  const [params, setParams] = useSearchParams()
  const input = useMemo(() => parsePlannerInput(params.toString()), [params])
  const pool = useMemo(() => fullExercises(data), [data])
  const find = useMemo(() => lookupIn(data), [data])
  const [plan, setPlan] = useState<WorkoutPlan | null>(() => (input.seed ? buildPlan(pool, input) : null))
  const [openId, setOpenId] = useState<string | null>(null)
  const [swapFor, setSwapFor] = useState<{ day: number; slot: number; id: string } | null>(null)
  const [addFor, setAddFor] = useState<number | null>(null)
  const [copied, setCopied] = useState<'link' | 'text' | null>(null)
  const [saved, setSaved] = useState<SavedPlan[]>(() => loadSavedPlans())
  const [saveName, setSaveName] = useState('')
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [workout, setWorkout] = useState<WorkoutSession | null>(null)

  useEffect(() => {
    if (!status) return
    const t = window.setTimeout(() => setStatus(null), 2400)
    return () => window.clearTimeout(t)
  }, [status])

  useEffect(() => {
    if (!workout || workout.phase !== 'rest') return
    const t = window.setInterval(() => {
      setWorkout((cur) => {
        if (!cur || cur.phase !== 'rest') return cur
        if (cur.restLeft <= 1) return { ...cur, phase: 'work', restLeft: 0 }
        return { ...cur, restLeft: cur.restLeft - 1 }
      })
    }, 1000)
    return () => window.clearInterval(t)
  }, [workout?.phase, workout?.day, workout?.exerciseIndex, workout?.setIndex])

  function setInput(partial: Partial<PlannerInput>, keepPlan = false) {
    const next = { ...input, ...partial, seed: keepPlan ? (partial.seed ?? input.seed) : 0 }
    setSwapFor(null)
    setAddFor(null)
    if (!keepPlan) {
      setPlan(null)
      setWorkout(null)
    }
    setParams(serializePlannerInput(next), { replace: true })
  }

  function generate(kind: 'build' | 'regenerate' = 'build') {
    const seed = newPlanSeed()
    const next = { ...input, seed }
    const built = buildPlan(pool, next)
    setParams(serializePlannerInput(next), { replace: true })
    setPlan(built)
    setSwapFor(null)
    setAddFor(null)
    setWorkout(null)
    setSaveName(defaultPlanName(built))
    setStatus(kind === 'regenerate' ? 'New week generated from the same options.' : 'Plan built from the catalog.')
  }

  function patch(next: WorkoutPlan) {
    setPlan(next)
    setSwapFor(null)
    setAddFor(null)
  }

  async function copyText(value: string, kind: 'link' | 'text') {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(kind)
      window.setTimeout(() => setCopied(null), 2000)
    } catch {
      window.prompt(kind === 'link' ? 'Copy this plan URL' : 'Copy this plan', value)
    }
  }

  function shareUrl() {
    if (!plan) return
    const url = `${window.location.origin}${window.location.pathname}#/planner?${serializePlannerInput({ ...input, seed: plan.seed })}`
    return url
  }

  async function sharePlan() {
    if (!plan) return
    const url = shareUrl()!
    const text = planToText(plan, find)
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: defaultPlanName(plan), text, url })
        setStatus('Share sheet opened.')
        return
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return
      }
    }
    await copyText(`${text}\n${url}`, 'link')
    setStatus('Plan copied. Web Share is not available here, so it went to the clipboard.')
  }

  function downloadIcs() {
    if (!plan) return
    const blob = new Blob([planToIcs(plan, find)], { type: 'text/calendar;charset=utf-8' })
    const href = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = href
    a.download = 'formcoach-plan.ics'
    a.click()
    URL.revokeObjectURL(href)
    setStatus('Calendar file downloaded.')
  }

  function confirmSave() {
    if (!plan) return
    setSaved(savePlan(saved, plan, saveName || defaultPlanName(plan)))
    setSaving(false)
    setStatus('Plan saved on this device.')
  }

  function openSaved(row: SavedPlan) {
    setParams(serializePlannerInput(row.input), { replace: true })
    setPlan(row.plan)
    setSaveName(row.name)
    setSwapFor(null)
    setAddFor(null)
    setWorkout(null)
    setStatus(`Opened “${row.name}”.`)
  }

  function startWorkout(day: number) {
    if (!plan) return
    setWorkout({
      day,
      exerciseIndex: 0,
      setIndex: 0,
      phase: 'work',
      restLeft: 0,
      checked: emptyChecks(plan, day),
    })
  }

  function completeSet() {
    if (!plan || !workout || workout.phase !== 'work') return
    const day = plan.week.find((d) => d.day === workout.day)
    if (!day) return
    const slot = day.exercises[workout.exerciseIndex]
    if (!slot) return
    const checked = workout.checked.map((sets, i) =>
      i === workout.exerciseIndex ? sets.map((v, j) => (j === workout.setIndex ? true : v)) : sets,
    )
    const lastSet = workout.setIndex + 1 >= slot.sets
    const lastExercise = workout.exerciseIndex + 1 >= day.exercises.length
    if (!lastSet) {
      setWorkout({
        ...workout,
        checked,
        phase: 'rest',
        restLeft: plan.prescription.restSeconds || 60,
        setIndex: workout.setIndex + 1,
      })
      return
    }
    if (!lastExercise) {
      setWorkout({
        ...workout,
        checked,
        phase: 'rest',
        restLeft: plan.prescription.restSeconds || 60,
        exerciseIndex: workout.exerciseIndex + 1,
        setIndex: 0,
      })
      return
    }
    setWorkout({ ...workout, checked, phase: 'done', restLeft: 0 })
  }

  function skipRest() {
    if (!workout || workout.phase !== 'rest') return
    setWorkout({ ...workout, phase: 'work', restLeft: 0 })
  }

  const open = data.exercises.find((e) => e.id === openId)
  const stale = plan ? !sameOptions(input, plan) : false
  const swapList = swapFor ? swapOptions(pool, swapFor.id, input.preset, data.similar[swapFor.id] ?? [], 5) : []
  const addList = addFor != null && plan ? addOptions(pool, plan, addFor, 8) : []
  const workoutDay = plan && workout ? plan.week.find((d) => d.day === workout.day) : undefined
  const workoutSlot = workoutDay?.exercises[workout?.exerciseIndex ?? 0]
  const workoutEx = workoutSlot ? find(workoutSlot.exerciseId) : undefined
  const emptyPool = pool.length === 0

  const actionButtons = plan ? (
    <div className="plan-actions no-print">
      <button type="button" className="btn" onClick={() => { setSaving(true); setSaveName(saveName || defaultPlanName(plan)) }}>
        Save
      </button>
      <button type="button" className="btn" onClick={() => copyText(planToText(plan, find), 'text')}>
        <Copy size={16} /> {copied === 'text' ? 'Copied text' : 'Copy text'}
      </button>
      <button type="button" className="btn" onClick={downloadIcs}>
        <CalendarPlus size={16} /> Download .ics
      </button>
      <button type="button" className="btn" onClick={sharePlan}>
        <Share2 size={16} /> {copied === 'link' ? 'Copied' : 'Share'}
      </button>
      <button type="button" className="btn" onClick={() => window.print()}>
        <Printer size={16} /> Print
      </button>
    </div>
  ) : null

  return (
    <div className="content">
      <div className="page-head">
        <h1 className="page-title">Planner</h1>
        <p className="page-sub">
          Builds a real week from the {data.insights.fullCount ?? data.meta.previewCount} planner-ready exercises in the
          catalog. Every control below does something you can use in the gym.
        </p>
      </div>

      {!desktop ? <div className="ios-plan">
        <p className="ios-section-label">Goal</p>
        <div className="ios-seg-icons" role="group" aria-label="Goal">
          {GOAL_ICONS.map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              className={input.goal === id ? 'active' : undefined}
              aria-label={label}
              aria-pressed={input.goal === id}
              onClick={() => setInput({ goal: id })}
            >
              <Icon size={22} strokeWidth={1.75} />
            </button>
          ))}
        </div>
        <p className="ios-section-label">Equipment</p>
        <div className="ios-equip-toggles" role="group" aria-label="Equipment">
          {PRESET_ICONS.map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              className={input.preset === id ? 'active' : undefined}
              aria-label={label}
              aria-pressed={input.preset === id}
              onClick={() => setInput({ preset: id })}
            >
              <Icon size={22} strokeWidth={1.75} />
            </button>
          ))}
        </div>
        <p className="ios-section-label">Level</p>
        <div className="ios-group">
          {LEVELS.map((level) => (
            <button
              key={level}
              type="button"
              className="ios-row"
              aria-pressed={input.level === level}
              onClick={() => setInput({ level })}
            >
              {LEVEL_LABEL[level]}
              {input.level === level ? <span className="ios-row-meta">Selected</span> : null}
            </button>
          ))}
          <div className="ios-row">
            Days
            <div className="ios-stepper">
              <button type="button" aria-label="Fewer days" onClick={() => setInput({ days: Math.max(2, input.days - 1) })}>
                <Minus size={18} />
              </button>
              <span className="mono" aria-live="polite">{input.days}</span>
              <button type="button" aria-label="More days" onClick={() => setInput({ days: Math.min(6, input.days + 1) })}>
                <Plus size={18} />
              </button>
            </div>
          </div>
          <div className="ios-row">
            Minutes
            <div className="ios-stepper">
              <button type="button" aria-label="Shorter session" onClick={() => setInput({ minutes: Math.max(30, input.minutes - 15) })}>
                <Minus size={18} />
              </button>
              <span className="mono" aria-live="polite">{input.minutes}</span>
              <button type="button" aria-label="Longer session" onClick={() => setInput({ minutes: Math.min(75, input.minutes + 15) })}>
                <Plus size={18} />
              </button>
            </div>
          </div>
        </div>
        <div className="plan-actions" style={{ margin: '0 0 16px' }}>
          <button type="button" className="btn btn-primary" style={{ flex: 1, height: 44 }} onClick={() => generate(plan ? 'regenerate' : 'build')}>
            {plan ? (stale ? 'Rebuild plan' : 'Regenerate') : 'Build plan'}
          </button>
        </div>
        {actionButtons}
        {saving && plan ? <SaveForm name={saveName} onName={setSaveName} onSave={confirmSave} onCancel={() => setSaving(false)} /> : null}
        <SavedList saved={saved} onOpen={openSaved} onDelete={(id) => setSaved(deleteSavedPlan(saved, id))} />
        {status ? <p className="muted" role="status">{status}</p> : null}
        {emptyPool ? (
          <div className="plan-error" role="alert">No planner-ready exercises are loaded, so a week cannot be built.</div>
        ) : null}
        {!plan && !emptyPool ? (
          <div className="plan-empty" data-testid="planner-empty">
            <p>No plan yet. Pick a goal, equipment, and level, then build a week from catalog exercises that already have equipment and muscle data.</p>
          </div>
        ) : null}
        {plan ? (
          <>
            {stale ? <p className="note">Options changed. Rebuild to apply them to a new week.</p> : null}
            {plan.notes.map((note) => (
              <p key={note} className="note">{note}</p>
            ))}
            {plan.week.map((day) => (
              <details key={day.day} className="ios-plan-day" open={day.day === 1}>
                <summary>
                  Day {day.day}
                  <span className="ios-row-meta">{FOCUS_LABEL[day.focus]}</span>
                </summary>
                <div className="ios-plan-actions" style={{ padding: '8px 12px 0' }}>
                  <button type="button" className="btn btn-primary" onClick={() => startWorkout(day.day)}>
                    <Play size={16} /> Start workout
                  </button>
                  <button type="button" className="btn" onClick={() => setAddFor(day.day)}>
                    Add exercise
                  </button>
                </div>
                {day.exercises.map((slot) => {
                  const ex = find(slot.exerciseId)
                  if (!ex) return <p key={`${day.day}-${slot.slot}`} className="plan-error">Missing exercise {slot.exerciseId}.</p>
                  return (
                    <div key={`${day.day}-${slot.slot}`} className="ios-plan-item" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
                      <button
                        type="button"
                        className="ios-plan-item-row"
                        style={{ width: '100%', border: 0, background: 'transparent', textAlign: 'left', padding: 0 }}
                        onClick={() => setOpenId(ex.id)}
                      >
                        <ExerciseMedia exercise={ex} character={character} forceStill playOnHover={false} className="table-thumb" sizes="56px" />
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span style={{ display: 'block', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ex.name.en}</span>
                          <span className="muted" style={{ fontSize: 13 }}>{slot.sets} × {slot.reps} · rest {plan.prescription.rest}</span>
                        </span>
                      </button>
                      <div className="ios-plan-actions">
                        <button type="button" className="btn" onClick={() => setSwapFor({ day: day.day, slot: slot.slot, id: ex.id })}>Swap</button>
                        <button type="button" className="btn" aria-label={`Remove ${ex.name.en}`} onClick={() => patch(applyRemove(plan, day.day, slot.slot))}>
                          <Trash2 size={14} /> Remove
                        </button>
                      </div>
                    </div>
                  )
                })}
                {addFor === day.day ? (
                  <SwapOrAdd
                    title={`Add to day ${day.day}`}
                    empty="No more catalog alternatives in this equipment pool."
                    options={addList}
                    data={data}
                    onPick={(opt) => patch(applyAdd(plan, pool, day.day, opt.id))}
                    onCancel={() => setAddFor(null)}
                  />
                ) : null}
              </details>
            ))}
          </>
        ) : null}
        {swapFor && plan ? (
          <SwapOrAdd
            title={`Swap ${find(swapFor.id)?.name.en ?? 'exercise'} (same muscle or pattern)`}
            empty="No alternatives in this equipment pool that share the muscle or pattern."
            options={swapList}
            data={data}
            onPick={(opt) => patch(applySwap(plan, swapFor.day, swapFor.slot, opt.id, opt.pattern ?? 'core'))}
            onCancel={() => setSwapFor(null)}
          />
        ) : null}
      </div> : null}

      {desktop ? <div className="planner-layout">
        <form
          className="panel planner-form no-print"
          onSubmit={(e) => {
            e.preventDefault()
            generate(plan ? 'regenerate' : 'build')
          }}
        >
          <h2>Session</h2>
          <div className="form-grid">
            <label>
              Goal
              <select className="select" value={input.goal} onChange={(e) => setInput({ goal: e.target.value as Goal })}>
                {GOALS.map((g) => (
                  <option key={g} value={g}>{GOAL_LABEL[g]}</option>
                ))}
              </select>
            </label>
            <label>
              Equipment
              <select className="select" value={input.preset} onChange={(e) => setInput({ preset: e.target.value as EquipmentPreset })}>
                {PRESETS.map((p) => (
                  <option key={p} value={p}>{PRESET_LABEL[p]}</option>
                ))}
              </select>
            </label>
            <label>
              Level
              <select className="select" value={input.level ?? 'any'} onChange={(e) => setInput({ level: e.target.value as ExperienceLevel })}>
                {LEVELS.map((level) => (
                  <option key={level} value={level}>{LEVEL_LABEL[level]}</option>
                ))}
              </select>
            </label>
            <label>
              Days per week
              <select className="select" value={input.days} onChange={(e) => setInput({ days: Number(e.target.value) })}>
                {[2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>{n} days</option>
                ))}
              </select>
            </label>
            <label>
              Minutes per session
              <select className="select" value={input.minutes} onChange={(e) => setInput({ minutes: Number(e.target.value) })}>
                {[30, 45, 60, 75].map((n) => (
                  <option key={n} value={n}>{n} min</option>
                ))}
              </select>
            </label>
          </div>
          <div className="plan-actions">
            <button type="submit" className="btn btn-primary">
              {plan ? (stale ? 'Rebuild plan' : 'Regenerate') : 'Build plan'}
            </button>
          </div>
          {actionButtons}
          {saving && plan ? <SaveForm name={saveName} onName={setSaveName} onSave={confirmSave} onCancel={() => setSaving(false)} /> : null}
          <SavedList saved={saved} onOpen={openSaved} onDelete={(id) => setSaved(deleteSavedPlan(saved, id))} />
          {status ? <p className="muted" role="status">{status}</p> : null}
          {plan ? (
            <p className="muted" style={{ marginTop: 12, marginBottom: 0 }}>
              {plan.prescription.sets} × {plan.prescription.reps}
              {' · '}rest {plan.prescription.rest}
              {' · '}
              <span className="mono">{plan.poolSize}</span> in pool
            </p>
          ) : null}
        </form>

        <div>
          {plan ? (
            <>
              <h2 className="print-only" style={{ fontSize: 16 }}>
                {defaultPlanName(plan)} · {plan.minutes} min
              </h2>
              {stale ? <p className="note">Options changed. Rebuild to apply them to a new week.</p> : null}
              {plan.notes.map((note) => (
                <p key={note} className="note">{note}</p>
              ))}
              <div className="plan-board">
                {plan.week.map((day) => (
                  <section key={day.day} className="plan-day">
                    <header>
                      <span>Day {day.day} · {FOCUS_LABEL[day.focus]}</span>
                      <span className="mono muted">{day.exercises.length}</span>
                    </header>
                    <div className="plan-slot-actions" style={{ padding: 8 }}>
                      <button type="button" className="btn btn-primary no-print" onClick={() => startWorkout(day.day)}>
                        <Play size={14} /> Start workout
                      </button>
                      <button type="button" className="btn no-print" onClick={() => setAddFor(day.day)}>Add</button>
                    </div>
                    {day.exercises.map((slot) => {
                      const ex = find(slot.exerciseId)
                      if (!ex) {
                        return <div key={`${day.day}-${slot.slot}`} className="plan-error">Missing exercise {slot.exerciseId}.</div>
                      }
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
                          <div className="plan-slot-actions no-print">
                            <button type="button" className="btn" onClick={() => setSwapFor({ day: day.day, slot: slot.slot, id: ex.id })}>Swap</button>
                            <button type="button" className="btn" aria-label={`Remove ${ex.name.en}`} onClick={() => patch(applyRemove(plan, day.day, slot.slot))}>Remove</button>
                          </div>
                        </div>
                      )
                    })}
                    {addFor === day.day ? (
                      <SwapOrAdd
                        title="Add an exercise"
                        empty="No more catalog alternatives in this equipment pool."
                        options={addList}
                        data={data}
                        onPick={(opt) => patch(applyAdd(plan, pool, day.day, opt.id))}
                        onCancel={() => setAddFor(null)}
                      />
                    ) : null}
                  </section>
                ))}
              </div>
              {swapFor && (
                <SwapOrAdd
                  title={`Swap ${find(swapFor.id)?.name.en ?? 'exercise'} (day ${swapFor.day}, slot ${swapFor.slot})`}
                  empty="No alternatives in this equipment pool that share the muscle or pattern."
                  options={swapList}
                  data={data}
                  onPick={(opt) => patch(applySwap(plan, swapFor.day, swapFor.slot, opt.id, opt.pattern ?? 'core'))}
                  onCancel={() => setSwapFor(null)}
                />
              )}
            </>
          ) : (
            <div className="plan-empty" data-testid="planner-empty-desktop">
              <p>No plan yet. Set the session options and press Build plan. The week comes from planner-ready catalog rows, not placeholders.</p>
            </div>
          )}
        </div>
      </div>

 : null}

      {workout && plan && workoutDay ? (
        <div className="workout-overlay no-print" role="dialog" aria-labelledby="workout-title">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
            <h2 id="workout-title" style={{ margin: 0, fontSize: 20 }}>
              Day {workout.day} · {FOCUS_LABEL[workoutDay.focus]}
            </h2>
            <button type="button" className="btn" onClick={() => setWorkout(null)}>End workout</button>
          </div>
          {workout.phase === 'done' ? (
            <div className="plan-empty" style={{ marginTop: 24 }}>
              <p>Session complete. Every set on this day is checked off.</p>
              <button type="button" className="btn btn-primary" onClick={() => setWorkout(null)}>Close</button>
            </div>
          ) : workoutEx && workoutSlot ? (
            <>
              <p className="workout-progress">
                Exercise {workout.exerciseIndex + 1} of {workoutDay.exercises.length} · set {Math.min(workout.setIndex + 1, workoutSlot.sets)} of {workoutSlot.sets}
              </p>
              <div style={{ maxWidth: 360, margin: '0 auto 16px' }}>
                <ExerciseMedia exercise={workoutEx} character={character} playOnHover={false} sizes="360px" />
              </div>
              <h3 style={{ textAlign: 'center', margin: '0 0 8px' }}>{workoutEx.name.en}</h3>
              <p className="muted" style={{ textAlign: 'center' }}>
                {workoutSlot.sets} × {workoutSlot.reps} · rest {plan.prescription.rest}
              </p>
              {workout.phase === 'rest' ? (
                <>
                  <div className="workout-timer" aria-live="polite">{formatClock(workout.restLeft)}</div>
                  <p className="muted" style={{ textAlign: 'center' }}>Rest before the next set.</p>
                  <div className="plan-actions" style={{ justifyContent: 'center' }}>
                    <button type="button" className="btn btn-primary" onClick={skipRest}>Skip rest</button>
                  </div>
                </>
              ) : (
                <div className="plan-actions" style={{ justifyContent: 'center', marginTop: 16 }}>
                  <button type="button" className="btn btn-primary" onClick={completeSet}>
                    Complete set {workout.setIndex + 1}
                  </button>
                </div>
              )}
              <ol style={{ marginTop: 24, paddingLeft: 20 }}>
                {workoutDay.exercises.map((slot, i) => {
                  const row = find(slot.exerciseId)
                  const done = workout.checked[i]?.every(Boolean)
                  return (
                    <li key={slot.slot} className={i === workout.exerciseIndex ? undefined : 'muted'}>
                      {row?.name.en ?? slot.exerciseId}
                      {done ? ' · done' : ` · ${(workout.checked[i] ?? []).filter(Boolean).length}/${slot.sets}`}
                    </li>
                  )
                })}
              </ol>
            </>
          ) : (
            <p className="plan-error" role="alert">This day has no exercises left to start.</p>
          )}
        </div>
      ) : null}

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

function SaveForm({
  name,
  onName,
  onSave,
  onCancel,
}: {
  name: string
  onName: (value: string) => void
  onSave: () => void
  onCancel: () => void
}) {
  return (
    <div className="panel no-print" style={{ marginTop: 12 }}>
      <label>
        Plan name
        <input className="select" value={name} onChange={(e) => onName(e.target.value)} aria-label="Plan name" />
      </label>
      <div className="plan-actions" style={{ marginTop: 8 }}>
        <button type="button" className="btn btn-primary" onClick={onSave}>Save plan</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  )
}

function SavedList({
  saved,
  onOpen,
  onDelete,
}: {
  saved: SavedPlan[]
  onOpen: (row: SavedPlan) => void
  onDelete: (id: string) => void
}) {
  if (saved.length === 0) return null
  return (
    <div className="saved-plans no-print" style={{ marginTop: 16 }}>
      <h3 style={{ fontSize: 13, margin: '0 0 8px' }}>Saved on this device</h3>
      {saved.map((row) => (
        <div key={row.id} className="saved-plan-row">
          <button type="button" className="btn" style={{ flex: 1, justifyContent: 'space-between' }} onClick={() => onOpen(row)}>
            <span>{row.name}</span>
            <span className="muted">{new Date(row.savedAt).toLocaleDateString()}</span>
          </button>
          <button type="button" className="btn" aria-label={`Delete ${row.name}`} onClick={() => onDelete(row.id)}>
            <Trash2 size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}

function SwapOrAdd({
  title,
  empty,
  options,
  data,
  onPick,
  onCancel,
}: {
  title: string
  empty: string
  options: Exercise[]
  data: AppData
  onPick: (opt: Exercise) => void
  onCancel: () => void
}) {
  return (
    <div className="panel no-print" style={{ margin: 8 }}>
      <h3 style={{ marginTop: 0 }}>{title}</h3>
      {options.length === 0 ? <p className="muted">{empty}</p> : null}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            className="btn"
            style={{ justifyContent: 'space-between' }}
            onClick={() => onPick(opt)}
          >
            <span>
              {opt.name.en} · {opt.pattern} · {labelOf(data, 'equipment', opt.equipment)}
            </span>
            <span className="muted">Use this</span>
          </button>
        ))}
      </div>
      <button type="button" className="btn btn-ghost" style={{ marginTop: 8 }} onClick={onCancel}>
        Cancel
      </button>
    </div>
  )
}
