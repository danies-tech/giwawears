import type { CheckoutOrder } from '../types/catalog'
import { authHeaders } from '../lib/customer-auth'

export type CheckoutInput = {
  idempotencyKey: string
  customer: { name: string; email: string | null; phone: string }
  delivery: { state: string; city: string; address: string; instructions: string }
  items: Array<{ productId: string; size: string; color: string; quantity: number }>
}

export async function createPendingOrder(input: CheckoutInput): Promise<CheckoutOrder> {
  const response = await fetch('/api/orders', { method: 'POST', headers: { ...await authHeaders(), 'content-type': 'application/json' }, body: JSON.stringify(input) })
  const data = await response.json() as CheckoutOrder & { error?: string }
  if (!response.ok) throw new Error(data.error || 'Unable to create order')
  return data
}

export async function fetchOrder(reference: string, token = ''): Promise<CheckoutOrder> {
  const response = await fetch(`/api/orders/${encodeURIComponent(reference)}${token ? `?token=${encodeURIComponent(token)}` : ''}`, { headers: await authHeaders() })
  const data = await response.json() as CheckoutOrder & { error?: string }
  if (!response.ok) throw new Error(data.error || 'Order unavailable')
  return data
}
