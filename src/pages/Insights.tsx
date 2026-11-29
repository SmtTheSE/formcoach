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
import { Flame, GitBranch, LayoutGrid, Percent, PersonStanding, Play } from 'lucide-react'
import { labelOf, pct } from '../lib/format'
import type { AppData } from '../lib/types'

const tooltipStyle = {
  background: 'var(--bg-1)',
  border: '1px solid var(--line)',
  borderRadius: 8,
  color: 'var(--text)',
}

export function InsightsPage({ data }: { data: AppData }) {
  const ins = data.insights
  const catalogMix = Object.entries(ins.catalogByCategory).map(([key, catalog]) => ({
    name: labelOf(data, 'category', key),
    catalog,
    preview: ins.byCategory[key] ?? 0,
    catalogShare: catalog / ins.catalogCount,
    previewShare: (ins.byCategory[key] ?? 0) / ins.previewCount,
  }))
  const body = Object.entries(ins.byBodyPart).map(([key, n]) => ({
    name: labelOf(data, 'body_part', key),
    n,
  }))
  const equip = Object.entries(ins.byEquipment)
    .map(([key, n]) => ({ name: labelOf(data, 'equipment', key), n }))
    .sort((a, b) => b.n - a.n)
  const goals = Object.entries(ins.byGoal)
    .map(([key, n]) => ({ name: labelOf(data, 'goals', key), n }))
    .sort((a, b) => b.n - a.n)
  const muscles = ins.muscleCoverage.map((m) => ({
    name: m.name,
    primary: m.asPrimary,
    secondary: m.asSecondary,
  }))

  return (
    <div className="content">
      <div className="page-head">
        <h1 className="page-title">Insights</h1>
        <p className="page-sub">
          Figures are computed from the merged open catalog. Media counts are video, start/end loops, stills, and rows with no licensed visual.
        </p>
      </div>

      <div className="ios-stats">
        <div className="stat">
          <Play size={22} strokeWidth={1.75} aria-hidden />
          <div className="v">{ins.showcaseCount ?? ins.animations}</div>
          <div className="k">Showcase</div>
        </div>
        <div className="stat">
          <LayoutGrid size={22} strokeWidth={1.75} aria-hidden />
          <div className="v">{ins.catalogCount}</div>
          <div className="k">Catalog</div>
        </div>
        <div className="stat">
          <Percent size={22} strokeWidth={1.75} aria-hidden />
          <div className="v">{pct(ins.share)}</div>
          <div className="k">With media</div>
        </div>
        <div className="stat">
          <PersonStanding size={22} strokeWidth={1.75} aria-hidden />
          <div className="v">{ins.bodyweight}</div>
          <div className="k">Bodyweight</div>
        </div>
        <div className="stat">
          <Flame size={22} strokeWidth={1.75} aria-hidden />
          <div className="v">{ins.met.min}–{ins.met.max}</div>
          <div className="k">MET</div>
        </div>
        <div className="stat">
          <GitBranch size={22} strokeWidth={1.75} aria-hidden />
          <div className="v">{ins.relations.inside}/{ins.relations.total}</div>
          <div className="k">Links</div>
        </div>
      </div>

      <div className="stat-grid desktop-only">
        <div className="stat">
          <div className="k">With showcase</div>
          <div className="v">{ins.showcaseCount ?? ins.animations}</div>
        </div>
        <div className="stat">
          <div className="k">Video / loop / still</div>
          <div className="v">{ins.videos ?? 0}/{ins.imageLoops ?? 0}/{ins.stills ?? 0}</div>
        </div>
        <div className="stat">
          <div className="k">Catalog</div>
          <div className="v">{ins.catalogCount}</div>
        </div>
        <div className="stat">
          <div className="k">Share with media</div>
          <div className="v">{pct(ins.share)}</div>
        </div>
        <div className="stat">
          <div className="k">Planner-ready</div>
          <div className="v">{ins.fullCount ?? ins.previewCount}</div>
        </div>
        <div className="stat">
          <div className="k">Bodyweight</div>
          <div className="v">
            {ins.bodyweight}/{ins.previewCount}
          </div>
        </div>
        <div className="stat">
          <div className="k">MET range</div>
          <div className="v">
            {ins.met.min}–{ins.met.max}
          </div>
        </div>
        <div className="stat">
          <div className="k">Relations inside preview</div>
          <div className="v">
            {ins.relations.inside}/{ins.relations.total}
          </div>
        </div>
      </div>

      <div className="panel">
        <h2>Category mix: catalog vs preview</h2>
        <p className="muted">
          Stretching is {pct((ins.catalogByCategory.stretching ?? 0) / ins.catalogCount)} of the catalog but only{' '}
          {pct((ins.byCategory.stretching ?? 0) / ins.previewCount)} of the preview. Olympic and plyometrics have zero
          preview rows.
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
              <Bar dataKey="preview" name="With official RepDB footage" fill="#3ecf8e" radius={3} />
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
          never appear as a primary target, including hamstrings.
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
        <h2>Goal tags</h2>
        <p className="muted">An exercise can carry several goals. Hypertrophy is almost universal in this sample.</p>
        <div style={{ height: 240 }}>
          <ResponsiveContainer>
            <BarChart data={goals} layout="vertical" margin={{ left: 16 }}>
              <CartesianGrid stroke="var(--line)" horizontal={false} />
              <XAxis type="number" stroke="var(--muted)" fontSize={12} allowDecimals={false} />
              <YAxis type="category" dataKey="name" stroke="var(--muted)" fontSize={12} width={110} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="n" name="Exercises tagged" fill="#3d7ea6" radius={3} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="panel">
        <h2>Takeaways</h2>
        <ul>
          <li>
            The preview is <strong>{ins.previewCount} / {ins.catalogCount} = {pct(ins.share)}</strong> of the manifest.
          </li>
          <li>
            <strong>{ins.byCategory.strength ?? 0} / {ins.previewCount}</strong> rows are strength work. There is no
            advanced row, and Olympic plus plyometrics are missing entirely.
          </li>
          <li>
            Dumbbell ({ins.byEquipment.dumbbell ?? 0}) and bodyweight ({ins.bodyweight}) are the only equipment groups
            with more than three movements.
          </li>
          <li>
            Official relation edges almost all point outside the pack ({ins.relations.total - ins.relations.inside} of{' '}
            {ins.relations.total}).
          </li>
          <li>Quality notes: {ins.qualityNotes.join('; ')}.</li>
        </ul>
      </div>
    </div>
  )
}
