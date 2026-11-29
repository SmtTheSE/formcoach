import type { AppData } from '../lib/types'

export function CreditsPage({ data }: { data: AppData }) {
  const cov = data.meta.coverage
  const ins = data.insights
  return (
    <div className="content">
      <div className="page-head">
        <h1 className="page-title">Credits & licences</h1>
        <p className="page-sub">
          SokKyaMal sketches and the muscle map are original work. Exercise text and optional reference media come only
          from openly licensed sources that allow commercial use. Each exercise row keeps its source and licence fields.
        </p>
      </div>

      {cov && (
        <div className="stat-grid" style={{ marginBottom: 20 }}>
          <div className="stat">
            <div className="k">Exercises</div>
            <div className="v">{cov.total}</div>
          </div>
          <div className="stat">
            <div className="k">SokKyaMal sketches</div>
            <div className="v">{cov.total}</div>
          </div>
          <div className="stat">
            <div className="k">Reference video / loop / still</div>
            <div className="v">
              {cov.video} / {cov.imageLoop} / {cov.image}
            </div>
          </div>
          <div className="stat">
            <div className="k">Planner-ready</div>
            <div className="v">{cov.plannerReady}</div>
          </div>
        </div>
      )}

      <div className="panel">
        <h2>Sources we use</h2>
        <dl>
          <div className="meta-row">
            <dt>
              <a href="https://quaternius.com/packs/universalbasecharacters.html" target="_blank" rel="noreferrer">
                Quaternius
              </a>
            </dt>
            <dd>
              3D human models (Universal Base Characters, Standard edition).{' '}
              <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noreferrer">
                CC0 1.0
              </a>
              . Posed and animated by SokKyaMal.
            </dd>
          </div>
          <div className="meta-row">
            <dt>SokKyaMal</dt>
            <dd>
              Sketch animations, muscle map, and application code. Original work, generated in the browser from
              joint-angle key poses; not traced from any third-party footage.
            </dd>
          </div>
          <div className="meta-row">
            <dt>
              <a href="https://github.com/yuhonas/free-exercise-db" target="_blank" rel="noreferrer">
                free-exercise-db
              </a>
            </dt>
            <dd>
              Exercise text (names, muscles, equipment, level, instructions).{' '}
              <a href="https://unlicense.org/" target="_blank" rel="noreferrer">
                Unlicense
              </a>
              . Photographs in that repo are <strong>not</strong> used: the maintainer has said their origin is unknown (
              <a href="https://github.com/yuhonas/free-exercise-db/issues/2" target="_blank" rel="noreferrer">
                issue #2
              </a>
              ).
            </dd>
          </div>
          <div className="meta-row">
            <dt>
              <a href="https://github.com/everkinetic/data" target="_blank" rel="noreferrer">
                Everkinetic
              </a>
            </dt>
            <dd>
              Exercise text and metadata (its illustrations are not currently shown).{' '}
              <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
                CC BY-SA 4.0
              </a>
              . Credit: Everkinetic (Greg Priday). ShareAlike applies to adaptations of the artwork. This app displays
              the originals and may crossfade the two frames in the browser (no derived file is shipped).
            </dd>
          </div>
          <div className="meta-row">
            <dt>
              <a href="https://github.com/hitmanrepo/open-exercise-illustrations" target="_blank" rel="noreferrer">
                Open Exercise Illustrations
              </a>
            </dt>
            <dd>
              AI-generated start/end studio renders, self-hosted as resized WebP copies.{' '}
              <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noreferrer">
                CC0 1.0
              </a>
              . Not coaching or medical advice.
            </dd>
          </div>
          <div className="meta-row">
            <dt>
              <a href="https://wger.de" target="_blank" rel="noreferrer">
                wger Workout Manager
              </a>
            </dt>
            <dd>
              Public{' '}
              <a href="https://wger.de/api/v2/" target="_blank" rel="noreferrer">
                REST API
              </a>
              . Text, images, and videos are licensed per item (typically{' '}
              <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
                CC BY-SA 4.0
              </a>
              , also CC BY-SA 3.0, CC BY 4.0, or CC0). Media is hotlinked from wger.de, not copied into this repo. Author
              and licence stay on each row. ShareAlike applies to adaptations of those items.
            </dd>
          </div>
        </dl>
      </div>

      <div className="panel">
        <h2>Wikimedia Commons (hand-approved)</h2>
        <p>
          A scraper (<span className="mono">scripts/fetch-wikimedia.py</span>) searches{' '}
          <a href="https://commons.wikimedia.org" target="_blank" rel="noreferrer">
            Wikimedia Commons
          </a>{' '}
          for exercise photos licensed CC0, public domain, CC BY or CC BY-SA, and drops anything non-commercial or
          no-derivatives. Only files approved by hand are added; each keeps its author and licence, shown with the image.
        </p>
      </div>

      <div className="panel">
        <h2>Sources we do not use</h2>
        <p>
          <strong>ExerciseDB</strong> (AscendAPI) forbids caching, bulk download, and redistribution of its media — see
          its{' '}
          <a href="https://edb-docs.up.railway.app/docs/api-terms-of-use" target="_blank" rel="noreferrer">
            API Terms of Use
          </a>
          . Non-commercial (NC) datasets are excluded, and the catalog build refuses to write if any row carries an NC
          licence. Kaggle copies of unclear provenance were skipped.
        </p>
      </div>

      <div className="panel">
        <h2>This application</h2>
        <p>
          The merged JSON in <span className="mono">public/data/app-data.json</span> combines the licences above, all of
          which permit commercial use. CC BY and CC BY-SA items must keep their attribution, and CC BY-SA items must be
          shared alike if adapted. Generated {data.meta.generatedAt}. {ins.catalogCount} exercises, each with a SokKyaMal
          sketch.
        </p>
      </div>
    </div>
  )
}
