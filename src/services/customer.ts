import { authHeaders } from '../lib/customer-auth'

export type Profile = { full_name: string; phone_number: string }
export type Address = { id: string; recipient_name: string; phone_number: string; state: string; city: string; address_line: string; additional_directions: string; is_default: boolean }
export type CustomerOrder = { id: string; order_reference: string; status: string; total: number | null; subtotal?: number; delivery_details?: { paymentScope?: 'garments_only' | 'full_order' }; created_at: string; order_items: Array<{ id: string; product_name?: string; name?: string; quantity: number }> }
export async function customerRequest<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`/api/customer/${path}`, { method, headers: { ...await authHeaders(), 'Content-Type': 'application/json' }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
  if (response.status === 204) return undefined as T
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Unable to update your account. Please try again.')
  return data as T
}
