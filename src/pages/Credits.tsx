import type { AppData } from '../lib/types'

export function CreditsPage({ data }: { data: AppData }) {
  const cov = data.meta.coverage
  const ins = data.insights
  return (
    <div className="content">
      <div className="page-head">
        <h1 className="page-title">Credits & licences</h1>
        <p className="page-sub">
          FormCoach merges only free, openly licensed sources that allow use in a public repository and on GitHub Pages.
          Nothing here is paid. Each exercise row keeps its source and licence fields.
        </p>
      </div>

      {cov && (
        <div className="stat-grid" style={{ marginBottom: 20 }}>
          <div className="stat">
            <div className="k">Exercises</div>
            <div className="v">{cov.total}</div>
          </div>
          <div className="stat">
            <div className="k">With showcase</div>
            <div className="v">{cov.showcase}</div>
          </div>
          <div className="stat">
            <div className="k">Video / loop / still</div>
            <div className="v">
              {cov.video} / {cov.imageLoop} / {cov.image}
            </div>
          </div>
          <div className="stat">
            <div className="k">No media</div>
            <div className="v">{cov.none}</div>
          </div>
        </div>
      )}

      <div className="panel">
        <h2>Sources we use</h2>
        <dl>
          <div className="meta-row">
            <dt>
              <a href="https://repdb.co" target="_blank" rel="noreferrer">
                RepDB
              </a>
            </dt>
            <dd>
              708 catalog names and 30 official animated clips.{' '}
              <a href="https://creativecommons.org/licenses/by-nc/4.0/" target="_blank" rel="noreferrer">
                CC BY-NC 4.0
              </a>
              . Non-commercial only. Footage is stored in this repo.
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
              Start and end illustrations, loaded from jsDelivr.{' '}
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
              AI-generated start/end WebP frames, loaded from jsDelivr.{' '}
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
        <h2>Sources we do not use</h2>
        <p>
          <strong>ExerciseDB</strong> (AscendAPI) forbids caching, bulk download, and redistribution of its media — see
          its{' '}
          <a href="https://edb-docs.up.railway.app/docs/api-terms-of-use" target="_blank" rel="noreferrer">
            API Terms of Use
          </a>
          . Paid RepDB packs are also out of scope. Kaggle copies of unclear provenance were skipped.
        </p>
      </div>

      <div className="panel">
        <h2>This application</h2>
        <p>
          FormCoach source code is MIT. The merged JSON in <span className="mono">public/data/app-data.json</span> is a
          combination of the licences above; CC BY-NC RepDB footage cannot be used commercially, and CC BY-SA media must
          be attributed and shared alike if adapted. Generated {data.meta.generatedAt}. Coverage in this build:{' '}
          {ins.showcaseCount ?? cov?.showcase} of {ins.catalogCount} rows have a visual.
        </p>
      </div>
    </div>
  )
}
