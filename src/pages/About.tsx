import type { AppData } from '../lib/types'

export function AboutPage({ data }: { data: AppData }) {
  const { meta, insights } = data
  return (
    <div className="content">
      <div className="page-head">
        <h1 className="page-title">About</h1>
        <p className="page-sub">Credit, licence, and how the planner is scoped.</p>
      </div>

      <div className="panel">
        <h2>Dataset credit and licence</h2>
        <p>
          <strong>Exercise data &amp; images: RepDB (https://repdb.co)</strong>
        </p>
        <p>
          The pack is licensed{' '}
          <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noreferrer">
            CC BY-NC 4.0
          </a>
          . Share and adapt it for personal, research, and non-commercial work, with that credit. Commercial use is not
          allowed under this licence; see the paid tiers at{' '}
          <a href="https://repdb.co" target="_blank" rel="noreferrer">
            repdb.co
          </a>
          .
        </p>
        <p>
          This site is a non-commercial demonstration. FormCoach source is MIT; RepDB data and artwork remain CC BY-NC
          4.0 and are not covered by the MIT grant.
        </p>
      </div>

      <div className="panel">
        <h2>What is loaded</h2>
        <p>
          The app merges several open catalogs: <strong>{meta.catalogCount}</strong> unique exercises, of which{' '}
          <strong>{insights.showcaseCount ?? meta.previewCount}</strong> have a licensed showcase (
          {((insights.share) * 100).toFixed(1)}%) and <strong>{insights.fullCount ?? meta.previewCount}</strong> are
          planner-ready. See the <a href="#/credits">Credits</a> page for sources and licences. The original RepDB
          Kaggle pack is still included:{' '}
          <a href={meta.datasetUrl} target="_blank" rel="noreferrer">
            {meta.kaggleDataset}
          </a>
          .
        </p>
        <p>
          Exploratory analysis and the similarity ranking are documented in the public Kaggle notebook:{' '}
          <a href={meta.kaggleNotebook} target="_blank" rel="noreferrer">
            {meta.kaggleNotebook}
          </a>
          .
        </p>
      </div>

      <div className="panel">
        <h2>How the planner works</h2>
        <p>
          The weekly planner is rule-based and uses every planner-ready row in the merged catalog (equipment and muscles present). Rows that still lack those fields are not programmed. Goal maps to a sets/reps
          prescription. Equipment presets filter the pool. Session length decides how many movements to place (3–6).
          Two or three days are full-body; four days are an upper/lower split; five or six follow push/pull/legs. It is
          not personalised coaching.
        </p>
      </div>

      <div className="panel">
        <h2>Source</h2>
        <p>
          Static Vite + React + TypeScript, deployed to GitHub Pages from{' '}
          <a href="https://github.com/SmtTheSE/formcoach" target="_blank" rel="noreferrer">
            github.com/SmtTheSE/formcoach
          </a>
          . Motion clips are official H.264 exports, or a high-quality 960px transcode of the official animated WebP
          when that set fits the repository budget. Original artwork remains the property of RepDB under CC BY-NC 4.0.
        </p>
      </div>
    </div>
  )
}
