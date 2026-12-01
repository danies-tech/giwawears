import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AuthCallback } from './AuthCallback'
import { authNavigation, LoginGate } from '../lib/customer-auth'
const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }))
vi.mock('./layout/StoreHeader', () => ({ StoreHeader: () => null }))
vi.mock('../lib/supabase-browser', () => ({ supabaseBrowser: { auth: { getSession } } }))
beforeEach(() => { vi.clearAllMocks(); vi.spyOn(authNavigation, 'replace').mockImplementation(() => {}); window.history.replaceState({}, '', '/auth/callback?redirect=%2Fcheckout'); getSession.mockResolvedValue({ data: { session: { user: { id: 'customer' } } }, error: null }) })
afterEach(() => { cleanup(); vi.restoreAllMocks(); window.history.replaceState({}, '', '/') })
it('waits for URL session restoration then returns to checkout', async () => {
  let finish!: (value: unknown) => void; getSession.mockReturnValue(new Promise(resolve => { finish = resolve }))
  render(<AuthCallback />); expect(screen.getByRole('status')).toHaveTextContent('Restoring'); expect(authNavigation.replace).not.toHaveBeenCalled()
  finish({ data: { session: { user: { id: 'customer' } } }, error: null }); await waitFor(() => expect(authNavigation.replace).toHaveBeenCalledWith('/checkout'))
})
it.each(['?redirect=%2Fcheckout&error=access_denied', '?redirect=%2Fcheckout#error=access_denied'])('reports invalid callback links %s', async suffix => {
  window.history.replaceState({}, '', `/auth/callback${suffix}`); render(<AuthCallback />)
  expect(await screen.findByRole('alert')).toHaveTextContent('invalid or has expired'); expect(authNavigation.replace).not.toHaveBeenCalled(); expect(screen.getByRole('link', { name: 'Sign in to continue' })).toHaveAttribute('href', '/login?redirect=%2Fcheckout')
})
it('shows restoration errors rather than redirecting an unrelated session', async () => {
  getSession.mockResolvedValue({ data: { session: null }, error: new Error('Session restoration failed') }); render(<AuthCallback />)
  expect(await screen.findByRole('alert')).toHaveTextContent('Session restoration failed'); expect(authNavigation.replace).not.toHaveBeenCalled()
})
it('offers sign in if confirmation has no session', async () => {
  getSession.mockResolvedValue({ data: { session: null }, error: null }); render(<AuthCallback />); expect(await screen.findByRole('alert')).toHaveTextContent('could not restore')
})
it('rejects external redirect destinations', async () => {
  window.history.replaceState({}, '', '/auth/callback?redirect=https%3A%2F%2Fevil.test'); render(<AuthCallback />); await waitFor(() => expect(authNavigation.replace).toHaveBeenCalledWith('/account'))
})
it('preserves encoded legacy tokens through the login gate', () => {
  render(<LoginGate redirect="/order/GW-1?token=legacy%2Btoken" />); expect(authNavigation.replace).toHaveBeenCalledWith('/login?redirect=%2Forder%2FGW-1%3Ftoken%3Dlegacy%252Btoken')
})
