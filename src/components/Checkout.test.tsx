import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { CheckoutRoute } from '../routes/checkout'
const { auth, request } = vi.hoisted(() => ({ auth: vi.fn(), request: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({ createRoute: (config: unknown) => config, Link: () => null }))
vi.mock('../routes/__root', () => ({ Route: {} }))
vi.mock('../components/layout/StoreHeader', () => ({ StoreHeader: () => null }))
vi.mock('../lib/customer-auth', () => ({ useAuth: auth, LoginGate: ({ redirect }: { redirect: string }) => <p>Sign in for {redirect}</p> }))
vi.mock('../services/customer', () => ({ customerRequest: request }))
vi.mock('../stores/bag', () => ({ useBag: () => ({ items: [{ lineId: 'line', productId: 'product', name: 'Shirt', size: 'M', color: 'Black', quantity: 1, price: 10000, image: '/shirt.png' }], clear: vi.fn() }) }))
beforeEach(() => { auth.mockReturnValue({ session: { user: { id: 'customer', email: 'ada@example.com', user_metadata: {} } }, loading: false }); request.mockResolvedValue({ addresses: [{ id: 'address', recipient_name: 'Ada Example', phone_number: '08012345678', state: 'Lagos', city: 'Ikeja', address_line: '1 Example Street', additional_directions: 'Blue gate', is_default: true }] }) })
afterEach(cleanup)
it('fills delivery fields from the default address and supports manual entry', async () => {
  render(<CheckoutRoute />)
  await screen.findByDisplayValue('1 Example Street')
  expect(screen.getByLabelText('Full name')).toHaveValue('Ada Example')
  expect(screen.getByLabelText('Phone number')).toHaveValue('08012345678')
  expect(screen.getByLabelText('City')).toHaveValue('Ikeja')
  fireEvent.change(screen.getByLabelText('Saved delivery address'), { target: { value: '' } })
  expect(screen.getByLabelText('Delivery address')).toHaveValue('')
  fireEvent.change(screen.getByLabelText('Delivery address'), { target: { value: '2 New Street' } })
  expect(screen.getByLabelText('Delivery address')).toHaveValue('2 New Street')
})
it('gates signed out customers without loading addresses', () => {
  request.mockClear(); auth.mockReturnValue({ session: null, loading: false })
  render(<CheckoutRoute />)
  expect(screen.getByText('Sign in for /checkout')).toBeInTheDocument(); expect(request).not.toHaveBeenCalled()
})
it('allows manual delivery details when saved addresses are unavailable', async () => {
  request.mockRejectedValue(new Error('Offline')); render(<CheckoutRoute />)
  expect(await screen.findByRole('status')).toHaveTextContent('Saved addresses could not be loaded')
  expect(screen.getByLabelText('Delivery address')).toBeEnabled()
})
