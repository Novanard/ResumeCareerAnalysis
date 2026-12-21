import { useEffect, useState } from 'react'
import { matchPath, Navigate, Outlet, useLocation, useOutletContext, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import LoginPage from '../pages/LoginPage'

export function SessionLayout() {
  const [accessToken, setAccessToken] = useState<string | null | undefined>(
    supabase ? undefined : null,
  )

  useEffect(() => {
    if (!supabase) return

    // A newer auth event takes precedence over a pending initial session read.
    let restoring = true
    supabase.auth.getSession().then(({ data }) => {
      if (restoring) setAccessToken(data.session?.access_token ?? null)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      restoring = false
      setAccessToken(session?.access_token ?? null)
    })
    return () => {
      restoring = false
      data.subscription.unsubscribe()
    }
  }, [])

  if (accessToken === undefined) return <p className="app-loading">Loading...</p>
  return <Outlet context={accessToken} />
}

export function HomeRedirect() {
  const [params] = useSearchParams()
  return <Navigate replace to={params.get('page') === 'profile' ? '/profile' : '/upload'} />
}

export function LoginRoute() {
  const accessToken = useOutletContext<string | null>()
  const { state } = useLocation()
  const wantsProfile = typeof state?.from === 'string' && matchPath('/profile', state.from)
  if (accessToken) return <Navigate replace to={wantsProfile ? '/profile' : '/upload'} />

  // Keep the original site-root callback for upload and only allow known return paths.
  return <LoginPage returnPath={wantsProfile ? '/profile' : '/'} />
}
