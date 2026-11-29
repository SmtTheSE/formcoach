import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <div className="content">
      <div className="page-head">
        <h1 className="page-title">Page not found</h1>
        <p className="page-sub">That route is not part of FormCoach.</p>
      </div>
      <p>
        <Link to="/" className="btn btn-primary">
          Back to the library
        </Link>
      </p>
    </div>
  )
}
