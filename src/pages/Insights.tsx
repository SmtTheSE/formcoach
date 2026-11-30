import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ClipboardList, Image, LayoutGrid, PencilLine, Percent, PersonStanding } from 'lucide-react'
import { useMemo } from 'react'
import { isFull } from '../lib/assets'
import { labelOf, pct } from '../lib/format'
import { hasDemoVideo, hasStudioRender } from '../lib/assets'
import type { AppData } from '../lib/types'

const tooltipStyle = {
  background: 'var(--bg-1)',
  border: '1px solid var(--line)',
  borderRadius: 8,
  color: 'var(--text)',
}

export function InsightsPage({ data }: { data: AppData }) {
  const ins = data.insights
  const full = ins.fullCount ?? data.exercises.filter(isFull).length
  const reference = ins.showcaseCount ?? 0
  const plannerByCategory = useMemo(() => {
    const out: Record<string, number> = {}
    for (const e of data.exercises) if (isFull(e)) out[e.category] = (out[e.category] ?? 0) + 1
    return out
  }, [data.exercises])
  const demos = useMemo(() => {
    let studio = 0
    let video = 0
    let similar = 0
    let same = 0
    let map = 0
    let none = 0
    for (const e of data.exercises) {
      if (!isFull(e)) continue
      if (hasStudioRender(e)) studio += 1
      else if (hasDemoVideo(e)) video += 1
      else if (e.demo?.reason === 'muscle') same += 1
      else if (e.demo) similar += 1
      else if (e.primaryMuscles?.length) map += 1
      else none += 1
    }
    return [
      { name: 'Studio render', n: studio },
      { name: 'Video', n: video },
      { name: 'Similar demo', n: similar },
      { name: 'Same-muscles demo', n: same },
      { name: 'Muscle map', n: map },
      { name: 'None yet', n: none },
    ]
  }, [data.exercises])
  const studioCount = demos[0]!.n
  const catalogMix = Object.entries(ins.catalogByCategory).map(([key, catalog]) => ({
    name: labelOf(data, 'category', key),
    catalog,
    planner: plannerByCategory[key] ?? 0,
  }))
  const body = Object.entries(ins.byBodyPart).map(([key, n]) => ({
    name: labelOf(data, 'body_part', key),
    n,
  }))
  const equip = Object.entries(ins.byEquipment)
    .map(([key, n]) => ({ name: labelOf(data, 'equipment', key), n }))
    .sort((a, b) => b.n - a.n)
  const muscles = ins.muscleCoverage.map((m) => ({
    name: m.name,
    primary: m.asPrimary,
    secondary: m.asSecondary,
  }))
  const topEquip = equip.slice(0, 3)

  return (
    <div className="content">
      <div className="page-head">
        <h1 className="page-title">Insights</h1>
        <p className="page-sub">
          Figures are computed from the merged open catalog. Every exercise shows a studio render, a video, or a labelled
          similar or same-muscles demo; reference media is an optional extra.
        </p>
      </div>

      <div className="ios-stats">
        <div className="stat">
          <LayoutGrid size={22} strokeWidth={1.75} aria-hidden />
          <div className="v">{ins.catalogCount}</div>
          <div className="k">Catalog</div>
        </div>
        <div className="stat">
          <ClipboardList size={22} strokeWidth={1.75} aria-hidden />
          <div className="v">{full}</div>
          <div className="k">Planner-ready</div>
        </div>
        <div className="stat">
          <PencilLine size={22} strokeWidth={1.75} aria-hidden />
          <div className="v">{studioCount}</div>
          <div className="k">Studio demos</div>
        </div>
        <div className="stat">
          <Image size={22} strokeWidth={1.75} aria-hidden />
          <div className="v">{reference}</div>
          <div className="k">Reference</div>
        </div>
        <div className="stat">
          <PersonStanding size={22} strokeWidth={1.75} aria-hidden />
          <div className="v">{ins.bodyweight}</div>
          <div className="k">Bodyweight</div>
        </div>
        <div className="stat">
          <Percent size={22} strokeWidth={1.75} aria-hidden />
          <div className="v">{pct(full / Math.max(ins.catalogCount, 1))}</div>
          <div className="k">Detailed</div>
        </div>
      </div>

      <div className="stat-grid desktop-only">
        <div className="stat">
          <div className="k">Catalog</div>
          <div className="v">{ins.catalogCount}</div>
        </div>
        <div className="stat">
          <div className="k">Planner-ready</div>
          <div className="v">{full}</div>
        </div>
        <div className="stat">
          <div className="k">Studio demonstrations</div>
          <div className="v">{studioCount}</div>
        </div>
        <div className="stat">
          <div className="k">Reference video / loop / still</div>
          <div className="v">{ins.videos ?? 0}/{ins.imageLoops ?? 0}/{ins.stills ?? 0}</div>
        </div>
        <div className="stat">
          <div className="k">Bodyweight</div>
          <div className="v">{ins.bodyweight}</div>
        </div>
        <div className="stat">
          <div className="k">Unilateral</div>
          <div className="v">{ins.unilateral}</div>
        </div>
      </div>

      <div className="panel">
        <h2>Category mix: catalog vs planner-ready</h2>
        <p className="muted">
          {pct(full / Math.max(ins.catalogCount, 1))} of the catalog has muscles and equipment, so the planner can program it.
        </p>
        <div style={{ height: 280 }}>
          <ResponsiveContainer>
            <BarChart data={catalogMix} barGap={4}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="name" stroke="var(--muted)" fontSize={12} />
              <YAxis stroke="var(--muted)" fontSize={12} allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend />
              <Bar dataKey="catalog" name="Catalog" fill="#3d7ea6" radius={3} />
              <Bar dataKey="planner" name="Planner-ready" fill="#3ecf8e" radius={3} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="panel">
        <h2>Demonstrations (planner-ready exercises)</h2>
        <p className="muted">Realistic CC0 studio renders first, then real exercise videos, otherwise a muscle map of the working muscles.</p>
        <div style={{ height: 180 }}>
          <ResponsiveContainer>
            <BarChart data={demos} layout="vertical" margin={{ left: 16 }}>
              <CartesianGrid stroke="var(--line)" horizontal={false} />
              <XAxis type="number" stroke="var(--muted)" fontSize={12} allowDecimals={false} />
              <YAxis type="category" dataKey="name" stroke="var(--muted)" fontSize={11} width={130} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="n" name="Exercises" fill="#3ecf8e" radius={3} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="panel">
        <h2>Body part and equipment</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
          <div style={{ height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={body} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid stroke="var(--line)" horizontal={false} />
                <XAxis type="number" stroke="var(--muted)" fontSize={12} allowDecimals={false} />
                <YAxis type="category" dataKey="name" stroke="var(--muted)" fontSize={12} width={90} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="n" name="Exercises" fill="#3ecf8e" radius={3} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div style={{ height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={equip} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid stroke="var(--line)" horizontal={false} />
                <XAxis type="number" stroke="var(--muted)" fontSize={12} allowDecimals={false} />
                <YAxis type="category" dataKey="name" stroke="var(--muted)" fontSize={11} width={110} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="n" name="Exercises" fill="#e6b84c" radius={3} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="panel">
        <h2>Muscle coverage</h2>
        <p className="muted">
          {ins.muscleCoverage.filter((m) => m.asPrimary === 0).length} of {ins.muscleCoverage.length} lookup muscles
          never appear as a primary target.
        </p>
        <div style={{ height: 520 }}>
          <ResponsiveContainer>
            <BarChart data={muscles} layout="vertical" margin={{ left: 8 }}>
              <CartesianGrid stroke="var(--line)" horizontal={false} />
              <XAxis type="number" stroke="var(--muted)" fontSize={12} allowDecimals={false} />
              <YAxis type="category" dataKey="name" stroke="var(--muted)" fontSize={11} width={130} />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend />
              <Bar dataKey="primary" name="Primary" stackId="m" fill="#3ecf8e" />
              <Bar dataKey="secondary" name="Secondary" stackId="m" fill="#c4a574" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="panel">
        <h2>Takeaways</h2>
        <ul>
          <li>
            <strong>{full} / {ins.catalogCount}</strong> exercises are planner-ready; the rest are name-and-text rows.
          </li>
          <li>
            The most common equipment groups are{' '}
            {topEquip.map((e, i) => (
              <span key={e.name}>
                {i > 0 && (i === topEquip.length - 1 ? ' and ' : ', ')}
                {e.name.toLowerCase()} ({e.n})
              </span>
            ))}
            .
          </li>
          <li>
            {reference} rows also link an optional, openly licensed reference image or clip.
          </li>
          <li>Quality notes: {ins.qualityNotes.join('; ')}.</li>
        </ul>
      </div>
    </div>
  )
}
