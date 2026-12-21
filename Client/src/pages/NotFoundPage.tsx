import { Link } from 'react-router-dom'

export default function NotFoundPage() {
  return (
    <main className="connection-error">
      <h1>404 — Page not found</h1>
      <Link className="header-link" to="/">Go home</Link>
    </main>
  )
}
