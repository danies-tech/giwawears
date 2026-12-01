import { useEffect, useState } from 'react'
import { supabaseBrowser } from '../lib/supabase-browser'
import { authNavigation, safeRedirect } from '../lib/customer-auth'
import { StoreHeader } from './layout/StoreHeader'
import '../styles/checkout.css'
import '../styles/account.css'

export function AuthCallback() {
  const [error, setError] = useState('')
  const [redirect, setRedirect] = useState('/account')
  useEffect(() => {
    let active = true
    const query = new URLSearchParams(window.location.search)
    const hash = new URLSearchParams(window.location.hash.slice(1))
    const destination = safeRedirect(query.get('redirect'))
    setRedirect(destination)
    async function restore() {
      try {
        if (query.has('error') || hash.has('error') || query.has('error_description') || hash.has('error_description')) throw new Error('This confirmation link is invalid or has expired. Please sign in or request a new link.')
        if (!supabaseBrowser) throw new Error('Customer login is not configured. Please contact GIWA.')
        // getSession waits for the browser SDK to finish processing the email URL.
        const { data, error } = await supabaseBrowser.auth.getSession()
        if (error) throw error
        if (!data.session) throw new Error('We could not restore your session. Please sign in to continue, or request a new confirmation email.')
        if (active) authNavigation.replace(destination)
      } catch (value) { if (active) setError(value instanceof Error ? value.message : 'Unable to confirm your account. Please sign in again.') }
    }
    void restore()
    return () => { active = false }
  }, [])
  return <div className="checkout-page"><StoreHeader /><main className="checkout-main account-main"><section className="checkout-card"><h1>Confirming your account.</h1>{error ? <><p className="checkout-error" role="alert">{error}</p><a href={`/login?redirect=${encodeURIComponent(redirect)}`}>Sign in to continue</a></> : <p role="status">Restoring your secure session...</p>}</section></main></div>
}
