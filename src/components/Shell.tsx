import {
  BookOpen,
  CalendarDays,
  Info,
  LineChart,
  Moon,
  Search,
  Sun,
  TableProperties,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import type { AppContext } from '../lib/context'
import type { AppData, Character, Theme } from '../lib/types'
import { CommandPalette } from './CommandPalette'
import { LogoLockup } from './Logo'

type NavItem = { to: string; label: string; icon: LucideIcon; end: boolean }

const SECTIONS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Catalog',
    items: [
      { to: '/', label: 'Library', icon: BookOpen, end: true },
      { to: '/dataset', label: 'Dataset', icon: TableProperties, end: false },
    ],
  },
  {
    label: 'Training',
    items: [{ to: '/planner', label: 'Planner', icon: CalendarDays, end: false }],
  },
  {
    label: 'Review',
    items: [
      { to: '/insights', label: 'Insights', icon: LineChart, end: false },
      { to: '/about', label: 'About', icon: Info, end: false },
    ],
  },
]

const CRUMBS: Record<string, string> = {
  '/': 'Library',
  '/planner': 'Planner',
  '/insights': 'Insights',
  '/about': 'About',
  '/dataset': 'Dataset',
}

function readTheme(): Theme {
  if (typeof window === 'undefined') return 'dark'
  const saved = localStorage.getItem('formcoach-theme')
  if (saved === 'light' || saved === 'dark') return saved
  return 'dark'
}

export function Shell({ data }: { data: AppData }) {
  const location = useLocation()
  const [theme, setTheme] = useState<Theme>(() => readTheme())
  const [character, setCharacter] = useState<Character>(() => {
    if (typeof window === 'undefined') return 'male'
    return localStorage.getItem('formcoach-character') === 'female' ? 'female' : 'male'
  })
  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const crumb = useMemo(() => {
    const path = location.pathname.replace(/\/$/, '') || '/'
    return CRUMBS[path] ?? 'Library'
  }, [location.pathname])

  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.dataset.theme = next
    localStorage.setItem('formcoach-theme', next)
  }

  const flatNav = SECTIONS.flatMap((s) => s.items)

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <NavLink to="/" className="brand" end>
          <LogoLockup markSize={20} />
        </NavLink>
        <nav aria-label="Primary">
          {SECTIONS.map((section) => (
            <div key={section.label} className="nav-section">
              <h2>{section.label}</h2>
              {section.items.map((item) => (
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
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          Exercise data &amp; images:{' '}
          <a href="https://repdb.co" target="_blank" rel="noreferrer">
            RepDB
          </a>
          . CC BY-NC 4.0, non-commercial.
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <nav className="crumbs" aria-label="Breadcrumb">
            <span>FormCoach</span>
            <span className="crumbs-sep">/</span>
            <strong>{crumb}</strong>
          </nav>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, alignItems: 'center' }}>
            <button type="button" className="btn" onClick={() => setSearchOpen(true)}>
              <Search size={16} strokeWidth={1.75} />
              Search
              <span className="kbd">⌘K</span>
            </button>
            <div className="seg" role="group" aria-label="Character artwork">
              <button
                type="button"
                className={character === 'male' ? 'active' : undefined}
                onClick={() => {
                  setCharacter('male')
                  localStorage.setItem('formcoach-character', 'male')
                }}
              >
                Male
              </button>
              <button
                type="button"
                className={character === 'female' ? 'active' : undefined}
                onClick={() => {
                  setCharacter('female')
                  localStorage.setItem('formcoach-character', 'female')
                }}
              >
                Female
              </button>
            </div>
            <button
              type="button"
              className="btn btn-icon"
              onClick={toggleTheme}
              aria-label={`Theme: ${theme}. Switch to ${theme === 'dark' ? 'light' : 'dark'} mode.`}
            >
              {theme === 'dark' ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
            </button>
          </div>
        </header>
        <Outlet context={{ character, setCharacter } satisfies AppContext} />
      </div>

      <nav className="mobile-nav" aria-label="Primary mobile">
        {flatNav.map((item) => (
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

      <CommandPalette key={searchOpen ? "open" : "closed"} data={data} open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  )
}
