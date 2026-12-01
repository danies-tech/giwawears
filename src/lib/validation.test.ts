import { describe, expect, it } from 'vitest'
import { parseOrderInput } from '../../server/validation.js'

const baseOrder = {
  idempotencyKey: 'qa-email-validation-1234',
  customer: { name: 'GIWA QA', phone: '+2348000000000' },
  delivery: { state: 'FCT', city: 'Abuja', address: '12 QA Street' },
  items: [{ productId: 'heritage-check-shirt', size: 'L', color: 'Black', quantity: 1 }],
}

describe('checkout email validation', () => {
  it.each([undefined, null, '', '   '])('normalizes %j to null', email => {
    const input = email === undefined ? baseOrder : { ...baseOrder, customer: { ...baseOrder.customer, email } }
    expect(parseOrderInput(input).customer.email).toBeNull()
  })

  it('preserves a valid supplied email', () => {
    expect(parseOrderInput({ ...baseOrder, customer: { ...baseOrder.customer, email: 'customer@example.com' } }).customer.email).toBe('customer@example.com')
  })

  it('rejects a nonblank invalid email', () => {
    expect(() => parseOrderInput({ ...baseOrder, customer: { ...baseOrder.customer, email: 'not-an-email' } })).toThrow('Invalid order data')
  })
})
