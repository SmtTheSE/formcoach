type MarkProps = {
  size?: number
  title?: string
  className?: string
}

/** Geometric S: two range-of-motion arcs, the path a joint travels through a rep. */
export function LogoMark({ size = 20, title = 'SokKyaMal', className }: MarkProps) {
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
      <path
        d="M22.5 9.5c-1.2-1.6-3.3-2.5-6-2.5-3.6 0-6 1.9-6 4.6 0 6 12 3.6 12 9.6 0 2.8-2.6 4.8-6.3 4.8-2.9 0-5.1-1-6.4-2.8"
        stroke="#3ecf8e"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function LogoLockup({ markSize = 20, wordmark = true }: { markSize?: number; wordmark?: boolean }) {
  return (
    <span className="brand-lockup">
      <LogoMark size={markSize} />
      {wordmark && (
        <span className="brand-wordmark">
          Sok<span>KyaMal</span>
        </span>
      )}
    </span>
  )
}
