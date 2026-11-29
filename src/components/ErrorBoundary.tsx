import { Component, type ErrorInfo, type ReactNode } from 'react'

const RELOAD_KEY = 'sokkyamal-chunk-reload'

/** A deploy replaced the hashed files this tab was built against. */
function isStaleChunk(error: unknown): boolean {
  const msg = String((error as Error)?.message ?? error)
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError/i.test(msg)
}

type State = { error: Error | null }

/** Catches render errors so one broken view never blanks the whole app. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (isStaleChunk(error)) {
      try {
        // Reload once to pick up the new deploy; avoid a reload loop.
        if (sessionStorage.getItem(RELOAD_KEY) !== '1') {
          sessionStorage.setItem(RELOAD_KEY, '1')
          window.location.reload()
          return
        }
      } catch {
        // Storage blocked: fall through to the error screen.
      }
    }
    console.error('SokKyaMal view error', error, info.componentStack)
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    return (
      <div className="content" role="alert">
        <div className="panel" style={{ maxWidth: 560 }}>
          <h2>Something went wrong</h2>
          <p className="muted">
            This screen hit an unexpected error. Your saved plans and settings are safe on this device.
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
              Reload
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                this.setState({ error: null })
                window.history.pushState(null, '', import.meta.env.BASE_URL)
                window.dispatchEvent(new PopStateEvent('popstate'))
              }}
            >
              Go to library
            </button>
          </div>
        </div>
      </div>
    )
  }
}

/** Clear the one-shot reload guard once the app has rendered successfully. */
export function markHealthyBoot() {
  try {
    sessionStorage.removeItem(RELOAD_KEY)
  } catch {
    // ignore
  }
}
