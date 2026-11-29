import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

type Props = {
  /** Short text shown in the bubble (also read by screen readers). */
  label: string
  children: ReactNode
  /** Where the bubble sits relative to the control. */
  side?: 'top' | 'bottom'
  className?: string
}

const LONG_PRESS_MS = 450
const HOVER_DELAY_MS = 350
const TOUCH_SHOW_MS = 1600

/**
 * Label bubble for icon-only controls, following common platform practice:
 * mouse hover (after a short delay), keyboard focus, or a long-press on touch
 * screens. A long-press shows the label without triggering the control.
 */
export function Tip({ label, children, side = 'top', className }: Props) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const pressed = useRef(false)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const show = (hideAfter?: number) => {
    setOpen(true)
    if (hideAfter) {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setOpen(false), hideAfter)
    }
  }
  const hide = () => {
    window.clearTimeout(timer.current)
    setOpen(false)
  }

  return (
    <span
      className={`tip ${className ?? ''}`}
      aria-describedby={open ? id : undefined}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'mouse') return
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => show(), HOVER_DELAY_MS)
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') hide()
      }}
      onPointerDown={(e) => {
        if (e.pointerType === 'mouse') return
        pressed.current = false
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => {
          pressed.current = true
          show(TOUCH_SHOW_MS)
          navigator.vibrate?.(8)
        }, LONG_PRESS_MS)
      }}
      onPointerUp={(e) => {
        if (e.pointerType !== 'mouse' && !pressed.current) window.clearTimeout(timer.current)
      }}
      onPointerCancel={() => window.clearTimeout(timer.current)}
      onClickCapture={(e) => {
        // A long-press was for reading the label, not for acting.
        if (pressed.current) {
          e.preventDefault()
          e.stopPropagation()
          pressed.current = false
        }
      }}
      onContextMenu={(e) => {
        if (pressed.current) e.preventDefault()
      }}
      onFocus={(e) => {
        if ((e.target as HTMLElement).matches?.(':focus-visible')) show()
      }}
      onBlur={hide}
    >
      {children}
      {open && (
        <span role="tooltip" id={id} className={`tip-bubble tip-${side}`}>
          {label}
        </span>
      )}
    </span>
  )
}
