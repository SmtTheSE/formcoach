import { useEffect, useState } from 'react'
import { listMuscles, labelOf, muscleName } from '../lib/format'
import { equipmentSrc, muscleSrc } from '../lib/assets'
import type { AppData, Character, Exercise, Locale } from '../lib/types'
import { LoopingClip } from './Media'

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
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  const similar = (data.similar[exercise.id] ?? [])
    .map((s) => data.exercises.find((e) => e.id === s.id))
    .filter((e): e is Exercise => Boolean(e))
  const equip = exercise.equipment !== 'bodyweight' ? data.equipment[exercise.equipment] : null

  return (
    <>
      <button type="button" className="drawer-backdrop" aria-label="Close details" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title">
        <div className="drawer-body">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 10 }}>
            <p className="page-kicker" style={{ margin: 0 }}>
              {exercise.id}
            </p>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Close
            </button>
          </div>
          <div className="drawer-media">
            <LoopingClip exercise={exercise} character={character} />
          </div>
          <h2 id="drawer-title" style={{ margin: '0 0 6px', fontSize: 22, letterSpacing: '-0.03em' }}>
            {exercise.name[locale] || exercise.name.en}
          </h2>
          <p className="muted" style={{ marginTop: 0 }}>
            {exercise.description[locale] || exercise.description.en}
          </p>

          <div className="seg no-print" style={{ marginBottom: 14 }} role="tablist" aria-label="Language">
            {(['en', 'de', 'es', 'fr'] as const).map((loc) => (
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

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
            <span className="pill pill-accent">{labelOf(data, 'category', exercise.category)}</span>
            <span className="pill">{labelOf(data, 'body_part', exercise.bodyPart)}</span>
            <span className="pill">{labelOf(data, 'difficulty', exercise.difficulty)}</span>
            <span className="pill">{labelOf(data, 'equipment', exercise.equipment)}</span>
            <span className="pill">{labelOf(data, 'mechanic', exercise.mechanic)}</span>
            <span className="pill">{labelOf(data, 'force_type', exercise.forceType)}</span>
            <span className="pill mono">MET {exercise.met}</span>
            {exercise.isUnilateral && <span className="pill">Unilateral</span>}
          </div>

          <section style={{ marginBottom: 16 }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Muscles worked</h3>
            <p style={{ margin: '0 0 8px' }}>
              <strong>Primary:</strong> {listMuscles(data, exercise.primaryMuscles)}
            </p>
            {exercise.secondaryMuscles.length > 0 && (
              <p className="muted" style={{ margin: 0 }}>
                <strong style={{ color: 'var(--text)' }}>Secondary:</strong>{' '}
                {listMuscles(data, exercise.secondaryMuscles)}
              </p>
            )}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
              {exercise.primaryMuscles.map((id) => {
                const img = data.muscles[id]?.image
                return (
                  <figure key={id} style={{ margin: 0, width: 72, textAlign: 'center' }}>
                    {img && (
                      <img
                        src={muscleSrc(img)}
                        alt={muscleName(data, id)}
                        width={72}
                        height={72}
                        style={{ width: 72, height: 72, objectFit: 'contain' }}
                      />
                    )}
                    <figcaption className="muted" style={{ fontSize: 10 }}>
                      {muscleName(data, id)}
                    </figcaption>
                  </figure>
                )
              })}
              {equip?.image && (
                <figure style={{ margin: 0, width: 72, textAlign: 'center' }}>
                  <img
                    src={equipmentSrc(equip.image)}
                    alt={equip.name_en}
                    width={72}
                    height={72}
                    style={{ width: 72, height: 72, objectFit: 'contain' }}
                  />
                  <figcaption className="muted" style={{ fontSize: 10 }}>
                    {equip.name_en}
                  </figcaption>
                </figure>
              )}
            </div>
          </section>

          <section style={{ marginBottom: 16 }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Instructions</h3>
            <ol style={{ margin: 0, paddingLeft: 18 }}>
              {(exercise.instructions[locale].length
                ? exercise.instructions[locale]
                : exercise.instructions.en
              ).map((step) => (
                <li key={step} style={{ marginBottom: 6 }}>
                  {step}
                </li>
              ))}
            </ol>
          </section>

          {(exercise.tips[locale].length || exercise.tips.en.length) > 0 && (
            <section style={{ marginBottom: 16 }}>
              <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Tips</h3>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {(exercise.tips[locale].length ? exercise.tips[locale] : exercise.tips.en).map((tip) => (
                  <li key={tip} style={{ marginBottom: 6 }}>
                    {tip}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {exercise.relations.length > 0 && (
            <section style={{ marginBottom: 16 }}>
              <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Official relations</h3>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {exercise.relations.map((rel) => {
                  const inside = data.exercises.find((e) => e.id === rel.to)
                  return (
                    <li key={`${rel.type}-${rel.to}`}>
                      <span className="mono">{rel.type}</span> →{' '}
                      {inside ? (
                        <button type="button" className="btn-ghost" style={{ padding: 0, border: 0, color: 'var(--accent)', cursor: 'pointer' }} onClick={() => onOpen(inside.id)}>
                          {inside.name.en}
                        </button>
                      ) : (
                        <>
                          <span className="mono">{rel.to}</span>{' '}
                          <span className="muted">(outside this 30-exercise preview)</span>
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
              <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Similar in this preview</h3>
              <p className="muted" style={{ marginTop: 0, fontSize: 12 }}>
                Precomputed TF-IDF neighbours from the English text fields. Scores are a convenience ranking on 30 documents, not a deep model.
              </p>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
                {similar.map((item, i) => {
                  const hit = data.similar[exercise.id]?.[i]
                  return (
                    <li key={item.id} style={{ marginBottom: 6 }}>
                      <button
                        type="button"
                        className="btn"
                        style={{ width: '100%', justifyContent: 'space-between' }}
                        onClick={() => onOpen(item.id)}
                      >
                        <span>{item.name.en}</span>
                        <span className="mono muted">{hit ? hit.score.toFixed(3) : ''}</span>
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
