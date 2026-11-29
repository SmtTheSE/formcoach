import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { searchExercises } from '../lib/data'
import type { AppData } from '../lib/types'

type Props = {
  data: AppData
  open: boolean
  onClose: () => void
}

export function CommandPalette({ data, open, onClose }: Props) {
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const results = useMemo(() => searchExercises(data, q, {}).slice(0, 12), [data, q])

  useEffect(() => {
    if (!open) return
    const id = window.setTimeout(() => inputRef.current?.focus(), 0)
    return () => window.clearTimeout(id)
  }, [open])

  if (!open) return null

  function go(id: string) {
    onClose()
    navigate(`/?e=${encodeURIComponent(id)}`)
  }

  return (
    <div className="cmdk-root">
      <button type="button" className="cmdk-backdrop" aria-label="Close search" onClick={onClose} />
      <div className="cmdk" role="dialog" aria-modal="true" aria-label="Search exercises">
        <input
          ref={inputRef}
          className="cmdk-input"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setActive(0)
          }}
          placeholder="Search exercises"
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose()
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActive((i) => Math.min(results.length - 1, i + 1))
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((i) => Math.max(0, i - 1))
            }
            if (e.key === 'Enter' && results[active]) go(results[active].id)
          }}
        />
        <ul className="cmdk-list">
          {results.length === 0 && <li className="cmdk-empty">No matches in this catalog.</li>}
          {results.map((e, i) => (
            <li key={e.id}>
              <button
                type="button"
                className={i === active ? 'active' : undefined}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(e.id)}
              >
                <span>
                  <strong>{e.name.en}</strong>
                  <span className="mono muted"> {e.id}</span>
                </span>
                <span className="muted">
                  {e.coverage === 'full' ? 'Detailed' : 'Name only'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
