import {
  CalendarDays,
  ChartNoAxesColumn,
  ChevronLeft,
  Ellipsis,
  LayoutGrid,
  Moon,
  Search,
  Sun,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { HealthNotice } from './HealthNotice'
import { ErrorBoundary } from './ErrorBoundary'
import type { AppContext } from '../lib/context'
import { MOTION_EVENT, MOTION_KEY, applyMotionAttr, persistMotionEnabled, readMotionEnabled } from '../lib/motion'
import type { MotionChangeDetail } from '../lib/motion'
import type { AppData, Character, Theme } from '../lib/types'
import { CommandPalette } from './CommandPalette'
import { LogoLockup } from './Logo'
import { MotionToast, MotionToggle } from './MotionToggle'
import {
  BookOpen,
  Info,
  LineChart,
  TableProperties,
} from 'lucide-react'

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
      { to: '/credits', label: 'Credits', icon: Info, end: false },
    ],
  },
]

const CRUMBS: Record<string, string> = {
  '/': 'Library',
  '/planner': 'Planner',
  '/insights': 'Insights',
  '/about': 'About',
  '/dataset': 'Dataset',
  '/more': 'More',
  '/credits': 'Credits',
  '/terms': 'Terms',
  '/privacy': 'Privacy',
  '/disclaimer': 'Health & safety',
  '/sketches': 'Motion templates',
}

const TABS: NavItem[] = [
  { to: '/', label: 'Library', icon: LayoutGrid, end: true },
  { to: '/planner', label: 'Planner', icon: CalendarDays, end: false },
  { to: '/insights', label: 'Insights', icon: ChartNoAxesColumn, end: false },
  { to: '/more', label: 'More', icon: Ellipsis, end: false },
]

function readTheme(): Theme {
  if (typeof window === 'undefined') return 'dark'
  const saved = localStorage.getItem('formcoach-theme')
  if (saved === 'light' || saved === 'dark') return saved
  return 'dark'
}

function pathOf(pathname: string): string {
  return pathname.replace(/\/$/, '') || '/'
}

