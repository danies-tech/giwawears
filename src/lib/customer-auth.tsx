import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabaseBrowser } from './supabase-browser'

export function safeRedirect(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || /[\\\s]/.test(value)) return '/account'
  try {
    const url = new URL(value, 'https://giwa.invalid')
    const path = decodeURIComponent(url.pathname).replace(/\/$/, '')
    if (url.origin !== 'https://giwa.invalid' || /[\\\s%]/.test(path) || path.startsWith('//')) return '/account'
    return ['/login', '/register', '/forgot-password', '/reset-password', '/auth/callback'].includes(path) ? '/account' : value
  } catch { return '/account' }
}

export function authCallbackUrl(redirect: string) { return `${window.location.origin}/auth/callback?redirect=${encodeURIComponent(safeRedirect(redirect))}` }
export const authNavigation = {
  assign: (path: string) => window.location.assign(path),
  replace: (path: string) => window.location.replace(path),
}

const AuthContext = createContext<{ session: Session | null; loading: boolean }>({ session: null, loading: true })
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ session: Session | null; loading: boolean }>({ session: null, loading: true })
  useEffect(() => {
    if (!supabaseBrowser) { setState({ session: null, loading: false }); return }
    let active = true
    let eventReceived = false
    const { data } = supabaseBrowser.auth.onAuthStateChange((_event, session) => {
      eventReceived = true
      if (active) setState({ session, loading: false })
    })
    supabaseBrowser.auth.getSession().then(({ data }) => {
      if (active && !eventReceived) setState({ session: data.session, loading: false })
    }).catch(() => { if (active && !eventReceived) setState({ session: null, loading: false }) })
    return () => { active = false; data.subscription.unsubscribe() }
  }, [])
  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>
}
export function useAuth() { return useContext(AuthContext) }
export function LoginGate({ redirect }: { redirect: string }) {
  useEffect(() => { authNavigation.replace(`/login?redirect=${encodeURIComponent(safeRedirect(redirect))}`) }, [redirect])
  return <p role="status">Taking you to sign in...</p>
}

export async function authHeaders(): Promise<Record<string, string>> {
  const result = await supabaseBrowser?.auth.getSession()
  if (result?.error) throw result.error
  const token = result?.data.session?.access_token
  if (!token) throw new Error('Please sign in to continue.')
  return { Authorization: `Bearer ${token}` }
}
