import { z } from 'zod'
import { createClient } from '@supabase/supabase-js'
import { getSupabaseAdmin } from './supabase.js'

const fail = (status, message) => Object.assign(new Error(message), { status })
const name = z.string().trim().min(2).max(120)
const phone = z.string().trim().regex(/^[+0-9()\s-]{7,40}$/)
const profileSchema = z.object({ full_name: name, phone_number: phone }).strict()
const registerSchema = z.object({ fullName: name, email: z.string().trim().email().max(254), phoneNumber: phone, password: z.string().min(8).max(128), confirmPassword: z.string(), termsAccepted: z.literal(true), emailRedirectTo: z.string().max(2000).optional() }).strict().refine(value => value.password === value.confirmPassword, 'Passwords must match')
const addressSchema = z.object({ recipient_name: name, phone_number: phone, state: z.string().trim().min(2).max(80), city: z.string().trim().min(2).max(80), address_line: z.string().trim().min(5).max(300), additional_directions: z.string().trim().max(500).default(''), is_default: z.boolean().default(false) }).strict()
function parse(schema, input) {
  const result = schema.safeParse(input)
  if (!result.success) throw fail(400, 'Invalid customer data')
  return result.data
}
function client() { const value = getSupabaseAdmin(); if (!value) throw fail(503, 'Customer service is not configured'); return value }
function result({ data, error }) { if (error) { if (error.code === '23505') throw fail(409, 'Address update conflicted. Please retry.'); throw error } return data }

// Bearer credentials are verified remotely on every request; cookies are not used.
export async function authenticateCustomer(header) {
  const match = /^Bearer ([^\s]+)$/i.exec(String(header || ''))
  if (!match) throw fail(401, 'Authentication required')
  const { data, error } = await client().auth.getUser(match[1])
  if (error || !data?.user?.id || data.user.is_anonymous === true) throw fail(401, 'Invalid authentication session')
  return data.user
}

export function registrationRedirect(requested) {
  if (!process.env.APP_URL) { if (requested) throw fail(400, 'Email redirect is not configured'); return undefined }
  let base, target
  try {
    base = new URL(process.env.APP_URL)
    target = requested ? new URL(requested, base) : new URL('/auth/callback', base)
  } catch { throw fail(400, 'Invalid email redirect') }
  const safe = url => !url.username && !url.password && (url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))
  if (!safe(base) || !safe(target) || target.origin !== base.origin || /[\\\r\n]/.test(requested || '')) throw fail(400, 'Invalid email redirect')
  return target.href
}

export async function registerCustomer(input) {
  const value = parse(registerSchema, input)
  const emailRedirectTo = registrationRedirect(value.emailRedirectTo)
  client()
  // A fresh client prevents signUp from replacing the shared service client's session.
  const auth = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await auth.auth.signUp({ email: value.email, password: value.password, options: { data: { full_name: value.fullName, phone_number: value.phoneNumber }, ...(emailRedirectTo ? { emailRedirectTo } : {}) } })
  if (error) throw fail(error.status === 429 ? 429 : 400, 'Unable to register account')
  return { session: data.session, user: data.user }
}

export async function getCustomerProfile(user) {
  const db = client()
  let profile = result(await db.from('customer_profiles').select('*').eq('user_id', user.id).maybeSingle())
  if (!profile) {
    const metadata = profileSchema.safeParse({ full_name: user.user_metadata?.full_name, phone_number: user.user_metadata?.phone_number })
    const fields = metadata.success ? metadata.data : { full_name: '', phone_number: '' }
    result(await db.from('customer_profiles').upsert({ user_id: user.id, ...fields }, { onConflict: 'user_id', ignoreDuplicates: true }))
    profile = result(await db.from('customer_profiles').select('*').eq('user_id', user.id).single())
  }
  return profile
}
export async function updateCustomerProfile(user, input) {
  const fields = parse(profileSchema.partial().refine(value => Object.keys(value).length > 0), input)
  await getCustomerProfile(user)
  return result(await client().from('customer_profiles').update(fields).eq('user_id', user.id).select('*').single())
}
export async function getCustomerAddresses(user) { return result(await client().from('customer_addresses').select('*').eq('user_id', user.id).order('created_at', { ascending: true })) || [] }
export async function saveCustomerAddress(user, input, id) {
  const fields = parse(addressSchema, input)
  if (id) parse(z.string().uuid(), id)
  await getCustomerProfile(user)
  const query = id ? client().from('customer_addresses').update(fields).eq('id', id).eq('user_id', user.id) : client().from('customer_addresses').insert({ ...fields, user_id: user.id })
  const address = result(await query.select('*').maybeSingle())
  if (!address) throw fail(404, 'Address not found')
  return address
}
export async function deleteCustomerAddress(user, id) {
  parse(z.string().uuid(), id)
  const deleted = result(await client().from('customer_addresses').delete().eq('id', id).eq('user_id', user.id).select('id').maybeSingle())
  if (!deleted) throw fail(404, 'Address not found')
}
export async function getCustomerOrders(user) {
  return result(await client().from('orders').select('id,user_id,order_reference,customer_name,customer_email,customer_phone,delivery_details,status,subtotal,delivery_charge,total,currency,created_at,order_items(*)').eq('user_id', user.id).order('created_at', { ascending: false })) || []
}
