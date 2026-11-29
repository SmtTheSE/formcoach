import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Shell } from './components/Shell'
import { loadAppDataProgressive } from './lib/data'
import { isPartialData } from './lib/media-motion'
import type { AppData } from './lib/types'
import { AboutPage } from './pages/About'
import { CreditsPage } from './pages/Credits'
import { NotFoundPage } from './pages/NotFound'
import { MorePage } from './pages/More'
import { DatasetPage } from './pages/Dataset'
import { LibraryPage } from './pages/Library'
import { PlannerPage } from './pages/Planner'
import { SketchesPage } from './pages/Sketches'
import { DisclaimerPage, PrivacyPage, TermsPage } from './pages/Legal'

const InsightsPage = lazy(async () => {
  const m = await import('./pages/Insights')
  return { default: m.InsightsPage }
})

export function LibrarySkeleton() {
  return (
    <div className="content library-skel" aria-busy="true" aria-label="Loading SokKyaMal">
      <div className="ios-search skel-search" aria-hidden />
      <div className="ios-chips" aria-hidden>
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className="skel-chip" />
        ))}
      </div>
      <div className="ios-grid">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="ios-card" aria-hidden>
            <div className="ios-card-media skel-media" />
            <div className="skel-line skel-name" />
          </div>
        ))}
      </div>
    </div>
  )
}

export default function App() {
  const [data, setData] = useState<AppData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void loadAppDataProgressive((next) => setData(next)).catch((err: unknown) => {
      setError(err instanceof Error ? err.message : 'Failed to load data')
    })
  }, [])

  const ready = Boolean(data)
  const complete = Boolean(data && !isPartialData(data))

  if (error) {
    return (
      <div className="content">
        <h1 className="page-title">Could not load SokKyaMal</h1>
        <p className="muted">{error}</p>
      </div>
    )
  }

  return (
    <Routes>
      <Route element={<Shell data={data} />}>
        <Route index element={ready ? <LibraryPage data={data!} /> : <LibrarySkeleton />} />
        <Route path="library" element={<Navigate to="/" replace />} />
        <Route path="planner" element={complete ? <PlannerPage data={data!} /> : <LibrarySkeleton />} />
        <Route path="dataset" element={complete ? <DatasetPage data={data!} /> : <LibrarySkeleton />} />
        <Route path="more" element={complete ? <MorePage data={data!} /> : <LibrarySkeleton />} />
        <Route
          path="insights"
          element={
            complete ? (
              <Suspense fallback={<LibrarySkeleton />}>
                <InsightsPage data={data!} />
              </Suspense>
            ) : (
              <LibrarySkeleton />
            )
          }
        />
        <Route path="about" element={complete ? <AboutPage data={data!} /> : <LibrarySkeleton />} />
        <Route path="credits" element={complete ? <CreditsPage data={data!} /> : <LibrarySkeleton />} />
        <Route path="sketches" element={<SketchesPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="disclaimer" element={<DisclaimerPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
