import type { AppData } from '../lib/types'

export function AboutPage({ data }: { data: AppData }) {
  const { meta, insights } = data
  return (
    <div className="content">
      <div className="page-head">
        <h1 className="page-title">About</h1>
        <p className="page-sub">What FormCoach is, where its content comes from, and how the planner works.</p>
      </div>

      <div className="panel">
        <h2>FormCoach sketches</h2>
        <p>
          Every exercise is shown as a <strong>FormCoach sketch</strong>: an original figure animation generated in your
          browser from joint-angle key poses. Highlighted limbs show where the work happens. The sketches, muscle map,
          and app code are FormCoach&rsquo;s own work.
        </p>
        <p>
          Some exercises also offer an optional reference image or clip from an openly licensed project (CC0, CC BY, or
          CC BY-SA). Each is credited next to the media and on the <a href="#/credits">Credits</a> page.
        </p>
      </div>

      <div className="panel">
        <h2>What is loaded</h2>
        <p>
          The catalog merges open, commercial-use-compatible sources into <strong>{meta.catalogCount}</strong> unique
          exercises. <strong>{insights.fullCount ?? 0}</strong> are fully detailed (muscles and equipment) and
          planner-ready. No non-commercial dataset is used; the build fails if one appears.
        </p>
      </div>

      <div className="panel">
        <h2>How the planner works</h2>
        <p>
          The weekly planner is rule-based and uses every planner-ready row in the catalog (equipment and muscles
          present). Goal maps to a sets/reps prescription. Equipment presets filter the pool. Session length decides how
          many movements to place (3–6). Two or three days are full-body; four days are an upper/lower split; five or six
          follow push/pull/legs. It is general guidance, not personalised coaching or medical advice.
        </p>
      </div>
    </div>
  )
}
