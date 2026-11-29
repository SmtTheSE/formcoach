import { useEffect, useState } from 'react'

/** True when the viewport is at least `px` wide. Defaults to desktop to keep that layout stable. */
export function useMinWidth(px: number): boolean {
  const [wide, setWide] = useState(() =>
    typeof window === 'undefined' ? true : window.matchMedia(`(min-width: ${px}px)`).matches,
  )
  useEffect(() => {
    const mq = window.matchMedia(`(min-width: ${px}px)`)
    const onChange = () => setWide(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [px])
  return wide
}

export const DESKTOP_MIN = 768
