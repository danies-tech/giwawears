import { act, render, screen, waitFor, cleanup } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AuthProvider, useAuth } from '../lib/customer-auth'
import { useBag } from '../stores/bag'
const { getSession, subscribe, unsubscribe } = vi.hoisted(() => ({ getSession: vi.fn(), subscribe: vi.fn(), unsubscribe: vi.fn() }))
vi.mock('../lib/supabase-browser', () => ({ supabaseBrowser: { auth: { getSession, onAuthStateChange: subscribe } } }))
function Status() { const { loading, session } = useAuth(); return <p>{loading ? 'Restoring' : session ? session.user.id : 'Signed out'}</p> }
beforeEach(() => { subscribe.mockReturnValue({ data: { subscription: { unsubscribe } } }); unsubscribe.mockClear() })
afterEach(cleanup)
it('waits for session restoration and follows logout events', async () => {
  getSession.mockResolvedValue({ data: { session: { user: { id: 'customer' } } } })
  const result = render(<AuthProvider><Status /></AuthProvider>)
  expect(screen.getByText('Restoring')).toBeInTheDocument()
  await screen.findByText('customer')
  act(() => subscribe.mock.calls.at(-1)![0]('SIGNED_OUT', null))
  expect(screen.getByText('Signed out')).toBeInTheDocument()
  result.unmount(); expect(unsubscribe).toHaveBeenCalled()
})
it('does not overwrite a newer auth event with a stale restoration response', async () => {
  let resolve!: (value: unknown) => void
  getSession.mockReturnValue(new Promise(done => { resolve = done }))
  render(<AuthProvider><Status /></AuthProvider>)
  act(() => subscribe.mock.calls.at(-1)![0]('SIGNED_OUT', null))
  await act(async () => resolve({ data: { session: { user: { id: 'stale-user' } } } }))
  expect(screen.getByText('Signed out')).toBeInTheDocument()
})
it('finishes restoring when the SDK rejects', async () => {
  getSession.mockRejectedValue(new Error('Storage unavailable'))
  render(<AuthProvider><Status /></AuthProvider>)
  await waitFor(() => expect(screen.getByText('Signed out')).toBeInTheDocument())
})

it('restores the persisted cart and preserves it through auth transitions', async () => {
  const cart = [{ lineId: 'shirt:M:black', productId: 'shirt', name: 'Shirt', price: 1000, quantity: 2 }]
  localStorage.setItem('giwa-cart-v1', JSON.stringify(cart))
  getSession.mockResolvedValue({ data: { session: { user: { id: 'customer' } } } })
  function CartStatus() { const bag = useBag(); return <p>Bag items: {bag.count}</p> }
  render(<AuthProvider><Status /><CartStatus /></AuthProvider>)
  await screen.findByText('customer'); expect(screen.getByText('Bag items: 2')).toBeInTheDocument()
  act(() => subscribe.mock.calls.at(-1)![0]('SIGNED_OUT', null))
  expect(screen.getByText('Signed out')).toBeInTheDocument(); expect(screen.getByText('Bag items: 2')).toBeInTheDocument(); expect(JSON.parse(localStorage.getItem('giwa-cart-v1')!)).toEqual(cart)
})
