import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Shell } from './components/Shell'
import { loadAppData } from './lib/data'
import type { AppData } from './lib/types'
import { AboutPage } from './pages/About'
const InsightsPage = lazy(async () => {
  const m = await import('./pages/Insights')
  return { default: m.InsightsPage }
})
import { LibraryPage } from './pages/Library'
import { PlannerPage } from './pages/Planner'

export default function App() {
  const [data, setData] = useState<AppData | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    loadAppData()
      .then(setData)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Failed to load data')
      })
  }, [])

  if (error) {
    return (
      <div className="content">
        <h1 className="page-title">Could not load FormCoach</h1>
        <p className="muted">{error}</p>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="content">
        <p className="page-kicker">FormCoach</p>
        <p className="muted">Loading the RepDB preview pack…</p>
      </div>
    )
  }

  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<LibraryPage data={data} />} />
        <Route path="library" element={<Navigate to="/" replace />} />
        <Route path="planner" element={<PlannerPage data={data} />} />
        <Route
          path="insights"
          element={
            <Suspense fallback={<div className="content muted">Loading insights…</div>}>
              <InsightsPage data={data} />
            </Suspense>
          }
        />
        <Route path="about" element={<AboutPage data={data} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
