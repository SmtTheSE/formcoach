import {
  BookOpen,
  Dumbbell,
  Info,
  LineChart,
  Moon,
  Sun,
  UserRound,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import type { AppContext } from '../lib/context'
import type { Character, Theme } from '../lib/types'

const NAV = [
  { to: '/', label: 'Library', icon: BookOpen, end: true },
  { to: '/planner', label: 'Planner', icon: Dumbbell, end: false },
  { to: '/insights', label: 'Insights', icon: LineChart, end: false },
  { to: '/about', label: 'About', icon: Info, end: false },
] as const

function readTheme(): Theme {
  if (typeof window === 'undefined') return 'dark'
  const saved = localStorage.getItem('formcoach-theme')
  if (saved === 'light' || saved === 'dark') return saved
  return 'dark'
}

export function Shell() {
  const [theme, setTheme] = useState<Theme>(() => readTheme())
  const [character, setCharacter] = useState<Character>(() => {
    if (typeof window === 'undefined') return 'male'
    return localStorage.getItem('formcoach-character') === 'female' ? 'female' : 'male'
  })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.dataset.theme = next
    localStorage.setItem('formcoach-theme', next)
  }

  function toggleCharacter() {
    const next: Character = character === 'male' ? 'female' : 'male'
    setCharacter(next)
    localStorage.setItem('formcoach-character', next)
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand" end>
          <span className="brand-mark">F</span>
          <span className="brand-text">
            <strong>FormCoach</strong>
            <span>preview pack</span>
          </span>
        </NavLink>
        <nav className="nav-list" aria-label="Primary">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              <item.icon size={16} strokeWidth={1.75} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          Exercise data &amp; images:{' '}
          <a href="https://repdb.co" target="_blank" rel="noreferrer">
            RepDB
          </a>
          . CC BY-NC 4.0, non-commercial. 30 of 708 exercises.
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="brand" style={{ padding: 0 }}>
            <span className="muted" style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
              smtthese.github.io/formcoach
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button
              type="button"
              className="btn"
              onClick={toggleCharacter}
              aria-label={`Character: ${character}. Switch to ${character === 'male' ? 'female' : 'male'}.`}
              title="Toggle character artwork"
            >
              <UserRound size={15} />
              <span style={{ textTransform: 'capitalize' }}>{character}</span>
            </button>
            <button
              type="button"
              className="btn"
              onClick={toggleTheme}
              aria-label={`Theme: ${theme}. Switch to ${theme === 'dark' ? 'light' : 'dark'} mode.`}
            >
              {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
          </div>
        </header>
        <Outlet context={{ character, setCharacter } satisfies AppContext} />
      </div>

      <nav className="mobile-nav" aria-label="Primary mobile">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => (isActive ? 'active' : undefined)}
          >
            <item.icon size={16} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
