import { useState, type FormEvent } from 'react'
import { supabaseBrowser } from '../lib/supabase-browser'
import { authCallbackUrl, useAuth } from '../lib/customer-auth'
import { PasswordField } from './PasswordField'

export function AccountSecurity() {
  const { session } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>, kind: 'email' | 'password') {
    event.preventDefault()
    const element = event.currentTarget
    const form = new FormData(element)
    setBusy(true); setError(''); setNotice('')
    try {
      if (!supabaseBrowser || !session) throw new Error('Please sign in again to update your security settings.')
      if (kind === 'password' && form.get('password') !== form.get('confirmPassword')) throw new Error('Passwords do not match.')
      const result = kind === 'email'
        ? await supabaseBrowser.auth.updateUser({ email: String(form.get('email') || '').trim() }, { emailRedirectTo: authCallbackUrl('/account') })
        : await supabaseBrowser.auth.updateUser({ password: String(form.get('password') || '') })
      if (result.error) throw result.error
      element.reset()
      setNotice(kind === 'email' ? 'Check your email for confirmation instructions. Your email address will change after the required confirmations.' : 'Your password has been updated.')
    } catch (value) { setError(value instanceof Error ? value.message : 'Unable to update security settings. Please try again.') } finally { setBusy(false) }
  }
  return <section className="checkout-card account-security"><h2>Security</h2><p>Signed in as {session?.user.email}</p><form className="checkout-form" onSubmit={event => void submit(event, 'email')}><label>New email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label><button className="checkout-button" disabled={busy}>Update email</button></form><h3>Change password</h3><form className="checkout-form" onSubmit={event => void submit(event, 'password')}><PasswordField label="New password" /><PasswordField label="Confirm new password" name="confirmPassword" /><button className="checkout-button" disabled={busy}>Change password</button></form>{error && <p className="checkout-error" role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}</section>
}
