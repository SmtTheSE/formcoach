import {
  ArrowLeftRight,
  Bookmark,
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
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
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

const LEVEL_SHORT: Record<ExperienceLevel, string> = {
  any: 'Any',
  beginner: 'Beg',
  intermediate: 'Int',
  advanced: 'Adv',
}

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

function useLockBody(lock: boolean, className: string) {
  useEffect(() => {
    if (!lock) return
    document.body.classList.add(className)
    return () => document.body.classList.remove(className)
  }, [lock, className])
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
  const [menuOpen, setMenuOpen] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [workout, setWorkout] = useState<WorkoutSession | null>(null)
  const restActive = workout?.phase === 'rest'

  useEffect(() => {
    if (!status) return
    const t = window.setTimeout(() => setStatus(null), 2400)
    return () => window.clearTimeout(t)
  }, [status])

  useEffect(() => {
    if (!restActive) return
    const t = window.setInterval(() => {
      setWorkout((cur) => {
        if (!cur || cur.phase !== 'rest') return cur
        if (cur.restLeft <= 1) return { ...cur, phase: 'work', restLeft: 0 }
        return { ...cur, restLeft: cur.restLeft - 1 }
      })
    }, 1000)
    return () => window.clearInterval(t)
  }, [restActive])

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
    return `${window.location.origin}${window.location.pathname}#/planner?${serializePlannerInput({ ...input, seed: plan.seed })}`
  }

  async function sharePlan() {
    if (!plan) return
    const url = shareUrl()!
    const text = planToText(plan, find)
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: defaultPlanName(plan), text, url })
        setStatus('Share sheet opened.')
        setMenuOpen(false)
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
    setMenuOpen(false)
    setStatus(`Opened “${row.name}”.`)
  }

  function startWorkout(day: number) {
    if (!plan) return
    setMenuOpen(false)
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

  const options = (
    plan
      ? {
          onSave: () => {
            setMenuOpen(true)
            setSaving(true)
            setSaveName(saveName || defaultPlanName(plan))
          },
          onCopy: () => copyText(planToText(plan, find), 'text'),
          onIcs: downloadIcs,
          onShare: sharePlan,
          onPrint: () => window.print(),
        }
      : null
  )

  return (
    <div className="content">
      <div className="page-head">
        <h1 className="page-title">Planner</h1>
        <p className="page-sub">
          Builds a real week from the {data.insights.fullCount ?? data.meta.previewCount} planner-ready exercises in the
          catalog.
        </p>
      </div>

      {!desktop ? (
        <div className="ios-plan">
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
          <div className="ios-level-seg" role="group" aria-label="Level">
            {LEVELS.map((level) => (
              <button
                key={level}
                type="button"
                className={input.level === level ? 'active' : undefined}
                aria-label={LEVEL_LABEL[level]}
                aria-pressed={input.level === level}
                onClick={() => setInput({ level })}
              >
                {LEVEL_SHORT[level]}
              </button>
            ))}
          </div>
          <div className="ios-group">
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
          <div className="plan-primary-row">
            <button type="button" className="btn btn-primary plan-build" onClick={() => generate(plan ? 'regenerate' : 'build')}>
              {plan ? (stale ? 'Rebuild plan' : 'Regenerate') : 'Build plan'}
            </button>
            {plan ? (
              <button type="button" className="icon-btn plan-more" aria-label="Share and save" onClick={() => { setMenuOpen(true); setSaving(false) }}>
                <Share2 size={20} />
              </button>
            ) : null}
          </div>
          {status ? <p className="plan-status" role="status">{status}</p> : null}
          {emptyPool ? (
            <div className="plan-error" role="alert">No planner-ready exercises are loaded, so a week cannot be built.</div>
          ) : null}
          {!plan && !emptyPool ? (
            <div className="plan-empty" data-testid="planner-empty">
              <p>Pick a goal, equipment, and level, then build a week from catalog exercises that already have equipment and muscle data.</p>
            </div>
          ) : null}
          {plan ? (
            <>
              {stale ? <p className="note">Options changed. Rebuild to apply them to a new week.</p> : null}
              {plan.notes.map((note) => (
                <p key={note} className="note">{note}</p>
              ))}
              <p className="plan-rx muted">{plan.prescription.sets} × {plan.prescription.reps} · rest {plan.prescription.rest}</p>
              {plan.week.map((day) => (
                <section key={day.day} className="ios-plan-day">
                  <header className="ios-plan-day-head">
                    <div>
                      <strong>Day {day.day}</strong>
                      <span className="muted"> · {FOCUS_LABEL[day.focus]}</span>
                    </div>
                    <div className="plan-day-icons">
                      <button type="button" className="icon-btn" aria-label={`Add exercise to day ${day.day}`} onClick={() => setAddFor(day.day)}>
                        <Plus size={20} />
                      </button>
                      <button type="button" className="icon-btn icon-btn-accent" aria-label={`Start workout, day ${day.day}`} onClick={() => startWorkout(day.day)}>
                        <Play size={18} />
                      </button>
                    </div>
                  </header>
                  {day.exercises.map((slot) => {
                    const ex = find(slot.exerciseId)
                    if (!ex) return <p key={`${day.day}-${slot.slot}`} className="plan-error">Missing exercise {slot.exerciseId}.</p>
                    return (
                      <div key={`${day.day}-${slot.slot}`} className="ios-plan-item">
                        <button type="button" className="ios-plan-item-main" onClick={() => setOpenId(ex.id)}>
                          <ExerciseMedia exercise={ex} character={character} forceStill playOnHover={false} className="table-thumb" sizes="56px" />
                          <span className="ios-plan-item-text">
                            <span className="ios-plan-item-name">{ex.name.en}</span>
                            <span className="muted">{slot.sets} × {slot.reps}</span>
                          </span>
                        </button>
                        <button type="button" className="icon-btn" aria-label={`Swap ${ex.name.en}`} onClick={() => setSwapFor({ day: day.day, slot: slot.slot, id: ex.id })}>
                          <ArrowLeftRight size={18} />
                        </button>
                        <button type="button" className="icon-btn" aria-label={`Remove ${ex.name.en}`} onClick={() => patch(applyRemove(plan, day.day, slot.slot))}>
                          <Trash2 size={18} />
                        </button>
                      </div>
                    )
                  })}
                </section>
              ))}
            </>
          ) : null}
        </div>
      ) : (
        <div className="planner-layout">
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
            <div className="plan-primary-row">
              <button type="submit" className="btn btn-primary plan-build">
                {plan ? (stale ? 'Rebuild plan' : 'Regenerate') : 'Build plan'}
              </button>
              {plan ? (
                <button type="button" className="icon-btn plan-more" aria-label="Share and save" onClick={() => { setMenuOpen(true); setSaving(false) }}>
                  <Share2 size={16} />
                </button>
              ) : null}
            </div>
            {status ? <p className="plan-status" role="status">{status}</p> : null}
            {plan ? (
              <p className="plan-rx muted">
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
                        <div className="plan-day-icons">
                          <button type="button" className="icon-btn no-print" aria-label={`Add exercise to day ${day.day}`} onClick={() => setAddFor(day.day)}>
                            <Plus size={16} />
                          </button>
                          <button type="button" className="icon-btn icon-btn-accent no-print" aria-label={`Start workout, day ${day.day}`} onClick={() => startWorkout(day.day)}>
                            <Play size={14} />
                          </button>
                        </div>
                      </header>
                      {day.exercises.map((slot) => {
                        const ex = find(slot.exerciseId)
                        if (!ex) {
                          return <div key={`${day.day}-${slot.slot}`} className="plan-error">Missing exercise {slot.exerciseId}.</div>
                        }
                        return (
                          <div key={`${day.day}-${slot.slot}`} className="plan-slot">
                            <ExerciseMedia exercise={ex} character={character} forceStill playOnHover={false} className="table-thumb" sizes="44px" />
                            <button type="button" className="plan-slot-main" onClick={() => setOpenId(ex.id)}>
                              <span className="plan-slot-name">{ex.name.en}</span>
                              <span className="muted plan-slot-meta">
                                {slot.sets} × {slot.reps}
                                {ex.primaryMuscles ? ` · ${listMuscles(data, ex.primaryMuscles)}` : ''}
                              </span>
                            </button>
                            <button type="button" className="icon-btn no-print" aria-label={`Swap ${ex.name.en}`} onClick={() => setSwapFor({ day: day.day, slot: slot.slot, id: ex.id })}>
                              <ArrowLeftRight size={14} />
                            </button>
                            <button type="button" className="icon-btn no-print" aria-label={`Remove ${ex.name.en}`} onClick={() => patch(applyRemove(plan, day.day, slot.slot))}>
                              <Trash2 size={14} />
                            </button>
                          </div>
                        )
                      })}
                    </section>
                  ))}
                </div>
              </>
            ) : (
              <div className="plan-empty" data-testid="planner-empty-desktop">
                <p>Set the session options and press Build plan. The week comes from planner-ready catalog rows, not placeholders.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {menuOpen && plan && options ? (
        <ActionSheet title="Share and save" onClose={() => { setMenuOpen(false); setSaving(false) }} desktop={desktop}>
          {saving ? (
            <SaveForm name={saveName} onName={setSaveName} onSave={confirmSave} onCancel={() => setSaving(false)} />
          ) : (
            <div className="sheet-actions">
              <button type="button" className="sheet-row" onClick={options.onSave}><Bookmark size={20} /> Save</button>
              <button type="button" className="sheet-row" onClick={options.onCopy}><Copy size={20} /> {copied === 'text' ? 'Copied text' : 'Copy text'}</button>
              <button type="button" className="sheet-row" onClick={options.onIcs}><CalendarPlus size={20} /> Download .ics</button>
              <button type="button" className="sheet-row" onClick={options.onShare}><Share2 size={20} /> {copied === 'link' ? 'Copied' : 'Share'}</button>
              <button type="button" className="sheet-row" onClick={options.onPrint}><Printer size={20} /> Print</button>
            </div>
          )}
          <SavedList saved={saved} onOpen={openSaved} onDelete={(id) => setSaved(deleteSavedPlan(saved, id))} />
        </ActionSheet>
      ) : null}

      {swapFor && plan ? (
        <ActionSheet
          title={`Swap ${find(swapFor.id)?.name.en ?? 'exercise'}`}
          onClose={() => setSwapFor(null)}
          desktop={desktop}
        >
          <SwapOrAdd
            empty="No alternatives in this equipment pool that share the muscle or pattern."
            options={swapList}
            data={data}
            onPick={(opt) => patch(applySwap(plan, swapFor.day, swapFor.slot, opt.id, opt.pattern ?? 'core'))}
          />
        </ActionSheet>
      ) : null}

      {addFor != null && plan ? (
        <ActionSheet title={`Add to day ${addFor}`} onClose={() => setAddFor(null)} desktop={desktop}>
          <SwapOrAdd
            empty="No more catalog alternatives in this equipment pool."
            options={addList}
            data={data}
            onPick={(opt) => patch(applyAdd(plan, pool, addFor, opt.id))}
          />
        </ActionSheet>
      ) : null}

      {workout && plan && workoutDay ? (
        <WorkoutScreen
          plan={plan}
          workout={workout}
          day={workoutDay}
          exercise={workoutEx}
          slot={workoutSlot}
          character={character}
          find={find}
          onComplete={completeSet}
          onSkipRest={skipRest}
          onClose={() => setWorkout(null)}
        />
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

function ActionSheet({
  title,
  onClose,
  desktop,
  children,
}: {
  title: string
  onClose: () => void
  desktop: boolean
  children: React.ReactNode
}) {
  useLockBody(true, 'sheet-open')
  if (typeof document === 'undefined') return null
  return createPortal(
    <div className={`action-sheet-root${desktop ? ' is-desktop' : ''}`}>
      <button type="button" className="action-sheet-backdrop" aria-label="Close" onClick={onClose} />
      <div className="action-sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="action-sheet-grab" aria-hidden />
        <header className="action-sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </header>
        {children}
      </div>
    </div>,
    document.body,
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
    <div className="save-form">
      <label>
        Plan name
        <input className="select" value={name} onChange={(e) => onName(e.target.value)} aria-label="Plan name" />
      </label>
      <div className="plan-primary-row" style={{ marginTop: 8 }}>
        <button type="button" className="btn btn-primary plan-build" onClick={onSave}>Save plan</button>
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
    <div className="saved-plans">
      <h3 className="sheet-sub">Saved on this device</h3>
      {saved.map((row) => (
        <div key={row.id} className="saved-plan-row">
          <button type="button" className="sheet-row saved-open" onClick={() => onOpen(row)}>
            <span>{row.name}</span>
            <span className="muted">{new Date(row.savedAt).toLocaleDateString()}</span>
          </button>
          <button type="button" className="icon-btn" aria-label={`Delete ${row.name}`} onClick={() => onDelete(row.id)}>
            <Trash2 size={16} />
          </button>
        </div>
      ))}
    </div>
  )
}

function SwapOrAdd({
  empty,
  options,
  data,
  onPick,
}: {
  empty: string
  options: Exercise[]
  data: AppData
  onPick: (opt: Exercise) => void
}) {
  return (
    <div className="sheet-actions">
      {options.length === 0 ? <p className="muted" style={{ padding: '8px 4px' }}>{empty}</p> : null}
      {options.map((opt) => (
        <button key={opt.id} type="button" className="sheet-row" onClick={() => onPick(opt)}>
          <span className="sheet-row-copy">
            <strong>{opt.name.en}</strong>
            <span className="muted">{opt.pattern} · {labelOf(data, 'equipment', opt.equipment)}</span>
          </span>
          <span className="muted">Use this</span>
        </button>
      ))}
    </div>
  )
}

function WorkoutScreen({
  plan,
  workout,
  day,
  exercise,
  slot,
  character,
  find,
  onComplete,
  onSkipRest,
  onClose,
}: {
  plan: WorkoutPlan
  workout: WorkoutSession
  day: WorkoutPlan['week'][number]
  exercise?: Exercise
  slot?: WorkoutPlan['week'][number]['exercises'][number]
  character: 'male' | 'female'
  find: (id: string) => Exercise | undefined
  onComplete: () => void
  onSkipRest: () => void
  onClose: () => void
}) {
  useLockBody(true, 'workout-open')
  if (typeof document === 'undefined') return null
  return createPortal(
    <div className={`workout-overlay${workout.phase === 'rest' ? ' is-rest' : ''}${workout.phase === 'done' ? ' is-done' : ''}`} role="dialog" aria-modal="true" aria-labelledby="workout-title">
      <div className="workout-frame">
      <header className="workout-head">
        <h2 id="workout-title">Day {workout.day} · {FOCUS_LABEL[day.focus]}</h2>
        <button type="button" className="btn" onClick={onClose}>End workout</button>
      </header>
      {workout.phase === 'done' ? (
        <div className="workout-done">
          <p>Session complete. Every set on this day is checked off.</p>
          <button type="button" className="btn btn-primary plan-build" onClick={onClose}>Close</button>
        </div>
      ) : exercise && slot ? (
        <>
          <p className="workout-progress">
            Exercise {workout.exerciseIndex + 1} of {day.exercises.length} · set {Math.min(workout.setIndex + 1, slot.sets)} of {slot.sets}
          </p>
          <div className="workout-media">
            <ExerciseMedia exercise={exercise} character={character} playOnHover={false} sizes="420px" />
          </div>
          <div className="workout-copy">
            <h3>{exercise.name.en}</h3>
            <p className="muted">{slot.sets} × {slot.reps} · rest {plan.prescription.rest}</p>
          </div>
          {workout.phase === 'rest' ? (
            <div className="workout-footer">
              <div className="workout-timer" aria-live="polite">{formatClock(workout.restLeft)}</div>
              <p className="muted workout-rest-label">Rest before the next set</p>
              <button type="button" className="btn plan-build" onClick={onSkipRest}>Skip rest</button>
            </div>
          ) : (
            <div className="workout-footer">
              <button type="button" className="btn btn-primary plan-build" onClick={onComplete}>
                Complete set {workout.setIndex + 1}
              </button>
            </div>
          )}
          <ol className="workout-log">
            {day.exercises.map((item, i) => {
              const row = find(item.exerciseId)
              const done = workout.checked[i]?.every(Boolean)
              const current = i === workout.exerciseIndex
              return (
                <li key={item.slot} className={current ? 'is-current' : done ? 'is-done' : undefined}>
                  {row?.name.en ?? item.exerciseId}
                  <span>{done ? 'Done' : `${(workout.checked[i] ?? []).filter(Boolean).length}/${item.sets}`}</span>
                </li>
              )
            })}
          </ol>
        </>
      ) : (
        <p className="plan-error" role="alert">This day has no exercises left to start.</p>
      )}
      </div>
    </div>,
    document.body,
  )
}
