import type { AppData } from '../lib/types'

export function AboutPage({ data }: { data: AppData }) {
  const { meta, insights } = data
  return (
    <div className="content">
      <p className="page-kicker">About</p>
      <h1 className="page-title">About FormCoach</h1>
      <p className="page-lead">
        A static, non-commercial showcase: browse the official RepDB preview animations, inspect coverage gaps, and
        build a transparent weekly plan. Built by Sitt Min Thar as a portfolio project.
      </p>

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
          . You may share and adapt it for personal, research, and non-commercial work. You must give that credit. You
          may not use the material for commercial purposes. For commercial use, see the paid tiers at{' '}
          <a href="https://repdb.co" target="_blank" rel="noreferrer">
            repdb.co
          </a>
          .
        </p>
        <p>
          This website is a non-commercial demonstration. The FormCoach source code is available under the MIT licence;
          the RepDB data and artwork remain CC BY-NC 4.0 and are not covered by the MIT grant.
        </p>
      </div>

      <div className="panel">
        <h2>What this preview is</h2>
        <p>
          This app uses the Kaggle dataset{' '}
          <a href={meta.datasetUrl} target="_blank" rel="noreferrer">
            {meta.kaggleDataset}
          </a>
          : a <strong>{meta.previewCount}-exercise preview</strong> of a{' '}
          <strong>{meta.catalogCount}-exercise catalog</strong> ({((insights.share) * 100).toFixed(1)}% of the
          manifest), with male and female stills and motion clips, plus English, German, Spanish, and French text.
        </p>
        <p>
          The exploratory analysis and the similarity ranking that powers the “similar exercises” list are documented
          in the public Kaggle notebook:
        </p>
        <p>
          <a href={meta.kaggleNotebook} target="_blank" rel="noreferrer">
            {meta.kaggleNotebook}
          </a>
        </p>
      </div>

      <div className="panel">
        <h2>How the planner works</h2>
        <p>
          The weekly planner is rule-based. Goal maps to a sets/reps prescription. Equipment presets filter the pool.
          Session length decides how many movements to place (3–6). Two or three days are full-body; four days are an
          upper/lower split; five or six follow push/pull/legs. The planner will not place a movement whose pattern is
          outside that day’s split until the allowed pool is exhausted. It is not personalised coaching.
        </p>
      </div>

      <div className="panel">
        <h2>Source</h2>
        <p>
          The app is a static Vite + React + TypeScript site, deployed to GitHub Pages from{' '}
          <a href="https://github.com/SmtTheSE/formcoach" target="_blank" rel="noreferrer">
            github.com/SmtTheSE/formcoach
          </a>
          . Animations were recompressed for the web (320px, fewer frames) so the repository stays reasonably small.
          Original artwork remains the property of RepDB under CC BY-NC 4.0.
        </p>
      </div>
    </div>
  )
}
