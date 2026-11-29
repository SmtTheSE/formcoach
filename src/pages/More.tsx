import { Activity, ChevronRight, Info, Scale, TableProperties } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAppContext } from '../lib/context'
import type { AppData } from '../lib/types'

export function MorePage({ data }: { data: AppData }) {
  const { inventory } = data
  const { motion, setMotion } = useAppContext()
  return (
    <div className="content">
      <p className="ios-section-label">Preferences</p>
      <div className="ios-group">
        <button
          type="button"
          className="ios-row"
          onClick={() => setMotion(!motion)}
          aria-pressed={motion}
          aria-label={`Motion: ${motion ? 'on' : 'off'}. ${motion ? 'Turn off' : 'Turn on'} animations.`}
          data-testid="motion-toggle-more"
        >
          <Activity size={22} strokeWidth={1.75} aria-hidden />
          Motion
          <span className="motion-more-state">{motion ? 'On' : 'Off'}</span>
          <span className="ios-switch" aria-hidden />
        </button>
      </div>
      <p className="ios-section-label">Catalog</p>
      <div className="ios-group">
        <Link to="/dataset" className="ios-row">
          <TableProperties size={22} strokeWidth={1.75} aria-hidden />
          Dataset
          <ChevronRight size={18} className="ios-row-meta" aria-hidden />
        </Link>
        <Link to="/about" className="ios-row">
          <Info size={22} strokeWidth={1.75} aria-hidden />
          About
          <ChevronRight size={18} className="ios-row-meta" aria-hidden />
        </Link>
        <Link to="/credits" className="ios-row">
          <Scale size={22} strokeWidth={1.75} aria-hidden />
          Credits
          <ChevronRight size={18} className="ios-row-meta" aria-hidden />
        </Link>
      </div>
      <p className="ios-section-label">Counts</p>
      <div className="ios-group">
        <div className="ios-row">
          Exercises
          <span className="ios-row-meta mono">{inventory.app.exercises}</span>
        </div>
        <div className="ios-row">
          Planner-ready
          <span className="ios-row-meta mono">{inventory.app.fullDetail}</span>
        </div>
        <div className="ios-row">
          With showcase
          <span className="ios-row-meta mono">{inventory.app.showcase ?? inventory.app.fullDetail}</span>
        </div>
        <div className="ios-row">
          Muscles
          <span className="ios-row-meta mono">{inventory.app.muscles}</span>
        </div>
        <div className="ios-row">
          Equipment
          <span className="ios-row-meta mono">{inventory.app.equipment}</span>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 13, padding: '0 4px' }}>
        General fitness information, not medical advice. <Link to="/disclaimer">Health &amp; safety</Link> ·{' '}
        <Link to="/terms">Terms</Link> · <Link to="/privacy">Privacy</Link> · <Link to="/credits">Credits</Link>
      </p>
    </div>
  )
}
