import { supabaseBrowser } from '../lib/supabase-browser'

export type AdminProduct = { id: string; name: string; category: string; description?: string; basePrice: number; currency: 'NGN'; defaultColor: string; imagePath: string; fit: 'model' | 'contain'; tag?: string | null; available: boolean; variants: Array<{ id?: string; size: string; color: string; price: number; stock_quantity?: number | null; stockQuantity?: number | null; available: boolean }>; images?: Array<{ id: string; image_path: string; alt_text?: string; sort_order?: number }> }
export type AdminOrder = { id: string; order_reference: string; customer_name: string; customer_email: string; customer_phone?: string; delivery_details: { paymentScope?: 'garments_only' | 'full_order'; state?: string; city?: string; address?: string; instructions?: string }; status: string; subtotal: number; delivery_charge: number | null; total: number | null; currency: 'NGN'; created_at: string; order_items: Array<{ product_name: string; selected_size: string; selected_color: string; quantity: number; line_total: number }>; admin_order_events?: Array<{ action: string; to_status?: string; notes?: string; created_at: string }> }
export type AdminOverview = { totalOrders: number; pendingPayments: number; paidOrders: number; availableProducts: number; recentActivity: Array<{ action: string; to_status?: string; created_at: string; order_id: string }> }

export async function adminSignIn(email: string, password: string) {
  if (!supabaseBrowser) throw new Error('Admin login is not configured for this environment')
  const { error } = await supabaseBrowser.auth.signInWithPassword({ email, password })
  if (error) throw error
}

export async function adminSignOut() { await supabaseBrowser?.auth.signOut() }

export async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!supabaseBrowser) throw new Error('Admin login is not configured for this environment')
  const { data: { session } } = await supabaseBrowser.auth.getSession()
  if (!session) throw new Error('Administrator session expired')
  const response = await fetch(path, { ...init, headers: { 'content-type': 'application/json', ...(init.headers || {}), authorization: `Bearer ${session.access_token}` } })
  const body = await response.text()
  let data: (T & { error?: string }) | null = null
  try { data = JSON.parse(body) as T & { error?: string } } catch { throw new Error(`Admin request returned a non-JSON response (${response.status})`) }
  if (!response.ok) throw new Error(data.error || 'Admin request failed')
  return data
}
