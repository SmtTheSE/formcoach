import { ArrowDown, ArrowUp, LayoutGrid, Play, Search, SlidersHorizontal, Table2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ExerciseDrawer } from '../components/Drawer'
import { ExerciseMedia } from '../components/Media'
import { useAppContext } from '../lib/context'
import { searchExercises } from '../lib/data'
import { labelOf } from '../lib/format'
import { hasShowcase, isFull } from '../lib/assets'
import { bodyIcon, equipmentIcon } from '../lib/icons'
import { DESKTOP_MIN, useMinWidth } from '../lib/hooks'
import type { AnimationFilter, AppData, Exercise, LibraryView } from '../lib/types'

type Col = 'name' | 'category' | 'bodyPart' | 'equipment' | 'difficulty' | 'met' | 'coverage'

export function LibraryPage({ data }: { data: AppData }) {
  const { character } = useAppContext()
  const [params, setParams] = useSearchParams()
  const wide = useMinWidth(DESKTOP_MIN)
  const [view, setView] = useState<LibraryView>('table')
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [muscle, setMuscle] = useState('')
  const [equipment, setEquipment] = useState('')
  const [category, setCategory] = useState('')
  const [difficulty, setDifficulty] = useState('')
  const [animation, setAnimation] = useState<AnimationFilter>('all')
  const [sort, setSort] = useState<{ col: Col; dir: 'asc' | 'desc' }> ({ col: 'name', dir: 'asc' })

  const filtered = useMemo(
    () => searchExercises(data, query, { muscle, equipment, category, difficulty, animation }),
    [data, query, muscle, equipment, category, difficulty, animation],
  )

  const rows = useMemo(() => {
    const copy = [...filtered]
    const rank = (e: Exercise) => (e.mediaKind === 'video' ? 3 : e.mediaKind === 'image_loop' ? 2 : e.hasShowcase ? 1 : 0)
    if (!wide || sort.col === 'name') {
      copy.sort((a, b) => {
        const cov = rank(b) - rank(a)
        if (cov) return cov
        const dir = sort.dir === 'asc' ? 1 : -1
        return compare(a, b, 'name') * dir
      })
      return copy
    }
    const dir = sort.dir === 'asc' ? 1 : -1
    copy.sort((a, b) => compare(a, b, sort.col) * dir)
    return copy
  }, [filtered, sort, wide])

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
  function toggleSort(col: Col) {
    setSort((s) => (s.col === col ? { col, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { col, dir: 'asc' }))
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
  const categories = Object.keys(data.insights.catalogByCategory).sort()

  return (
    <div className="content">
      <label className="ios-search">
        <Search size={16} strokeWidth={2} aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search"
          aria-label="Search exercises"
        />
        {query && (
          <button type="button" className="ios-icon-btn" style={{ width: 32, height: 32 }} onClick={() => setQuery('')} aria-label="Clear search">
            <X size={16} />
          </button>
        )}
      </label>
      <div className="ios-chips" role="toolbar" aria-label="Quick filters">
        <button
          type="button"
          className={`ios-chip${animation === 'yes' ? ' active' : ''}`}
          aria-label="Has showcase"
          aria-pressed={animation === 'yes'}
          onClick={() => setAnimation((v) => (v === 'yes' ? 'all' : 'yes'))}
        >
          <Play size={20} strokeWidth={1.75} fill={animation === 'yes' ? 'currentColor' : 'none'} />
        </button>
        {([
          ['pectoralis_major', 'Chest', 'chest'],
          ['latissimus_dorsi', 'Lats', 'back'],
          ['quadriceps', 'Quads', 'upper_legs'],
          ['biceps_brachii', 'Biceps', 'upper_arms'],
          ['rectus_abdominis', 'Abs', 'core'],
        ] as const).map(([id, label, part]) => {
          const Icon = bodyIcon(part)
          return (
            <button
              key={id}
              type="button"
              className={`ios-chip${muscle === id ? ' active' : ''}`}
              aria-label={label}
              aria-pressed={muscle === id}
              onClick={() => setMuscle((v) => (v === id ? '' : id))}
            >
              <Icon size={20} strokeWidth={1.75} />
            </button>
          )
        })}
        {(['bodyweight', 'dumbbell'] as const).map((id) => {
          const Icon = equipmentIcon(id)
          return (
            <button
              key={id}
              type="button"
              className={`ios-chip${equipment === id ? ' active' : ''}`}
              aria-label={id === 'bodyweight' ? 'Bodyweight' : 'Dumbbell'}
              aria-pressed={equipment === id}
              onClick={() => setEquipment((v) => (v === id ? '' : id))}
            >
              <Icon size={20} strokeWidth={1.75} />
            </button>
          )
        })}
        <button type="button" className="ios-chip" aria-label="More filters" onClick={() => setFiltersOpen(true)}>
          <SlidersHorizontal size={20} strokeWidth={1.75} />
        </button>
      </div>

      {!wide && rows.length > 0 && (
        <div className="ios-grid">
          {rows.map((e) => {
            const Body = bodyIcon(e.bodyPart)
            const Equip = equipmentIcon(e.equipment)
            return (
              <button key={e.id} type="button" className="ios-card" onClick={() => openExercise(e.id)}>
                <div className="ios-card-media">
                  {hasShowcase(e) ? (
                    <ExerciseMedia exercise={e} character={character} sizes="50vw" />
                  ) : (
                    <span className="media-placeholder" style={{ width: '100%', height: '100%', flex: 'auto', border: 0, borderRadius: 0 }} aria-label="No showcase" />
                  )}
                </div>
                <div className="ios-card-name">{e.name.en}</div>
                {isFull(e) ? (
                  <div className="ios-card-icons">
                    <Body size={14} strokeWidth={1.75} aria-label={labelOf(data, 'body_part', e.bodyPart)} />
                    <Equip size={14} strokeWidth={1.75} aria-label={labelOf(data, 'equipment', e.equipment)} />
                  </div>
                ) : (
                  <div className="ios-card-note">No showcase</div>
                )}
              </button>
            )
          })}
        </div>
      )}

      {filtersOpen && (
        <>
          <button type="button" className="ios-sheet-backdrop" aria-label="Close filters" onClick={() => setFiltersOpen(false)} />
          <div className="ios-sheet" role="dialog" aria-modal="true" aria-label="Filters">
            <div className="ios-sheet-handle" />
            <h2>Filters</h2>
            <p className="ios-section-label">Footage</p>
            <div className="ios-group">
              {([['all', 'All'], ['yes', 'Has showcase'], ['no', 'Name only']] as const).map(([id, label]) => (
                <button key={id} type="button" className="ios-row" onClick={() => setAnimation(id)}>
                  {label}
                  {animation === id && <span className="ios-row-meta">Selected</span>}
                </button>
              ))}
            </div>
            <p className="ios-section-label">Category</p>
            <div className="ios-group">
              <button type="button" className="ios-row" onClick={() => setCategory('')}>
                All{!category && <span className="ios-row-meta">Selected</span>}
              </button>
              {categories.map((id) => (
                <button key={id} type="button" className="ios-row" onClick={() => setCategory(id)}>
                  {labelOf(data, 'category', id)}
                  {category === id && <span className="ios-row-meta">Selected</span>}
                </button>
              ))}
            </div>
            <p className="ios-section-label">Muscle</p>
            <div className="ios-group">
              <button type="button" className="ios-row" onClick={() => setMuscle('')}>
                All{!muscle && <span className="ios-row-meta">Selected</span>}
              </button>
              {muscles.map((m) => (
                <button key={m.id} type="button" className="ios-row" onClick={() => setMuscle(m.id)}>
                  {m.name}
                  {muscle === m.id && <span className="ios-row-meta">Selected</span>}
                </button>
              ))}
            </div>
            <p className="ios-section-label">Equipment</p>
            <div className="ios-group">
              <button type="button" className="ios-row" onClick={() => setEquipment('')}>
                All{!equipment && <span className="ios-row-meta">Selected</span>}
              </button>
              {equipmentOptions.map((opt) => {
                const Icon = equipmentIcon(opt.id)
                return (
                  <button key={opt.id} type="button" className="ios-row" onClick={() => setEquipment(opt.id)}>
                    <Icon size={20} strokeWidth={1.75} />
                    {opt.name}
                    {equipment === opt.id && <span className="ios-row-meta">Selected</span>}
                  </button>
                )
              })}
            </div>
            <button type="button" className="btn btn-primary" style={{ width: '100%', height: 44, marginTop: 8 }} onClick={() => setFiltersOpen(false)}>
              Done
            </button>
          </div>
        </>
      )}

      <div className="page-head desktop-only">
        <h1 className="page-title">Library</h1>
        <p className="page-sub">
          <span className="mono">{rows.length}</span> of <span className="mono">{data.exercises.length}</span>
          {' · '}
          {data.insights.showcaseCount ?? 0} with a showcase · {data.insights.fullCount ?? 0} planner-ready
          {' · '}
          <Link to="/dataset">Source counts</Link>
        </p>
      </div>

      <div className="toolbar no-print desktop-only">
        <input
          className="input search"
          type="search"
          placeholder="Filter by name, slug, or muscle"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Filter exercises"
        />
        <select className="select" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((id) => (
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
        <div className="seg" role="group" aria-label="Has animation">
          {([
            ['all', 'All'],
            ['yes', 'Has showcase'],
            ['no', 'Name only'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={animation === id ? 'active' : undefined}
              onClick={() => setAnimation(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="seg" role="group" aria-label="Library view">
          <button type="button" className={view === 'table' ? 'active' : undefined} onClick={() => setView('table')}>
            <Table2 size={16} /> Table
          </button>
          <button type="button" className={view === 'grid' ? 'active' : undefined} onClick={() => setView('grid')}>
            <LayoutGrid size={16} /> Cards
          </button>
        </div>
      </div>

      {rows.length === 0 && (
        <div className="empty">
          <strong>No exercises match these filters.</strong>
          Try clearing muscle, equipment, or showcase filters. Some catalog rows still have no licensed media.
        </div>
      )}

      {wide && view === 'table' && rows.length > 0 && (
        <div className="table-wrap desktop-only">
          <table className="data">
            <thead>
              <tr>
                {([
                  ['name', 'Exercise'],
                  ['category', 'Category'],
                  ['bodyPart', 'Body part'],
                  ['equipment', 'Equipment'],
                  ['difficulty', 'Level'],
                  ['met', 'MET'],
                  ['coverage', 'Footage'],
                ] as const).map(([col, label]) => (
                  <th key={col} className="sortable" onClick={() => toggleSort(col)} aria-sort={sort.col === col ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
                    {label}
                    {sort.col === col ? (sort.dir === 'asc' ? <ArrowUp size={12} style={{ marginLeft: 4 }} /> : <ArrowDown size={12} style={{ marginLeft: 4 }} />) : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr
                  key={e.id}
                  className="clickable"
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
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <ExerciseMedia
                        exercise={e}
                        character={character}
                        playOnHover={false}
                        forceStill
                        className="table-thumb"
                        sizes="44px"
                      />
                      <div>
                        <div style={{ fontWeight: 600 }}>{e.name.en}</div>
                        <div className="mono muted">{e.id}</div>
                      </div>
                    </div>
                  </td>
                  <td>{labelOf(data, 'category', e.category)}</td>
                  <td>{isFull(e) ? labelOf(data, 'body_part', e.bodyPart) : '—'}</td>
                  <td>{isFull(e) ? labelOf(data, 'equipment', e.equipment) : '—'}</td>
                  <td>{isFull(e) ? labelOf(data, 'difficulty', e.difficulty) : '—'}</td>
                  <td className="mono">{e.met != null ? e.met.toFixed(1) : '—'}</td>
                  <td>{e.mediaKind === 'video' ? 'Video' : e.mediaKind === 'image_loop' ? 'Loop' : e.hasShowcase ? 'Image' : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {wide && view === 'grid' && rows.length > 0 && (
        <div className="grid-cards">
          {rows.map((e) => (
            <button key={e.id} type="button" className="card" onClick={() => openExercise(e.id)}>
              <div className="card-media">
                {hasShowcase(e) ? (
                  <ExerciseMedia exercise={e} character={character} sizes="(max-width: 600px) 50vw, 220px" />
                ) : (
                  <span className="media-placeholder" style={{ width: '100%', height: '100%', flex: 'auto', border: 0, borderRadius: 0 }}>
                    No showcase
                  </span>
                )}
              </div>
              <div className="card-body">
                <h3>{e.name.en}</h3>
                <div className="card-meta">
                  <span>{labelOf(data, 'category', e.category)}</span>
                  {isFull(e) && (
                    <>
                      <span>·</span>
                      <span>{labelOf(data, 'equipment', e.equipment)}</span>
                    </>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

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

function compare(a: Exercise, b: Exercise, col: Col): number {
  const av = value(a, col)
  const bv = value(b, col)
  if (av === bv) return a.name.en.localeCompare(b.name.en)
  if (typeof av === 'number' && typeof bv === 'number') return av - bv
  return String(av).localeCompare(String(bv))
}

function value(e: Exercise, col: Col): string | number {
  if (col === 'name') return e.name.en
  if (col === 'category') return e.category
  if (col === 'bodyPart') return e.bodyPart ?? '￿'
  if (col === 'equipment') return e.equipment ?? '￿'
  if (col === 'difficulty') return e.difficulty ?? '￿'
  if (col === 'met') return e.met ?? -1
  return e.animation ? '0' : '1'
}
