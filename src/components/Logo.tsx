type MarkProps = {
  size?: number
  title?: string
  className?: string
}

/** Geometric F: a stem plus a range-of-motion curve for the top arm. */
export function LogoMark({ size = 20, title = 'FormCoach', className }: MarkProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title}
    >
      <rect width="32" height="32" rx="6" fill="#0c0f0e" />
      <path d="M10 7.5v17" stroke="#3ecf8e" strokeWidth="2.5" strokeLinecap="round" />
      <path
        d="M10 7.5h8.5c3.2 0 5.5 2.1 5.5 5"
        stroke="#3ecf8e"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M10 16.5h7" stroke="#3ecf8e" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

export function LogoLockup({ markSize = 20, wordmark = true }: { markSize?: number; wordmark?: boolean }) {
  return (
    <span className="brand-lockup">
      <LogoMark size={markSize} />
      {wordmark && (
        <span className="brand-wordmark">
          Form<span>Coach</span>
        </span>
      )}
    </span>
  )
}
