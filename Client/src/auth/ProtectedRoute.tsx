import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom'
import { signOut } from '../lib/supabase'
import { verifyBackendSession } from '../services/api'

export default function ProtectedRoute() {
  const accessToken = useOutletContext<string | null>()
  const { pathname } = useLocation()
  if (!accessToken) return <Navigate replace to="/login" state={{ from: pathname }} />

  // Token changes discard both the verification result and any mounted private data.
  return <VerifiedSession key={accessToken} accessToken={accessToken} />
}

function VerifiedSession({ accessToken }: { accessToken: string }) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<'verified' | { error: string } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    verifyBackendSession(accessToken, controller.signal)
      .then(() => {
        if (!controller.signal.aborted) setResult('verified')
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ error: error instanceof Error ? error.message : 'Unable to verify the session.' })
        }
      })
    return () => controller.abort()
  }, [accessToken, attempt])

  if (!result) return <p className="app-loading">Verifying your session...</p>
  if (result === 'verified') return <Outlet context={accessToken} />

  function retry() {
    setResult(null)
    setAttempt(value => value + 1)
  }

  return (
    <main className="connection-error" role="alert">
      <h1>Unable to connect to the API</h1>
      <p>{result.error}</p>
      <div className="connection-error-actions">
        <button className="primary-button" type="button" onClick={retry}>Try again</button>
        <button className="header-link" type="button" onClick={signOut}>Sign out</button>
      </div>
    </main>
  )
}
