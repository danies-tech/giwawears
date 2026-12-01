import { useEffect, useState, type FormEvent } from 'react'
import { StoreHeader } from './layout/StoreHeader'
import { supabaseBrowser } from '../lib/supabase-browser'
import { authCallbackUrl, authNavigation, safeRedirect, useAuth } from '../lib/customer-auth'
import { PasswordField } from './PasswordField'
import '../styles/checkout.css'
import '../styles/account.css'

export function AuthPage({ mode }: { mode: 'login' | 'register' | 'forgot-password' | 'reset-password' }) {
  const { session, loading } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [redirect, setRedirect] = useState('/account')
  useEffect(() => { setRedirect(safeRedirect(new URLSearchParams(window.location.search).get('redirect'))) }, [])
  const title = { login: 'Welcome back.', register: 'Create your account.', 'forgot-password': 'Reset your password.', 'reset-password': 'Choose a new password.' }[mode]
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(''); setNotice(''); setBusy(true)
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') || '').trim()
    const password = String(form.get('password') || '')
    try {
      if (!supabaseBrowser) throw new Error('Customer login is not configured. Please contact GIWA.')
      if ((mode === 'register' || mode === 'reset-password') && password !== form.get('confirmPassword')) throw new Error('Passwords do not match.')
      if (mode === 'login') {
        const result = await supabaseBrowser.auth.signInWithPassword({ email, password })
        if (result.error) throw result.error
        authNavigation.assign(redirect)
      } else if (mode === 'register') {
        if (form.get('termsAccepted') !== 'on') throw new Error('Please acknowledge the Terms and Privacy disclosure to continue.')
        const response = await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fullName: String(form.get('fullName') || '').trim(), email, phoneNumber: String(form.get('phoneNumber') || '').trim(), password, confirmPassword: String(form.get('confirmPassword') || ''), termsAccepted: true, emailRedirectTo: authCallbackUrl(redirect) }) })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error || 'Unable to create your account.')
        if (result.session) {
          const restored = await supabaseBrowser.auth.setSession(result.session)
          if (restored.error) throw restored.error
          authNavigation.assign(redirect)
        } else setNotice('Account created. Check your email to confirm your account. Your confirmation link will bring you back to continue.')
      } else if (mode === 'forgot-password') {
        const result = await supabaseBrowser.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` })
        if (result.error) throw result.error
        setNotice('If an account exists for this email, you will receive a password reset link.')
      } else {
        if (!session) throw new Error('Your reset link has expired or is invalid. Request a new link.')
        const result = await supabaseBrowser.auth.updateUser({ password })
        if (result.error) throw result.error
        setNotice('Password updated. You can continue to your account.')
      }
    } catch (value) { setError(value instanceof Error ? value.message : 'Something went wrong. Please try again.') } finally { setBusy(false) }
  }
  return <div className="checkout-page"><StoreHeader /><main className="auth-layout"><aside className="auth-campaign" aria-label="GIWA campaign"><img src="/images/hero-campaign.png" alt="GIWA WEARS campaign collection" /><div><p className="checkout-overline">MADE TO BE REMEMBERED</p><h2>Wear your<br /><em>story.</em></h2><p>Considered pieces. A lasting identity.</p></div></aside><section className="auth-panel checkout-auth"><p className="checkout-overline">GIWA WEARS / ACCOUNT</p><h1>{title}</h1><p className="checkout-auth-copy">{mode === 'login' ? 'Sign in to revisit your orders, keep your delivery details close, and continue your GIWA story.' : mode === 'register' ? 'Make yourself at home. Create your account for a smoother checkout and a place for every order.' : mode === 'forgot-password' ? 'Enter your account email and we will send you a link to choose a new password.' : 'Choose a strong, unique password to keep your account secure.'}</p>{redirect === '/checkout' && <p className="checkout-auth-copy">Your bag is saved. Continue to checkout after signing in.</p>}<form className="checkout-form" onSubmit={submit}>
    {mode === 'register' && <><label>Full name<input name="fullName" autoComplete="name" required minLength={2} /></label><label>Phone number<input name="phoneNumber" type="tel" autoComplete="tel" required minLength={7} /></label></>}
    {mode !== 'reset-password' && <label>Email address<input name="email" type="email" autoComplete="email" required /></label>}
    {mode !== 'forgot-password' && <PasswordField autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'login' ? 1 : 8} />}
    {(mode === 'register' || mode === 'reset-password') && <PasswordField label="Confirm password" name="confirmPassword" />}
    {mode === 'register' && <><label className="account-checkbox"><input type="checkbox" name="termsAccepted" required aria-describedby="policy-disclosure" />I acknowledge the Terms and Privacy disclosure below.</label><p id="policy-disclosure" className="auth-disclosure">Your account uses your name, email, phone number and saved delivery details to support checkout and order management. Approved Terms and Privacy policy text is not yet available. This disclosure is not a substitute for those policies.</p></>}
    {mode === 'reset-password' && !loading && !session && <p role="alert">Open the reset link from your email, or request a new link below.</p>}
    {error && <p className="checkout-error" role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <button className="checkout-button" disabled={busy || (mode === 'reset-password' && (loading || !session))}>{busy ? 'Please wait...' : { login: 'Sign in', register: 'Create account', 'forgot-password': 'Send reset link', 'reset-password': 'Update password' }[mode]}</button>
  </form><nav className="account-links" aria-label="Account navigation"><a href={`/login?redirect=${encodeURIComponent(redirect)}`}>Sign in</a><a href={`/register?redirect=${encodeURIComponent(redirect)}`}>Create account</a><a href="/forgot-password">Forgot password?</a>{session && <a href="/account">My account</a>}</nav></section></main></div>
}
