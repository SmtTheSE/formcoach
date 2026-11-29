import { Pause, Play } from 'lucide-react'

type Variant = 'desktop' | 'chip'

type Props = {
  motion: boolean
  onToggle: () => void
  variant: Variant
}

export function MotionToggle({ motion, onToggle, variant }: Props) {
  const label = motion
    ? 'Motion: on. Turn off animations.'
    : 'Motion: off. Turn on animations.'
  const Icon = motion ? Pause : Play
  const text = (
    <span className="motion-label">
      <span className="motion-word">Motion: </span>
      {motion ? 'On' : 'Off'}
    </span>
  )

  if (variant === 'chip') {
    return (
      <button
        type="button"
        className={`ios-icon-btn motion-chip${motion ? ' is-on' : ' is-off'}`}
        onClick={onToggle}
        aria-pressed={motion}
        aria-label={label}
        data-testid="motion-toggle-chip"
        title={label}
      >
        <Icon size={16} strokeWidth={2} aria-hidden />
        {text}
      </button>
    )
  }

  return (
    <button
      type="button"
      className={`btn motion-toggle${motion ? ' is-on' : ' is-off'}`}
      onClick={onToggle}
      aria-pressed={motion}
      aria-label={label}
      data-testid="motion-toggle-desktop"
      title={label}
    >
      <Icon size={16} strokeWidth={1.75} aria-hidden />
      {text}
    </button>
  )
}

export function MotionToast({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <div className="motion-toast" role="status" aria-live="polite" data-testid="motion-toast">
      {message}
    </div>
  )
}
