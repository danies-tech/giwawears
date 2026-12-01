import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { AccountRoute } from '../routes/account'
const { request, signOut, assign } = vi.hoisted(() => ({ request: vi.fn(), signOut: vi.fn(), assign: vi.fn() }))
vi.mock('../lib/supabase-browser', () => ({ supabaseBrowser: { auth: { signOut } } }))
vi.mock('@tanstack/react-router', () => ({ createRoute: (config: unknown) => config }))
vi.mock('../routes/__root', () => ({ Route: {} }))
vi.mock('./layout/StoreHeader', () => ({ StoreHeader: () => null }))
vi.mock('../lib/customer-auth', () => ({ useAuth: () => ({ session: { user: { id: 'customer' } }, loading: false }), LoginGate: () => null, authNavigation: { assign } }))
vi.mock('../services/customer', () => ({ customerRequest: request }))
beforeEach(() => { assign.mockClear(); signOut.mockResolvedValue({ error: null }); request.mockReset(); request.mockImplementation(async (path: string) => path === 'profile' ? { profile: { full_name: 'Ada', phone_number: '08012345678' } } : path === 'addresses' ? { addresses: [] } : { orders: [{ id: 'id', order_reference: 'GW-123', status: 'PENDING_PAYMENT', created_at: '2026-12-01T10:00:00Z', total: null, order_items: [{ product_name: 'Linen shirt', quantity: 2 }] }] }) })
afterEach(cleanup)
it('renders raw order rows with owner links and item details', async () => {
  render(<AccountRoute />)
  expect(await screen.findByRole('link', { name: 'GW-123' })).toHaveAttribute('href', '/order/GW-123')
  expect(screen.getByText('1 Dec 2026')).toHaveAttribute('datetime', '2026-12-01T10:00:00Z')
  expect(screen.getByText(/Linen shirt/)).toBeInTheDocument()
  expect(screen.getByText(/Total awaiting confirmation/)).toBeInTheDocument()
})
it('saves profile using snake case fields', async () => {
  render(<AccountRoute />)
  fireEvent.change(await screen.findByLabelText('Full name'), { target: { value: 'Ada Example' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save profile' }))
  await waitFor(() => expect(request).toHaveBeenCalledWith('profile', 'PATCH', { full_name: 'Ada Example', phone_number: '08012345678' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Profile saved')
})

it('logs out through Supabase without clearing the saved cart', async () => {
  const cart = JSON.stringify([{ productId: 'shirt', quantity: 2 }]); localStorage.setItem('giwa-cart-v1', cart)
  render(<AccountRoute />); await screen.findByLabelText('Full name'); fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  await waitFor(() => expect(assign).toHaveBeenCalledWith('/login')); expect(signOut).toHaveBeenCalled(); expect(localStorage.getItem('giwa-cart-v1')).toBe(cart)
})
it('keeps the account visible and reports failed logout', async () => {
  signOut.mockResolvedValue({ error: new Error('Sign out failed') }); render(<AccountRoute />); await screen.findByLabelText('Full name'); fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Sign out failed'); expect(assign).not.toHaveBeenCalled()
})

it('labels garments separately from the unknown final total using the saved scope', async () => {
  request.mockImplementation(async (path: string) => path === 'profile' ? { profile: {} } : path === 'addresses' ? { addresses: [] } : { orders: [{ id: 'id', order_reference: 'GW-123', status: 'PAID', total: null, subtotal: 42000, delivery_details: { paymentScope: 'garments_only' }, order_items: [] }] })
  render(<AccountRoute />)
  expect(await screen.findByText(/Garments: ₦42,000 \/ Delivery charged separately \/ Final total awaiting confirmation/)).toBeInTheDocument()
})
