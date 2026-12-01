import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AccountSecurity } from './AccountSecurity'
const { updateUser } = vi.hoisted(() => ({ updateUser: vi.fn() }))
vi.mock('../lib/supabase-browser', () => ({ supabaseBrowser: { auth: { updateUser } } }))
vi.mock('../lib/customer-auth', async importOriginal => ({ ...await importOriginal<typeof import('../lib/customer-auth')>(), useAuth: () => ({ session: { user: { id: 'customer', email: 'ada@example.com' } }, loading: false }) }))
beforeEach(() => { updateUser.mockReset(); updateUser.mockResolvedValue({ error: null }) })
afterEach(cleanup)
it('requests an authenticated email change with the account callback', async () => {
  render(<AccountSecurity />); fireEvent.change(screen.getByLabelText('New email address'), { target: { value: 'new@example.com' } }); fireEvent.click(screen.getByRole('button', { name: 'Update email' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Check your email'); expect(updateUser).toHaveBeenCalledWith({ email: 'new@example.com' }, { emailRedirectTo: `${window.location.origin}/auth/callback?redirect=%2Faccount` }); expect(screen.getByText('Signed in as ada@example.com')).toBeInTheDocument()
})
it('changes password and clears sensitive inputs', async () => {
  render(<AccountSecurity />); for (const label of ['New password', 'Confirm new password']) fireEvent.change(screen.getByLabelText(label), { target: { value: 'newpassword123' } }); fireEvent.click(screen.getByRole('button', { name: 'Change password' }))
  expect(await screen.findByRole('status')).toHaveTextContent('password has been updated'); expect(updateUser).toHaveBeenCalledWith({ password: 'newpassword123' }); expect(screen.getByLabelText('New password')).toHaveValue('')
})
it('rejects mismatched passwords without calling Supabase', async () => {
  render(<AccountSecurity />); fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'newpassword123' } }); fireEvent.change(screen.getByLabelText('Confirm new password'), { target: { value: 'differentpassword' } }); fireEvent.click(screen.getByRole('button', { name: 'Change password' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Passwords do not match'); expect(updateUser).not.toHaveBeenCalled()
})
it('reports update errors and enables retry', async () => {
  updateUser.mockResolvedValue({ error: new Error('Please reauthenticate') }); render(<AccountSecurity />); fireEvent.change(screen.getByLabelText('New email address'), { target: { value: 'new@example.com' } }); fireEvent.click(screen.getByRole('button', { name: 'Update email' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Please reauthenticate'); expect(screen.getByRole('button', { name: 'Update email' })).toBeEnabled()
})
