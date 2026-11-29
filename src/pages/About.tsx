import { Link } from 'react-router-dom'
import type { AppData } from '../lib/types'

export function AboutPage({ data }: { data: AppData }) {
  const { meta, insights } = data
  return (
    <div className="content">
      <div className="page-head">
        <h1 className="page-title">About</h1>
        <p className="page-sub">What SokKyaMal is, where its content comes from, and how the planner works.</p>
      </div>

      <div className="panel">
        <h2>Exercise demonstrations</h2>
        <p>
          Where available, exercises are shown with realistic <strong>studio renders</strong> from Open Exercise
          Illustrations (CC0). Every other exercise is demonstrated by a matching <strong>3D studio mannequin</strong>
          animated in your browser from SokKyaMal&rsquo;s own key poses, with the working muscles highlighted in red. The
          mannequin bodies are Quaternius&rsquo;s CC0 base characters; the poses, motion, grips, equipment and muscle mapping
          are SokKyaMal&rsquo;s own. Without WebGL, a 2D SokKyaMal sketch is shown instead.
        </p>
        <p>
          Some exercises also offer an optional reference image or clip from an openly licensed project (CC0, CC BY, or
          CC BY-SA). Each is credited next to the media and on the <Link to="/credits">Credits</Link> page.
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
