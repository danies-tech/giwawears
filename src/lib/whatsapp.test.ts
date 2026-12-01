import { describe, expect, it } from 'vitest'
import { buildWhatsAppMessage, makeWhatsAppUrl, buildDeliveryQuoteMessage, makeDeliveryQuoteWhatsAppUrl } from './whatsapp'
import type { CheckoutOrder } from '../types/catalog'

const order: CheckoutOrder = {
  reference: 'GIWA-000124', accessToken: 'token', createdAt: '2026-11-30T00:00:00.000Z', status: 'PENDING_PAYMENT', currency: 'NGN',
  customer: { name: 'Ada & Co', email: null, phone: '+234 814 124 5141' },
  delivery: { state: 'FCT', city: 'Abuja', address: '12 Gold Street\nApartment 4', instructions: '' },
  items: [{ productId: 'heritage-check-shirt', productName: 'Heritage Check Shirt', selectedSize: 'L', selectedColor: 'Black', quantity: 2, unitPrice: 68000, lineTotal: 136000 }],
  subtotal: 136000, deliveryCharge: 5000, total: 141000, payment: { bankDetails: { bankName: 'GIWA Bank', accountName: 'GIWA WEARS', accountNumber: '0000000000' }, whatsappNumber: '2348141245141' },
}

describe('WhatsApp payment confirmation', () => {
  it('offers a delivery conversation without claiming payment or a final total', () => {
    const quote = { ...order, total: null, deliveryCharge: null }
    const url = new URL(makeDeliveryQuoteWhatsAppUrl(quote)!)
    expect(url.hostname).toBe('wa.me')
    expect(url.pathname).toBe('/2348141245141')
    expect(url.searchParams.get('text')).toBe(buildDeliveryQuoteMessage(quote))
    const message = url.searchParams.get('text')!
    for (const value of ['GIWA-000124', 'Ada & Co', '12 Gold Street\nApartment 4', 'Heritage Check Shirt', 'Size: L', 'Color: Black', 'Quantity: 2', 'Unit Price:', 'Products subtotal:', 'Total payable: Awaiting delivery confirmation.']) expect(message).toContain(value)
    expect(message).not.toContain('I have completed my bank transfer')
    expect(message).not.toContain('attach my payment receipt')
    expect(message).not.toContain('token')
    expect(message).not.toContain('0000000000')
    expect(makeWhatsAppUrl(quote)).toBeNull()
    expect(quote.status).toBe('PENDING_PAYMENT')
  })
  it('preserves optional fields, multiple variants and special characters in quote links', () => {
    const quote = { ...order, total: null, deliveryCharge: null, customer: { ...order.customer, email: 'ada@example.test' }, delivery: { ...order.delivery, instructions: 'Gate #2 & call + knock\nThank you 🐘' }, items: [...order.items, { ...order.items[0], selectedSize: 'M', selectedColor: 'Green', quantity: 1, lineTotal: 68000 }], subtotal: 204000 }
    const message = new URL(makeDeliveryQuoteWhatsAppUrl(quote)!).searchParams.get('text')!
    expect(message).toContain('Email: ada@example.test')
    expect(message).toContain(quote.delivery.instructions)
    expect(message).toContain('Color: Green')
    expect(message).toContain('Size: M')
  })
  it('rejects invalid destinations and uses payment confirmation once delivery is finalized', () => {
    expect(makeDeliveryQuoteWhatsAppUrl(order)).toBeNull()
    for (const number of ['', '08141245141', 'bad2348141245141']) expect(makeDeliveryQuoteWhatsAppUrl({ ...order, total: null, payment: { ...order.payment, whatsappNumber: number } })).toBeNull()
    expect(makeDeliveryQuoteWhatsAppUrl({ ...order, total: null, payment: { ...order.payment, whatsappNumber: '+234 814 124 5141' } })).toContain('wa.me/2348141245141')
    expect(makeWhatsAppUrl({ ...order, deliveryCharge: 0, total: order.subtotal })).not.toBeNull()
  })
  it('formats saved order data and omits an empty email or instructions field', () => {
    const message = buildWhatsAppMessage(order)
    expect(message).toContain('ORDER REFERENCE:\nGIWA-000124')
    expect(message).toContain('Full Address: 12 Gold Street\nApartment 4')
    expect(message).toContain('Quantity: 2')
    expect(message).toContain('Total: ₦141,000')
    expect(message).not.toContain('Email:')
    expect(message).not.toContain('Instructions:')
  })

  it('encodes a validated WhatsApp destination and message', () => {
    const url = makeWhatsAppUrl(order)
    expect(url).toMatch(/^https:\/\/wa\.me\/2348141245141\?text=/)
    expect(url).toContain(encodeURIComponent('GIWA WEARS — PAYMENT CONFIRMATION'))
    expect(makeWhatsAppUrl({ ...order, payment: { ...order.payment, whatsappNumber: '08141245141' } })).toBeNull()
  })
})

it('supports garments-only payments without inventing a final total and blocks inactive orders', () => {
  const garments: CheckoutOrder = { ...order, paymentScope: 'garments_only', total: null, deliveryCharge: null }
  expect(makeWhatsAppUrl(garments)).not.toBeNull()
  expect(makeDeliveryQuoteWhatsAppUrl(garments)).toBeNull()
  expect(buildWhatsAppMessage(garments)).toContain('Garment amount paid: ₦136,000')
  expect(buildWhatsAppMessage(garments)).not.toContain('Total:')
  for (const status of ['PAID', 'CANCELLED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'UNKNOWN']) {
    expect(makeWhatsAppUrl({ ...garments, status })).toBeNull()
    expect(makeDeliveryQuoteWhatsAppUrl({ ...order, total: null, status })).toBeNull()
  }
  expect(makeWhatsAppUrl({ ...garments, payment: { ...order.payment, whatsappNumber: 'bad2348141245141' } })).toBeNull()
})
