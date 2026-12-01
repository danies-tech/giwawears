import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { DeliveryWhatsApp } from './DeliveryWhatsApp'
import type { CheckoutOrder } from '../types/catalog'

const order: CheckoutOrder = { reference: 'GIWA-QA-QUOTE', accessToken: 'private-token', createdAt: '', status: 'PENDING_PAYMENT', currency: 'NGN', customer: { name: 'QA Customer', phone: '08000000000', email: null }, delivery: { state: 'Lagos', city: 'Ikeja', address: 'QA test address' }, items: [], subtotal: 42000, deliveryCharge: null, total: null, payment: { bankDetails: null, whatsappNumber: '2348141245141' } }
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
it('shows a quotation link and manual-send instructions without requesting payment', () => {
  render(<DeliveryWhatsApp order={order} />)
  const link = screen.getByRole('link', { name: /Send order on WhatsApp/ })
  expect(link).toHaveAttribute('href', expect.stringContaining('https://wa.me/2348141245141?text='))
  expect(screen.getByText(/Do not transfer money/)).toBeInTheDocument()
  expect(screen.getByText(/Press Send in WhatsApp/)).toBeInTheDocument()
  expect(link.getAttribute('href')).not.toContain('private-token')
})
it('copies the same order message for the manual fallback', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { clipboard: { writeText } })
  render(<DeliveryWhatsApp order={order} />)
  fireEvent.click(screen.getByText('WhatsApp did not open?'))
  fireEvent.click(screen.getByRole('button', { name: 'Copy order summary' }))
  expect(await screen.findByRole('status')).toHaveTextContent('Order summary copied.')
  expect(writeText).toHaveBeenCalledWith(expect.stringContaining('GIWA-QA-QUOTE'))
})
it('does not render a broken link when contact configuration is missing', () => {
  render(<DeliveryWhatsApp order={{ ...order, payment: { ...order.payment, whatsappNumber: null } }} />)
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
  expect(screen.getByRole('status')).toHaveTextContent('WhatsApp contact is unavailable')
})
