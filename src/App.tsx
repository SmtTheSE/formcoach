import { lazy, Suspense, useEffect, useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Shell } from './components/Shell'
import { loadAppData } from './lib/data'
import type { AppData } from './lib/types'
import { AboutPage } from './pages/About'
import { CreditsPage } from './pages/Credits'
import { NotFoundPage } from './pages/NotFound'
import { MorePage } from './pages/More'
import { DatasetPage } from './pages/Dataset'
import { LibraryPage } from './pages/Library'
import { PlannerPage } from './pages/Planner'

const InsightsPage = lazy(async () => {
  const m = await import('./pages/Insights')
  return { default: m.InsightsPage }
})

function Skeleton() {
  return (
    <div className="content">
      <div className="skeleton" aria-busy="true" aria-label="Loading FormCoach">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="skel-line" style={{ width: `${70 - i * 4}%` }} />
        ))}
      </div>
    </div>
  )
}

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

  if (!data) return <Skeleton />

  return (
    <Routes>
      <Route element={<Shell data={data} />}>
        <Route index element={<LibraryPage data={data} />} />
        <Route path="library" element={<Navigate to="/" replace />} />
        <Route path="planner" element={<PlannerPage data={data} />} />
        <Route path="dataset" element={<DatasetPage data={data} />} />
        <Route path="more" element={<MorePage data={data} />} />
        <Route
          path="insights"
          element={
            <Suspense fallback={<Skeleton />}>
              <InsightsPage data={data} />
            </Suspense>
          }
        />
        <Route path="about" element={<AboutPage data={data} />} />
        <Route path="credits" element={<CreditsPage data={data} />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
