import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AuthPage } from './AuthPage'
import { authNavigation } from '../lib/customer-auth'
const { resetPasswordForEmail, updateUser, signInWithPassword, setSession } = vi.hoisted(() => ({ resetPasswordForEmail: vi.fn(), updateUser: vi.fn(), signInWithPassword: vi.fn(), setSession: vi.fn() }))
vi.mock('./layout/StoreHeader', () => ({ StoreHeader: () => null }))
vi.mock('../lib/customer-auth', async importOriginal => ({ ...await importOriginal<typeof import('../lib/customer-auth')>(), useAuth: () => ({ session: { user: { id: 'customer' } }, loading: false }) }))
vi.mock('../lib/supabase-browser', () => ({ supabaseBrowser: { auth: { resetPasswordForEmail, updateUser, signInWithPassword, setSession } } }))
beforeEach(() => {
  vi.clearAllMocks(); window.history.replaceState({}, '', '/login?redirect=%2Fcheckout')
  vi.spyOn(authNavigation, 'assign').mockImplementation(() => {})
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ session: null, user: {} }) }))
  resetPasswordForEmail.mockResolvedValue({ error: null }); updateUser.mockResolvedValue({ error: null }); signInWithPassword.mockResolvedValue({ error: null }); setSession.mockResolvedValue({ error: null })
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); window.history.replaceState({}, '', '/') })
function fillRegistration(confirm = 'password123') {
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Ada Example' } })
  fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '08012345678' } })
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'ada@example.com' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } })
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: confirm } })
}
function submit(name: string) { fireEvent.submit(screen.getByRole('button', { name }).closest('form')!) }
it('registers with a checkout-preserving email callback and waits for verification', async () => {
  render(<AuthPage mode="register" />); fillRegistration(); fireEvent.click(screen.getByRole('checkbox')); submit('Create account')
  expect(await screen.findByRole('status')).toHaveTextContent('Check your email')
  expect(fetch).toHaveBeenCalledWith('/api/auth/register', expect.objectContaining({ body: JSON.stringify({ fullName: 'Ada Example', email: 'ada@example.com', phoneNumber: '08012345678', password: 'password123', confirmPassword: 'password123', termsAccepted: true, emailRedirectTo: `${window.location.origin}/auth/callback?redirect=%2Fcheckout` }) }))
  expect(setSession).not.toHaveBeenCalled(); expect(authNavigation.assign).not.toHaveBeenCalled()
  expect(screen.getByRole('checkbox')).toHaveAccessibleDescription(/Approved Terms and Privacy policy text is not yet available/)
})
it('restores an immediate signup session before navigating', async () => {
  const session = { access_token: 'access', refresh_token: 'refresh' }
  vi.mocked(fetch).mockResolvedValue({ ok: true, json: async () => ({ session }) } as Response)
  render(<AuthPage mode="register" />); fillRegistration(); fireEvent.click(screen.getByRole('checkbox')); submit('Create account')
  await vi.waitFor(() => expect(authNavigation.assign).toHaveBeenCalledWith('/checkout'))
  expect(setSession).toHaveBeenCalledWith(session)
})
it('blocks mismatched passwords before making a request', async () => {
  render(<AuthPage mode="register" />); fillRegistration('different-password'); fireEvent.click(screen.getByRole('checkbox')); submit('Create account')
  expect(await screen.findByRole('alert')).toHaveTextContent('Passwords do not match'); expect(fetch).not.toHaveBeenCalled()
})
it('requires explicit Terms and Privacy acknowledgement', async () => {
  render(<AuthPage mode="register" />); fillRegistration(); submit('Create account')
  expect(await screen.findByRole('alert')).toHaveTextContent('Terms and Privacy'); expect(fetch).not.toHaveBeenCalled()
})
it('signs in with password and preserves checkout and the saved cart', async () => {
  const cart = JSON.stringify([{ productId: 'shirt', quantity: 2 }]); localStorage.setItem('giwa-cart-v1', cart)
  render(<AuthPage mode="login" />)
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'ada@example.com' } }); fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } }); submit('Sign in')
  await vi.waitFor(() => expect(authNavigation.assign).toHaveBeenCalledWith('/checkout'))
  expect(signInWithPassword).toHaveBeenCalledWith({ email: 'ada@example.com', password: 'password123' })
  expect(localStorage.getItem('giwa-cart-v1')).toBe(cart)
})
it('shows login errors without navigating', async () => {
  signInWithPassword.mockResolvedValue({ error: new Error('Invalid login credentials') }); render(<AuthPage mode="login" />); submit('Sign in')
  expect(await screen.findByRole('alert')).toHaveTextContent('Invalid login credentials'); expect(authNavigation.assign).not.toHaveBeenCalled(); expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()
})
it('toggles password visibility without changing its value', () => {
  render(<AuthPage mode="login" />); const input = screen.getByLabelText('Password'); fireEvent.change(input, { target: { value: 'password123' } }); fireEvent.click(screen.getByRole('button', { name: 'Show password' })); expect(input).toHaveAttribute('type', 'text'); expect(input).toHaveValue('password123'); fireEvent.click(screen.getByRole('button', { name: 'Hide password' })); expect(input).toHaveAttribute('type', 'password')
})
it('sends recovery email to the local reset page', async () => {
  render(<AuthPage mode="forgot-password" />); fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'ada@example.com' } }); submit('Send reset link')
  expect(await screen.findByRole('status')).toHaveTextContent('If an account exists'); expect(resetPasswordForEmail).toHaveBeenCalledWith('ada@example.com', { redirectTo: `${window.location.origin}/reset-password` })
})
it('reports recovery errors and permits retry', async () => {
  resetPasswordForEmail.mockResolvedValue({ error: new Error('Too many requests. Try again later.') }); render(<AuthPage mode="forgot-password" />); submit('Send reset link')
  expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests'); expect(screen.getByRole('button', { name: 'Send reset link' })).toBeEnabled(); expect(screen.queryByRole('status')).not.toBeInTheDocument()
})
it('updates the authenticated recovery session password', async () => {
  render(<AuthPage mode="reset-password" />); for (const label of ['Password', 'Confirm password']) fireEvent.change(screen.getByLabelText(label), { target: { value: 'newpassword123' } }); submit('Update password')
  expect(await screen.findByRole('status')).toHaveTextContent('Password updated'); expect(updateUser).toHaveBeenCalledWith({ password: 'newpassword123' })
})
it('reports expired recovery sessions returned by updateUser', async () => {
  updateUser.mockResolvedValue({ error: new Error('Auth session missing') }); render(<AuthPage mode="reset-password" />); for (const label of ['Password', 'Confirm password']) fireEvent.change(screen.getByLabelText(label), { target: { value: 'newpassword123' } }); submit('Update password')
  expect(await screen.findByRole('alert')).toHaveTextContent('Auth session missing'); expect(screen.queryByRole('status')).not.toBeInTheDocument()
})
