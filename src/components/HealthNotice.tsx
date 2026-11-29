import { useState } from 'react'
import { Link } from 'react-router-dom'

const KEY = 'sokkyamal-health-ack'

function acknowledged(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

/** One-time notice that the app is general fitness information, not medical advice. */
export function HealthNotice() {
  const [open, setOpen] = useState(() => !acknowledged())
  if (!open) return null
  return (
    <div className="health-notice" role="region" aria-label="Health notice">
      <p>
        General fitness information, not medical advice. Check with a doctor before starting a new programme and stop if
        anything hurts. <Link to="/disclaimer">Read more</Link>
      </p>
      <button
        type="button"
        className="btn"
        onClick={() => {
          try {
            localStorage.setItem(KEY, '1')
          } catch {
            // Storage blocked: just hide for this visit.
          }
          setOpen(false)
        }}
      >
        Got it
      </button>
    </div>
  )
}
