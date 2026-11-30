import { ClipboardList, LayoutGrid, Search, SlidersHorizontal, Table2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ExerciseDrawer } from '../components/Drawer'
import { ExerciseMedia } from '../components/Media'
import { VirtualMobileGrid, VirtualTable, type Col } from '../components/VirtualLibrary'
import { useAppContext } from '../lib/context'
import { searchExercises } from '../lib/data'
import { labelOf } from '../lib/format'
import { hasDemoVideo, hasStudioRender, isFull } from '../lib/assets'
import { bodyIcon, equipmentIcon } from '../lib/icons'
import { DESKTOP_MIN, useMinWidth } from '../lib/hooks'
import {
  animationFromShow,
  applyShowParam,
  showFromSearchParams,
  type ShowFilter,
} from '../lib/library'
import { isPartialData } from '../lib/media-motion'
import type { AppData, Exercise, LibraryView } from '../lib/types'

function formatCount(n: number): string {
  return n.toLocaleString('en-US')
}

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
  const [sort, setSort] = useState<{ col: Col; dir: 'asc' | 'desc' }>({ col: 'name', dir: 'asc' })

  const show = showFromSearchParams(params)
  const animation = animationFromShow(show)
  const visualCount = data.insights.fullCount ?? data.exercises.filter(isFull).length
  const totalCount = data.exercises.length

  const filtered = useMemo(
    () => searchExercises(data, query, { muscle, equipment, category, difficulty, animation }),
    [data, query, muscle, equipment, category, difficulty, animation],
  )

  const rows = useMemo(() => {
    const copy = [...filtered]
    // Realistic media first, then fully detailed rows.
    // Studio renders first, then real videos, then the rest; detailed rows before name-only.
    const rank = (e: Exercise) => (hasStudioRender(e) ? 6 : hasDemoVideo(e) ? 4 : e.demo ? 2 : 0) + (isFull(e) ? 1 : 0)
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

  function setShow(next: ShowFilter) {
    setParams(applyShowParam(params, next), { replace: true })
  }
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
      .filter(([id]) => id !== 'bodyweight')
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
          className={`ios-chip${show === 'visual' ? ' active' : ''}`}
          aria-label="Detailed only"
          aria-pressed={show === 'visual'}
          onClick={() => setShow(show === 'visual' ? 'all' : 'visual')}
        >
          <ClipboardList size={20} strokeWidth={show === 'visual' ? 2.25 : 1.75} />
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

      <ShowAllBar
        show={show}
        shown={rows.length}
        visualCount={visualCount}
        totalCount={totalCount}
        onChange={setShow}
        mobile
        partial={isPartialData(data)}
      />

      {!wide && rows.length > 0 && (
        <VirtualMobileGrid rows={rows} data={data} character={character} onOpen={openExercise} />
      )}

      {filtersOpen && (
        <>
          <button type="button" className="ios-sheet-backdrop" aria-label="Close filters" onClick={() => setFiltersOpen(false)} />
          <div className="ios-sheet" role="dialog" aria-modal="true" aria-label="Filters">
            <div className="ios-sheet-handle" />
            <h2>Filters</h2>
            <p className="ios-section-label">Detail</p>
            <div className="ios-group">
              {([
                ['visual', 'Detailed only'],
                ['all', `Show all (${formatCount(totalCount)})`],
                ['none', 'Name only'],
              ] as const).map(([id, label]) => (
                <button key={id} type="button" className="ios-row" onClick={() => setShow(id)}>
                  {label}
                  {show === id && <span className="ios-row-meta">Selected</span>}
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
          Showing <span className="mono">{formatCount(rows.length)}</span>
          {show === 'visual' ? ' fully detailed' : show === 'none' ? ' name-only' : ''}
          {' · '}
          studio renders first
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
        <div className="seg" role="group" aria-label="Detail filter">
          {([
            ['visual', 'Detailed only'],
            ['all', `Show all (${formatCount(totalCount)})`],
            ['none', 'Name only'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={show === id ? 'active' : undefined}
              onClick={() => setShow(id)}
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

      <div className="desktop-only">
        <ShowAllBar show={show} shown={rows.length} visualCount={visualCount} totalCount={totalCount} onChange={setShow} partial={isPartialData(data)} />
      </div>

      {rows.length === 0 && (
        <div className="empty">
          <strong>{query.trim() ? `No exercises match “${query.trim()}”.` : 'No exercises match these filters.'}</strong>
          {show !== 'all' ? ' Name-only exercises are hidden; showing all may help.' : ' Try a shorter search or fewer filters.'}
          <p style={{ marginTop: 12, display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setQuery('')
                setMuscle('')
                setEquipment('')
                setCategory('')
                setDifficulty('')
              }}
            >
              Clear search and filters
            </button>
            {show !== 'all' && (
              <button type="button" className="btn" onClick={() => setShow('all')}>
                Show all {totalCount.toLocaleString()}
              </button>
            )}
          </p>
        </div>
      )}

      {wide && view === 'table' && rows.length > 0 && (
        <VirtualTable
          rows={rows}
          data={data}
          character={character}
          sortCol={sort.col}
          sortDir={sort.dir}
          onSort={toggleSort}
          onOpen={openExercise}
        />
      )}

      {wide && view === 'grid' && rows.length > 0 && (
        <div className="grid-cards">
          {rows.map((e) => (
            <button key={e.id} type="button" className="card" onClick={() => openExercise(e.id)}>
              <div className="card-media">
                <ExerciseMedia exercise={e} character={character} sizes="(max-width: 600px) 50vw, 220px" />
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

function ShowAllBar({
  show,
  shown,
  visualCount,
  totalCount,
  onChange,
  mobile,
  partial = false,
}: {
  show: ShowFilter
  shown: number
  visualCount: number
  totalCount: number
  onChange: (show: ShowFilter) => void
  mobile?: boolean
  partial?: boolean
}) {
  return (
    <p className={`show-all-bar${mobile ? ' ios-only' : ''}`}>
      <span>
        {partial
          ? 'Loading the full catalog…'
          : show === 'visual'
            ? `${formatCount(shown)} fully detailed`
            : show === 'none'
              ? `${formatCount(shown)} name-only`
              : `${formatCount(shown)} exercises`}
      </span>
      {partial ? (
        <span className="catalog-loading-hint">First exercises</span>
      ) : show === 'visual' ? (
        <button type="button" onClick={() => onChange('all')}>
          Show all ({formatCount(totalCount)})
        </button>
      ) : (
        <button type="button" onClick={() => onChange('visual')}>
          Detailed only ({formatCount(visualCount)})
        </button>
      )}
    </p>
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
  return isFull(e) ? '0' : '1'
}
