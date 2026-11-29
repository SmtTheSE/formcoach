import { ArrowDown, ArrowUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'
import { ExerciseMedia } from './Media'
import { labelOf } from '../lib/format'
import { hasShowcase, isFull } from '../lib/assets'
import { bodyIcon, equipmentIcon } from '../lib/icons'
import type { AppData, Character, Exercise } from '../lib/types'

type Col = 'name' | 'category' | 'bodyPart' | 'equipment' | 'difficulty' | 'met' | 'coverage'

const COLS: [Col, string][] = [
  ['name', 'Exercise'],
  ['category', 'Category'],
  ['bodyPart', 'Body part'],
  ['equipment', 'Equipment'],
  ['difficulty', 'Level'],
  ['met', 'MET'],
  ['coverage', 'Footage'],
]

export function VirtualTable({
  rows,
  data,
  character,
  sortCol,
  sortDir,
  onSort,
  onOpen,
}: {
  rows: Exercise[]
  data: AppData
  character: Character
  sortCol: Col
  sortDir: 'asc' | 'desc'
  onSort: (col: Col) => void
  onOpen: (id: string) => void
}) {
  const parentRef = useRef<HTMLDivElement>(null)
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 56,
    overscan: 16,
  })
  const items = virtualizer.getVirtualItems()
  const paddingTop = items[0]?.start ?? 0
  const paddingBottom = virtualizer.getTotalSize() - (items[items.length - 1]?.end ?? 0)

  return (
    <div className="table-wrap desktop-only" ref={parentRef}>
      <table className="data">
        <thead>
          <tr>
            {COLS.map(([col, label]) => (
              <th
                key={col}
                className="sortable"
                onClick={() => onSort(col)}
                aria-sort={sortCol === col ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
              >
                {label}
                {sortCol === col ? (sortDir === 'asc' ? <ArrowUp size={12} style={{ marginLeft: 4 }} /> : <ArrowDown size={12} style={{ marginLeft: 4 }} />) : null}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {paddingTop > 0 && (
            <tr aria-hidden="true">
              <td colSpan={COLS.length} style={{ height: paddingTop, padding: 0, border: 0 }} />
            </tr>
          )}
          {items.map((v) => {
            const e = rows[v.index]!
            return (
              <tr
                key={e.id}
                data-index={v.index}
                ref={virtualizer.measureElement}
                className="clickable"
                tabIndex={0}
                onClick={() => onOpen(e.id)}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter' || ev.key === ' ') {
                    ev.preventDefault()
                    onOpen(e.id)
                  }
                }}
              >
                <td>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <ExerciseMedia
                      exercise={e}
                      character={character}
                      playOnHover={false}
                      className="table-thumb"
                      sizes="44px"
                      priority={v.index < 8}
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
                <td>
                  {e.mediaKind === 'video' ? 'Video' : e.mediaKind === 'image_loop' ? 'Loop' : e.hasShowcase ? 'Image' : '—'}
                </td>
              </tr>
            )
          })}
          {paddingBottom > 0 && (
            <tr aria-hidden="true">
              <td colSpan={COLS.length} style={{ height: paddingBottom, padding: 0, border: 0 }} />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}

export function VirtualMobileGrid({
  rows,
  data,
  character,
  onOpen,
}: {
  rows: Exercise[]
  data: AppData
  character: Character
  onOpen: (id: string) => void
}) {
  const [scroller, setScroller] = useState<HTMLElement | null>(null)
  const [rowHeight, setRowHeight] = useState(220)
  useEffect(() => {
    setScroller(document.getElementById('app-main'))
    const measure = () => {
      const main = document.getElementById('app-main')
      const width = (main?.clientWidth ?? window.innerWidth) - 32
      const cell = Math.max(120, (width - 12) / 2)
      setRowHeight(Math.round(cell + 44))
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  const rowCount = Math.ceil(rows.length / 2)
  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scroller,
    estimateSize: () => rowHeight,
    overscan: 8,
  })

  return (
    <div className="ios-grid-virtual" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map((v) => {
        const i = v.index * 2
        const left = rows[i]
        const right = rows[i + 1]
        return (
          <div
            key={v.key}
            data-index={v.index}
            ref={virtualizer.measureElement}
            className="ios-grid-row"
            style={{ transform: `translateY(${v.start}px)` }}
          >
            {left && <MobileCard e={left} data={data} character={character} onOpen={onOpen} priority={i < 8} />}
            {right && <MobileCard e={right} data={data} character={character} onOpen={onOpen} priority={i + 1 < 8} />}
          </div>
        )
      })}
    </div>
  )
}

function MobileCard({
  e,
  data,
  character,
  onOpen,
  priority = false,
}: {
  e: Exercise
  data: AppData
  character: Character
  onOpen: (id: string) => void
  priority?: boolean
}) {
  const Body = bodyIcon(e.bodyPart)
  const Equip = equipmentIcon(e.equipment)
  return (
    <button type="button" className="ios-card" onClick={() => onOpen(e.id)}>
      <div className="ios-card-media">
        {hasShowcase(e) ? (
          <ExerciseMedia exercise={e} character={character} sizes="50vw" priority={priority} />
        ) : (
          <span
            className="media-placeholder"
            style={{ width: '100%', height: '100%', flex: 'auto', border: 0, borderRadius: 0 }}
            aria-label="No showcase"
          />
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
}

export type { Col }
