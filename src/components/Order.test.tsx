import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { OrderRoute } from '../routes/order.$reference'
import type { CheckoutOrder } from '../types/catalog'
const { fetchOrder } = vi.hoisted(() => ({ fetchOrder: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({ createRoute: (config: object) => ({ ...config, useParams: () => ({ reference: 'GW-123' }), useSearch: () => ({}) }), Link: () => null }))
vi.mock('../routes/__root', () => ({ Route: {} }))
vi.mock('./layout/StoreHeader', () => ({ StoreHeader: () => null }))
vi.mock('../lib/customer-auth', () => ({ useAuth: () => ({ session: 'session', loading: false }), LoginGate: () => null }))
vi.mock('../services/checkout', () => ({ fetchOrder }))
const order: CheckoutOrder = { reference: 'GW-123', accessToken: 'secret-token', createdAt: '', status: 'PENDING_PAYMENT', currency: 'NGN', paymentScope: 'garments_only', customer: { name: 'Ada', phone: '08012345678', email: 'ada@example.test' }, delivery: { state: 'Lagos', city: 'Ikeja', address: '12 Example Street', instructions: 'Call on arrival' }, items: [{ productId: 'shirt', productName: 'Shirt', selectedSize: 'L', selectedColor: 'Black', quantity: 2, unitPrice: 21000, lineTotal: 42000 }], subtotal: 42000, total: null, deliveryCharge: null, payment: { bankDetails: { bankName: 'Test Bank', accountName: 'GIWA', accountNumber: '0123456789' }, whatsappNumber: '2348141245141' } }
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
it('offers saved garment payment with bank copy and manual receipt instructions', async () => {
  fetchOrder.mockResolvedValue(order)
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  render(<OrderRoute />)
  expect(await screen.findByText('Amount payable now — garments only')).toBeInTheDocument()
  expect(screen.getByText('Test Bank')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Copy account number' }))
  expect(writeText).toHaveBeenCalledWith('0123456789')
  const link = screen.getByRole('link', { name: /I've paid/ })
  const message = new URL(link.getAttribute('href')!).searchParams.get('text')!
  for (const detail of ['GW-123', 'Ada', 'ada@example.test', '08012345678', 'Lagos', 'Ikeja', '12 Example Street', 'Call on arrival', 'Shirt', 'Size: L', 'Color: Black', 'Quantity: 2', 'Garment amount paid: ₦42,000', 'Delivery is charged separately', 'when the package is ready']) expect(message).toContain(detail)
  expect(message).not.toContain('secret-token')
  expect(message).not.toContain('Total:')
  expect(screen.getByText(/manually add your transfer screenshot, then press Send/)).toBeInTheDocument()
  expect(screen.getByText('Awaiting delivery confirmation')).toBeInTheDocument()
})
it('preserves legacy quotation flow despite available bank details', async () => {
  fetchOrder.mockResolvedValue({ ...order, paymentScope: undefined })
  render(<OrderRoute />)
  expect(await screen.findByRole('link', { name: /Send order on WhatsApp/ })).toBeInTheDocument()
  expect(screen.queryByText('Test Bank')).not.toBeInTheDocument()
})
it.each(['PAID', 'CANCELLED', 'PROCESSING', 'SHIPPED', 'DELIVERED'])('blocks payment for %s orders', async status => {
  fetchOrder.mockResolvedValue({ ...order, status })
  render(<OrderRoute />)
  expect(await screen.findByText(/Payment actions are unavailable/)).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /I've paid/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Copy account number' })).not.toBeInTheDocument()
})
it('does not request a delivery quote when garments-only bank settings are absent', async () => {
  fetchOrder.mockResolvedValue({ ...order, payment: { ...order.payment, bankDetails: null } })
  render(<OrderRoute />)
  expect(await screen.findByText(/Verified bank details are unavailable/)).toBeInTheDocument()
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
})
