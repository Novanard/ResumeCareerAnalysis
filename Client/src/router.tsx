import { createBrowserRouter } from 'react-router-dom'
import NotFoundPage from './pages/NotFoundPage'
import SharedProfilePage from './pages/SharedProfilePage'

// A direct visit to a shared profile never needs to initialize the Supabase client.
const sessionRoutes = () => import('./auth/SessionRoutes')

export const router = createBrowserRouter([
  { path: '/shared/:token', Component: SharedProfilePage },
  { path: '/shared/*', Component: SharedProfilePage },
  {
    lazy: { Component: async () => (await sessionRoutes()).SessionLayout },
    hydrateFallbackElement: <p className="app-loading">Loading...</p>,
    children: [
      { path: '/', lazy: { Component: async () => (await sessionRoutes()).HomeRedirect } },
      { path: '/login', lazy: { Component: async () => (await sessionRoutes()).LoginRoute } },
      {
        lazy: { Component: async () => (await import('./auth/ProtectedRoute')).default },
        children: [
          { path: '/upload', lazy: { Component: async () => (await import('./pages/ResumeUploadPage')).default } },
          { path: '/profile', lazy: { Component: async () => (await import('./pages/CandidateProfilePage')).default } },
        ],
      },
    ],
  },
  { path: '*', Component: NotFoundPage },
])