export function Shell({ data }: { data: AppData | null }) {
  const location = useLocation()
  const navigate = useNavigate()
  const mainRef = useRef<HTMLDivElement>(null)
  const [theme, setTheme] = useState<Theme>(() => readTheme())
  const [character, setCharacter] = useState<Character>(() => {
    if (typeof window === 'undefined') return 'male'
    return localStorage.getItem('formcoach-character') === 'female' ? 'female' : 'male'
  })
  const [motion, setMotionState] = useState<boolean>(() => {
    const on = readMotionEnabled()
    applyMotionAttr(on)
    return on
  })
  const [searchOpen, setSearchOpen] = useState(false)
  const [compact, setCompact] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  const path = pathOf(location.pathname)
  const crumb = useMemo(() => CRUMBS[path] ?? 'Library', [path])
  useEffect(() => {
    document.title = `${crumb} · SokKyaMal`
  }, [crumb])
  const showBack = path === '/about' || path === '/dataset' || path === '/credits'

  useEffect(() => {
    applyMotionAttr(motion)
  }, [motion])

  useEffect(() => {
    function syncFromStore() {
      const on = readMotionEnabled()
      setMotionState(on)
      applyMotionAttr(on)
    }
    function onStorage(event: StorageEvent) {
      if (event.key && event.key !== MOTION_KEY) return
      syncFromStore()
    }
    function onMotion(event: Event) {
      const detail = (event as CustomEvent<MotionChangeDetail>).detail
      const on = typeof detail?.on === 'boolean' ? detail.on : readMotionEnabled()
      setMotionState(on)
      applyMotionAttr(on)
      if (detail?.toast) setToast(on ? 'Motion on' : 'Motion off')
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener(MOTION_EVENT, onMotion)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener(MOTION_EVENT, onMotion)
    }
  }, [])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 1600)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#000000' : '#f2f2f7')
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

  useEffect(() => {
    const node = mainRef.current
    if (node) node.scrollTop = 0
    setCompact(false)
  }, [path])

  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    document.documentElement.dataset.theme = next
    localStorage.setItem('formcoach-theme', next)
  }

  function toggleMotion() {
    const next = !motion
    setMotionState(next)
    persistMotionEnabled(next)
  }

  function toggleCharacter() {
    const next: Character = character === 'male' ? 'female' : 'male'
    setCharacter(next)
    localStorage.setItem('formcoach-character', next)
  }

  function onMainScroll() {
    const top = mainRef.current?.scrollTop ?? 0
    setCompact(top > 28)
  }

  function tabActive(to: string, end: boolean): boolean {
    if (to === '/more') return path === '/more' || path === '/about' || path === '/dataset' || path === '/credits'
    if (end) return path === '/'
    return path === to
  }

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
          General fitness information, not medical advice.{' '}
          <Link to="/disclaimer">Health &amp; safety</Link> · <Link to="/terms">Terms</Link> ·{' '}
          <Link to="/privacy">Privacy</Link> · <Link to="/credits">Credits</Link>
        </div>
      </aside>

      <div className="main" id="app-main" ref={mainRef} onScroll={onMainScroll}>
        <header className="topbar">
          <nav className="crumbs" aria-label="Breadcrumb">
            <span>SokKyaMal</span>
            <span className="crumbs-sep">/</span>
            <strong>{crumb}</strong>
          </nav>
          <div className="topbar-actions">
            <button type="button" className="btn search-btn" onClick={() => setSearchOpen(true)}>
              <Search size={16} strokeWidth={1.75} />
              <span className="btn-label">Search</span>
              <span className="kbd">⌘K</span>
            </button>
            <div className="seg" role="group" aria-label="Sketch figure">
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
            <MotionToggle motion={motion} onToggle={toggleMotion} variant="desktop" />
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

        <div className={`ios-nav${compact ? ' compact' : ''}`}>
          <div className="ios-nav-side start">
            {showBack ? (
              <button type="button" className="ios-back" onClick={() => navigate('/more')} aria-label="Back to More">
                <ChevronLeft size={28} strokeWidth={2} />
              </button>
            ) : (
              <span style={{ width: 44 }} />
            )}
          </div>
          <div className="ios-nav-title">{crumb}</div>
          <div className="ios-nav-side end">
            <button
              type="button"
              className="ios-icon-btn"
              onClick={toggleCharacter}
              aria-label={`Sketch figure: ${character}. Switch to ${character === 'male' ? 'female' : 'male'}.`}
            >
              <UserRound size={22} strokeWidth={1.75} />
            </button>
            <MotionToggle motion={motion} onToggle={toggleMotion} variant="chip" />
            <button
              type="button"
              className="ios-icon-btn"
              onClick={toggleTheme}
              aria-label={`Theme: ${theme}. Switch to ${theme === 'dark' ? 'light' : 'dark'} mode.`}
            >
              {theme === 'dark' ? <Sun size={22} strokeWidth={1.75} /> : <Moon size={22} strokeWidth={1.75} />}
            </button>
          </div>
        </div>
        <h1 className="ios-large-title">{crumb}</h1>

        <HealthNotice />
        <ErrorBoundary>
          <Outlet context={{ character, setCharacter, motion, setMotion: (on) => { setMotionState(on); persistMotionEnabled(on) } } satisfies AppContext} />
        </ErrorBoundary>
      </div>

      <nav className="ios-tabbar" aria-label="Primary">
        {TABS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={() => (tabActive(item.to, item.end) ? 'active' : undefined)}
            aria-label={item.label}
          >
            <item.icon size={24} strokeWidth={1.75} />
            {item.label}
          </NavLink>
        ))}
      </nav>

      {data ? (
        <CommandPalette key={searchOpen ? 'open' : 'closed'} data={data} open={searchOpen} onClose={() => setSearchOpen(false)} />
      ) : null}
      <MotionToast message={toast} />
    </div>
  )
}
