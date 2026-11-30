import { createElement, useEffect, useRef, useState } from 'react'
import { Flame, Gauge, X } from 'lucide-react'
import { listMuscles, labelOf } from '../lib/format'
import { hasDemoVideo, hasStudioRender, isFull } from '../lib/assets'
import { bodyIcon, equipmentIcon } from '../lib/icons'
import type { AppData, Character, Exercise, Locale } from '../lib/types'
import { LoopingClip, MediaCredit, ReferenceMedia } from './Media'
import { MuscleMap } from './MuscleMap'

type Props = {
  data: AppData
  exercise: Exercise
  character: Character
  onClose: () => void
  onOpen: (id: string) => void
}

export function ExerciseDrawer({ data, exercise, character, onClose, onOpen }: Props) {
  const [locale, setLocale] = useState<Locale>('en')
  useEffect(() => {
    const prev = document.title
    document.title = `${exercise.name.en}: how to do it · SokKyaMal`
    return () => {
      document.title = prev
    }
  }, [exercise.name.en])

  useEffect(() => {
    document.body.classList.add('drawer-open')
    return () => document.body.classList.remove('drawer-open')
  }, [])

  // Dialog focus: move into the sheet on open, keep Tab inside it, and return focus on close.
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll: true })
    return () => opener?.focus?.({ preventScroll: true })
  }, [])
  useEffect(() => {
    panel.current?.querySelector('.drawer-body')?.scrollTo({ top: 0 })
  }, [exercise.id])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && panel.current) {
        const items = [...panel.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input, select, textarea, summary, [tabindex]:not([tabindex="-1"])',
        )].filter((el) => el.getClientRects().length > 0)
        if (!items.length) return
        const first = items[0]!
        const last = items[items.length - 1]!
        const inside = panel.current.contains(document.activeElement)
        if (e.shiftKey && (document.activeElement === first || !inside)) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  const full = isFull(exercise)
  const similar = (data.similar[exercise.id] ?? [])
    .map((s) => data.exercises.find((e) => e.id === s.id))
    .filter((e): e is Exercise => Boolean(e))
  const equip = full && exercise.equipment && exercise.equipment !== 'bodyweight'
    ? data.equipment[exercise.equipment]
    : null
  const EquipIcon = equip ? equipmentIcon(exercise.equipment) : null
  const instructions = exercise.instructions?.[locale]?.length
    ? exercise.instructions[locale]
    : exercise.instructions?.en ?? []
  const tips = exercise.tips?.[locale]?.length ? exercise.tips[locale] : exercise.tips?.en ?? []
  // Offer a language only when this exercise has real text in it (not an English fallback).
  const locales = (['en', 'de', 'es', 'fr'] as const).filter(
    (loc) =>
      loc === 'en' ||
      Boolean(exercise.instructions?.[loc]?.length) ||
      Boolean(exercise.name[loc] && exercise.name[loc] !== exercise.name.en),
  )

  return (
    <>
      <button type="button" className="drawer-backdrop" aria-label="Close details" onClick={onClose} />
      <aside ref={panel} tabIndex={-1} className="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <div className="drawer-body">
          <div className="drawer-close-row desktop-only" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
            <p className="mono muted" style={{ margin: 0 }}>{exercise.id}</p>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Close
            </button>
          </div>
          <button type="button" className="ios-icon-btn ios-only drawer-ios-close" onClick={onClose} aria-label="Close details">
            <X size={22} strokeWidth={1.75} />
          </button>

          <div className="drawer-media">
            <LoopingClip exercise={exercise} character={character} />
          </div>
          <p className="muted" style={{ margin: '-4px 16px 12px', fontSize: 12 }}>
            <MediaCredit exercise={exercise} />
          </p>
          {!hasStudioRender(exercise) && !hasDemoVideo(exercise) && (
            <div style={{ margin: '-4px 16px 12px' }}>
              <ReferenceMedia exercise={exercise} />
            </div>
          )}

          <h2 id="drawer-title" style={{ margin: '0 16px 6px', fontSize: 18, letterSpacing: '-0.02em' }}>
            {exercise.name[locale] || exercise.name.en}
          </h2>
          {full && (
            <p className="muted desktop-only" style={{ marginTop: 0 }}>
              {exercise.description?.[locale] || exercise.description?.en}
            </p>
          )}
          {full && (
            <div className="ios-facts">
              {(() => {
                const Body = bodyIcon(exercise.bodyPart)
                const Equip = equipmentIcon(exercise.equipment)
                return (
                  <>
                    <div className="ios-fact">
                      <Body size={22} strokeWidth={1.75} aria-hidden />
                      <span>{labelOf(data, 'body_part', exercise.bodyPart)}</span>
                    </div>
                    <div className="ios-fact">
                      <Equip size={22} strokeWidth={1.75} aria-hidden />
                      <span>{labelOf(data, 'equipment', exercise.equipment)}</span>
                    </div>
                    {exercise.met != null && (
                      <div className="ios-fact">
                        <Flame size={22} strokeWidth={1.75} aria-hidden />
                        <span>MET {exercise.met}</span>
                      </div>
                    )}
                    <div className="ios-fact">
                      <Gauge size={22} strokeWidth={1.75} aria-hidden />
                      <span>{labelOf(data, 'difficulty', exercise.difficulty)}</span>
                    </div>
                  </>
                )
              })()}
            </div>
          )}

          {locales.length > 1 && (
          <div className="seg no-print" style={{ marginBottom: 12 }} role="tablist" aria-label="Language">
            {locales.map((loc) => (
              <button
                key={loc}
                type="button"
                className={locale === loc ? 'active' : undefined}
                onClick={() => setLocale(loc)}
              >
                {loc.toUpperCase()}
              </button>
            ))}
          </div>
          )}

          <dl className="desktop-only" style={{ margin: '0 0 16px' }}>
            <div className="meta-row">
              <dt>Category</dt>
              <dd>{labelOf(data, 'category', exercise.category)}</dd>
            </div>
            {full && (
              <>
                <div className="meta-row">
                  <dt>Body part</dt>
                  <dd>{labelOf(data, 'body_part', exercise.bodyPart)}</dd>
                </div>
                <div className="meta-row">
                  <dt>Equipment</dt>
                  <dd>{labelOf(data, 'equipment', exercise.equipment)}</dd>
                </div>
                <div className="meta-row">
                  <dt>Level</dt>
                  <dd>{labelOf(data, 'difficulty', exercise.difficulty)}</dd>
                </div>
                <div className="meta-row">
                  <dt>Mechanic</dt>
                  <dd>{labelOf(data, 'mechanic', exercise.mechanic)}</dd>
                </div>
                <div className="meta-row">
                  <dt>Force</dt>
                  <dd>{labelOf(data, 'force_type', exercise.forceType)}</dd>
                </div>
                {exercise.met != null && (
                  <div className="meta-row">
                    <dt>MET</dt>
                    <dd className="mono">{exercise.met}</dd>
                  </div>
                )}
                {exercise.isUnilateral && (
                  <div className="meta-row">
                    <dt>Laterality</dt>
                    <dd>Unilateral</dd>
                  </div>
                )}
              </>
            )}
            <div className="meta-row">
              <dt>Coverage</dt>
              <dd>{full ? 'Fully detailed (muscles, equipment, instructions)' : 'Name and text only'}</dd>
            </div>
          </dl>

          {full && (
            <section style={{ marginBottom: 16 }}>
              <h3 className="desktop-only" style={{ margin: '0 0 8px', fontSize: 13 }}>Muscles worked</h3>
              <p className="desktop-only" style={{ margin: '0 0 8px' }}>
                <strong>Primary:</strong> {listMuscles(data, exercise.primaryMuscles ?? [])}
              </p>
              {(exercise.secondaryMuscles?.length ?? 0) > 0 && (
                <p className="muted desktop-only" style={{ margin: 0 }}>
                  <strong style={{ color: 'var(--text)' }}>Secondary:</strong>{' '}
                  {listMuscles(data, exercise.secondaryMuscles ?? [])}
                </p>
              )}
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', marginTop: 10 }}>
                <MuscleMap
                  primary={exercise.primaryMuscles ?? []}
                  secondary={exercise.secondaryMuscles ?? []}
                  label={`Muscles worked: ${listMuscles(data, exercise.primaryMuscles ?? [])}`}
                />
                {equip && EquipIcon && (
                  <figure style={{ margin: 0, width: 72, textAlign: 'center' }}>
                    {createElement(EquipIcon, { size: 36, strokeWidth: 1.5, 'aria-hidden': true })}
                    <figcaption className="muted" style={{ fontSize: 10 }}>
                      {equip.name_en}
                    </figcaption>
                  </figure>
                )}
              </div>
            </section>
          )}

          {instructions.length > 0 && (
            <details className="ios-disclosure ios-only">
              <summary>Steps</summary>
              <div className="body">
                <ol style={{ margin: 0, paddingLeft: 18 }}>
                  {instructions.map((step) => (
                    <li key={step} style={{ marginBottom: 6 }}>{step}</li>
                  ))}
                </ol>
              </div>
            </details>
          )}
          {instructions.length > 0 && (
            <section className="desktop-only" style={{ marginBottom: 16 }}>
              <h3 style={{ margin: '0 0 8px', fontSize: 13 }}>Instructions</h3>
              <ol style={{ margin: 0, paddingLeft: 18 }}>
                {instructions.map((step) => (
                  <li key={step} style={{ marginBottom: 6 }}>{step}</li>
                ))}
              </ol>
            </section>
          )}

          {tips.length > 0 && (
            <details className="ios-disclosure ios-only">
              <summary>Tips</summary>
              <div className="body">
                <ul style={{ margin: 0, paddingLeft: 18 }}>
                  {tips.map((tip) => (
                    <li key={tip} style={{ marginBottom: 6 }}>{tip}</li>
                  ))}
                </ul>
              </div>
            </details>
          )}
          {tips.length > 0 && (
            <section className="desktop-only" style={{ marginBottom: 16 }}>
              <h3 style={{ margin: '0 0 8px', fontSize: 13 }}>Tips</h3>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {tips.map((tip) => (
                  <li key={tip} style={{ marginBottom: 6 }}>{tip}</li>
                ))}
              </ul>
            </section>
          )}

          {(exercise.relations?.length ?? 0) > 0 && (
            <section className="desktop-only" style={{ marginBottom: 16 }}>
              <h3 style={{ margin: '0 0 8px', fontSize: 13 }}>Official relations</h3>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {exercise.relations!.map((rel) => {
                  const inside = data.exercises.find((e) => e.id === rel.to)
                  return (
                    <li key={`${rel.type}-${rel.to}`}>
                      <span className="mono">{rel.type}</span> →{' '}
                      {inside ? (
                        <button type="button" className="btn-ghost" style={{ padding: 0, border: 0, color: 'var(--accent)', cursor: 'pointer', height: 'auto' }} onClick={() => onOpen(inside.id)}>
                          {inside.name.en}
                        </button>
                      ) : (
                        <>
                          <span>{typeof data.relationTargets?.[rel.to] === 'string' ? String(data.relationTargets[rel.to]) : (data.relationTargets?.[rel.to] as { name_en?: string } | undefined)?.name_en ?? rel.to}</span>
                          {!inside && <span className="muted"> (not in this catalog)</span>}
                        </>
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {similar.length > 0 && (
            <section>
              <h3 style={{ margin: '0 0 8px', fontSize: 13 }}>Similar</h3>
              <p className="muted desktop-only" style={{ marginTop: 0, fontSize: 12 }}>
                TF-IDF neighbours from the 30 fully described English text fields.
              </p>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                {similar.map((item, i) => {
                  const hit = data.similar[exercise.id]?.[i]
                  return (
                    <li key={item.id} style={{ marginBottom: 6 }}>
                      <button
                        type="button"
                        className="btn"
                        style={{ width: '100%', justifyContent: 'space-between', gap: 8, minWidth: 0 }}
                        onClick={() => onOpen(item.id)}
                      >
                        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.name.en}
                        </span>
                        <span className="mono muted" style={{ flex: '0 0 auto' }} title="How closely it matches muscles, movement and equipment">{hit ? `${Math.round(hit.score * 100)}% match` : ''}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </div>
      </aside>
    </>
  )
}
