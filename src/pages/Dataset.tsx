import { pct } from '../lib/format'
import type { AppData } from '../lib/types'

function fmtBytes(n?: number): string {
  if (n == null) return '—'
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1e6).toFixed(2)} MB`
}

export function DatasetPage({ data }: { data: AppData }) {
  const inv = data.inventory
  const ins = data.insights
  return (
    <div className="content">
      <div className="page-head">
        <h1 className="page-title">Dataset</h1>
        <p className="page-sub">
          Loaded rows vs each open source after merge. Licence and media coverage are listed per source.
        </p>
      </div>

      <div className="stat-grid">
        <div className="stat">
          <div className="k">Catalog rows in app</div>
          <div className="v">{inv.app.exercises}</div>
        </div>
        <div className="stat">
          <div className="k">Fully described</div>
          <div className="v">{inv.app.fullDetail}</div>
        </div>
        <div className="stat">
          <div className="k">Manifest only</div>
          <div className="v">{inv.app.manifestOnly}</div>
        </div>
        <div className="stat">
          <div className="k">Muscles</div>
          <div className="v">{inv.app.muscles}</div>
        </div>
        <div className="stat">
          <div className="k">Equipment</div>
          <div className="v">{inv.app.equipment}</div>
        </div>
        <div className="stat">
          <div className="k">Integrity checks</div>
          <div className="v">{inv.checks.filter((c) => c.ok).length}/{inv.checks.length}</div>
        </div>
      </div>

      <div className="panel">
        <h2>Integrity</h2>
        <div className="table-wrap" style={{ maxHeight: 'none' }}>
          <table className="data">
            <thead>
              <tr>
                <th>Check</th>
                <th>Expected</th>
                <th>Actual</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              {inv.checks.map((c) => (
                <tr key={c.name}>
                  <td>{c.name}</td>
                  <td className="mono">{stringify(c.expected)}</td>
                  <td className="mono">{stringify(c.actual)}</td>
                  <td className={c.ok ? 'check-ok' : 'check-fail'}>{c.ok ? 'Match' : 'Mismatch'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted" style={{ marginBottom: 0, marginTop: 10 }}>
          Overall: {inv.allChecksPassed ? 'all checks passed' : 'one or more checks failed'}. Share of catalog with form footage:{' '}
          {ins.previewCount}/{ins.catalogCount} = {pct(ins.share)}.
        </p>
      </div>

      <div className="panel">
        <h2>Files in the raw download</h2>
        <div className="table-wrap" style={{ maxHeight: 'none' }}>
          <table className="data">
            <thead>
              <tr>
                <th>Path</th>
                <th>Kind</th>
                <th>Rows / files</th>
                <th>In app</th>
                <th>Size</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {inv.sourceFiles.map((f) => (
                <tr key={f.path}>
                  <td className="mono">{f.path}</td>
                  <td>{f.kind.replaceAll('_', ' ')}</td>
                  <td className="mono">{f.rows ?? f.files ?? '—'}</td>
                  <td className="mono">{f.inApp ?? (f.shipped === false ? 'not loaded as rows' : '—')}</td>
                  <td className="mono">{fmtBytes(f.bytes)}</td>
                  <td>
                    {f.match === true && <span className="check-ok">Counts match</span>}
                    {f.match === false && <span className="check-fail">Count mismatch</span>}
                    {f.shipped === false && (f.note ?? 'Present in the download, not packaged as app rows')}
                    {f.shipped === true && (f.note ?? 'Shipped')}
                    {f.shippedAs ? f.shippedAs : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {inv.video && (
        <div className="panel">
          <h2>Motion clips in this build</h2>
          <p className="muted" style={{ marginTop: 0 }}>
            {inv.video.files} files, {fmtBytes(inv.video.bytes)}, {inv.video.resolution}px. {inv.video.source}.
            Official animated WebP sources are 960×960 (~215 MB) and official MP4 exports are 512×512 (~6 MB).
            GIFs in <span className="mono">exports/</span> are the same 512px resolution at ~171 MB and were not shipped.
          </p>
        </div>
      )}
    </div>
  )
}

function stringify(v: unknown): string {
  if (v == null) return '—'
  if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return String(v)
  return JSON.stringify(v)
}
