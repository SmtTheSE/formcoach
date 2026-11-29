import { LayoutGrid, Table2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ExerciseDrawer } from '../components/Drawer'
import { ExerciseMedia } from '../components/Media'
import { useAppContext } from '../lib/context'
import { searchExercises } from '../lib/data'
import { labelOf } from '../lib/format'
import type { AppData, LibraryView } from '../lib/types'

export function LibraryPage({ data }: { data: AppData }) {
  const { character } = useAppContext()
  const [params, setParams] = useSearchParams()
  const [view, setView] = useState<LibraryView>('table')
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('')
  const [equipment, setEquipment] = useState('')
  const [category, setCategory] = useState('')
  const [difficulty, setDifficulty] = useState('')

  const rows = useMemo(
    () => searchExercises(data, query, { muscle, equipment, category, difficulty }),
    [data, query, muscle, equipment, category, difficulty],
  )
  const openId = params.get('e')
  const open = data.exercises.find((e) => e.id === openId)

  function openExercise(id: string) {
    const next = new URLSearchParams(params)
    next.set('e', id)
    setParams(next, { replace: false })
  }
  function close() {
    const next = new URLSearchParams(params)
    next.delete('e')
    setParams(next, { replace: true })
  }

  const muscles = Object.entries(data.muscles)
    .map(([id, m]) => ({ id, name: m.name_en }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const equipmentOptions = [
    { id: 'bodyweight', name: 'Bodyweight' },
    ...Object.entries(data.equipment)
      .map(([id, e]) => ({ id, name: e.name_en }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  ]

  return (
    <div className="content">
      <p className="page-kicker">Library</p>
      <h1 className="page-title">Exercise library</h1>
      <p className="page-lead">
        All {data.meta.previewCount} exercises in this RepDB preview, with official stills and compressed WebP
        animations. Hover a card (or open the drawer) to play the clip — stills only if you prefer reduced motion.
      </p>

      <div className="toolbar no-print">
        <input
          className="input search"
          type="search"
          placeholder="Search name, muscle, tag…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search exercises"
        />
        <select className="select" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {Object.keys(data.insights.byCategory).map((id) => (
            <option key={id} value={id}>
              {labelOf(data, 'category', id)}
            </option>
          ))}
        </select>
        <select className="select" value={difficulty} onChange={(e) => setDifficulty(e.target.value)} aria-label="Level">
          <option value="">All levels</option>
          {['beginner', 'intermediate', 'advanced'].map((id) => (
            <option key={id} value={id}>
              {labelOf(data, 'difficulty', id)}
            </option>
          ))}
        </select>
        <select className="select" value={equipment} onChange={(e) => setEquipment(e.target.value)} aria-label="Equipment">
          <option value="">All equipment</option>
          {equipmentOptions.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.name}
            </option>
          ))}
        </select>
        <select className="select" value={muscle} onChange={(e) => setMuscle(e.target.value)} aria-label="Muscle">
          <option value="">All muscles</option>
          {muscles.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <div className="seg" role="group" aria-label="Library view">
          <button type="button" className={view === 'table' ? 'active' : undefined} onClick={() => setView('table')}>
            <Table2 size={14} /> Table
          </button>
          <button type="button" className={view === 'grid' ? 'active' : undefined} onClick={() => setView('grid')}>
            <LayoutGrid size={14} /> Cards
          </button>
        </div>
      </div>
      <p className="muted" style={{ marginTop: -8, marginBottom: 12 }}>
        Showing <span className="mono">{rows.length}</span> of <span className="mono">{data.exercises.length}</span>
      </p>

      {view === 'table' ? (
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Exercise</th>
                <th>Category</th>
                <th>Body part</th>
                <th>Equipment</th>
                <th>Level</th>
                <th>MET</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr
                  key={e.id}
                  tabIndex={0}
                  onClick={() => openExercise(e.id)}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter' || ev.key === ' ') {
                      ev.preventDefault()
                      openExercise(e.id)
                    }
                  }}
                >
                  <td>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <ExerciseMedia
                        exercise={e}
                        character={character}
                        playOnHover={false}
                        forceStill
                        className="table-thumb"
                      />
                      <div>
                        <div style={{ fontWeight: 600 }}>{e.name.en}</div>
                        <div className="mono muted">{e.id}</div>
                      </div>
                    </div>
                  </td>
                  <td>{labelOf(data, 'category', e.category)}</td>
                  <td>{labelOf(data, 'body_part', e.bodyPart)}</td>
                  <td>{labelOf(data, 'equipment', e.equipment)}</td>
                  <td>{labelOf(data, 'difficulty', e.difficulty)}</td>
                  <td className="mono">{e.met.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid-cards">
          {rows.map((e) => (
            <button key={e.id} type="button" className="card" onClick={() => openExercise(e.id)}>
              <div className="card-media">
                <ExerciseMedia exercise={e} character={character} />
              </div>
              <div className="card-body">
                <h3>{e.name.en}</h3>
                <div className="card-meta">
                  <span>{labelOf(data, 'body_part', e.bodyPart)}</span>
                  <span>·</span>
                  <span>{labelOf(data, 'equipment', e.equipment)}</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {rows.length === 0 && <p className="muted">No exercises match those filters.</p>}

      {open && (
        <ExerciseDrawer
          data={data}
          exercise={open}
          character={character}
          onClose={close}
          onOpen={openExercise}
        />
      )}
    </div>
  )
}
