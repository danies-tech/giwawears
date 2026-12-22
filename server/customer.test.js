// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Readable } from 'node:stream'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { createHash } from 'node:crypto'
const { db, auth, queries, replies, rpcReplies, rateHits } = vi.hoisted(() => ({ db: { from: vi.fn(), rpc: vi.fn() }, auth: { getUser: vi.fn(), signUp: vi.fn() }, queries: [], replies: [], rpcReplies: [], rateHits: new Map() }))
vi.mock('@supabase/supabase-js', () => ({ createClient: vi.fn(() => ({ ...db, auth })) }))
import { authenticateCustomer, registerCustomer, registrationRedirect, getCustomerOrders, saveCustomerAddress, updateCustomerProfile, deleteCustomerAddress } from './customer.js'
import { createOrderInSupabase, getOrderByAccessToken, normalisePaymentSettings } from './supabase.js'
import { changeAdminOrderStatus } from './admin.js'
import { clientAddress, consumeRateLimit } from './rate-limit.js'
import { ORDER_STATUS_TRANSITIONS, canChangeOrderStatus } from './order-status.js'
import { adminStatusSchema } from './validation.js'
import { server } from './api-server.js'

const user = { id: 'verified-owner' }
const token = 'a'.repeat(43)
const address = { recipient_name: 'Ada Doe', phone_number: '08012345678', state: 'Lagos', city: 'Ikeja', address_line: '1 Test Street', is_default: true }
const registration = { fullName: 'Ada Doe', email: 'ada@example.test', phoneNumber: '08012345678', password: 'long-password', confirmPassword: 'long-password', termsAccepted: true }
beforeEach(() => {
  vi.unstubAllEnvs(); vi.restoreAllMocks()
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co'); vi.stubEnv('SUPABASE_SECRET_KEY', 'test-only'); vi.stubEnv('APP_URL', 'http://localhost:5173')
  queries.length = 0; replies.length = 0; rpcReplies.length = 0; rateHits.clear(); vi.clearAllMocks()
  // hit_rate_limit behaves like the shared database counter; other functions return queued replies.
  db.rpc.mockImplementation(async (name, args) => {
    if (name !== 'hit_rate_limit') return rpcReplies.shift() || { data: null, error: null }
    const count = rateHits.get(args.p_bucket) || 0
    if (count >= args.p_limit) return { data: false, error: null }
    rateHits.set(args.p_bucket, count + 1); return { data: true, error: null }
  })
  auth.getUser.mockResolvedValue({ data: { user }, error: null })
  auth.signUp.mockResolvedValue({ data: { user, session: null }, error: null })
  db.from.mockImplementation(table => {
    const calls = []; const query = { table, calls }; queries.push(query)
    const chain = { then: resolve => Promise.resolve(replies.shift() || { data: null, error: null }).then(resolve) }
    for (const method of ['select', 'eq', 'gt', 'order', 'insert', 'update', 'delete', 'upsert', 'maybeSingle', 'single', 'in']) chain[method] = (...args) => { calls.push([method, ...args]); return chain }
    return chain
  })
})
async function request(method, url, body, authorization, ip = 'test') {
  const req = Readable.from(body ? [JSON.stringify(body)] : [])
  Object.assign(req, { method, url, headers: { authorization, 'content-type': 'application/json' }, socket: { remoteAddress: ip } })
  const res = { headersSent: false, writeHead(status, headers) { this.status = status; this.headers = headers; this.headersSent = true }, end(body) { this.body = body ? JSON.parse(body) : null } }
  await server(req, res); return res
}
describe('verified bearer boundary', () => {
  it('rejects verified Supabase anonymous accounts', async () => {
    auth.getUser.mockResolvedValue({ data: { user: { ...user, is_anonymous: true } }, error: null })
    expect((await request('GET', '/api/customer/profile', undefined, 'Bearer anonymous')).status).toBe(401)
    expect((await request('POST', '/api/orders', {}, 'Bearer anonymous')).status).toBe(401)
    expect(db.from).not.toHaveBeenCalled()
  })
  it('rejects missing, malformed and revoked credentials', async () => {
    for (const header of ['', 'Basic secret', 'Bearer x y']) await expect(authenticateCustomer(header)).rejects.toMatchObject({ status: 401 })
    expect(auth.getUser).not.toHaveBeenCalled()
    auth.getUser.mockResolvedValue({ data: { user: null }, error: new Error('revoked') })
    await expect(authenticateCustomer('Bearer revoked')).rejects.toMatchObject({ status: 401 })
    expect(auth.getUser).toHaveBeenCalledWith('revoked')
  })
  it.each([['POST', '/api/orders'], ['GET', '/api/orders/GW?token=' + token], ['GET', '/api/customer/profile'], ['GET', '/api/customer/addresses'], ['GET', '/api/customer/orders']])('protects %s %s', async (method, url) => {
    expect((await request(method, url)).status).toBe(401); expect(db.from).not.toHaveBeenCalled()
  })
})
describe('registration', () => {
  it('prefers the Vite publishable fallback over privileged keys', async () => {
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', '')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'public-test-key')
    await registerCustomer(registration)
    expect(createClient).toHaveBeenLastCalledWith('https://example.supabase.co', 'public-test-key', expect.any(Object))
  })
  it('uses ordinary signup and preserves null session for email confirmation', async () => {
    expect(await registerCustomer(registration)).toEqual({ user, session: null })
    expect(auth.signUp).toHaveBeenCalledWith({ email: registration.email, password: registration.password, options: { data: { full_name: 'Ada Doe', phone_number: '08012345678' }, emailRedirectTo: 'http://localhost:5173/auth/callback' } })
  })
  it.each([{ termsAccepted: false }, { confirmPassword: 'wrong' }, { user_id: 'victim' }, { phoneNumber: 'bad' }, { email: 'bad' }])('rejects invalid signup %j', async change => {
    await expect(registerCustomer({ ...registration, ...change })).rejects.toMatchObject({ status: 400 }); expect(auth.signUp).not.toHaveBeenCalled()
  })
  it('allows configured local callbacks but rejects external redirects', () => {
    expect(registrationRedirect('/auth/callback?redirect=%2Fcheckout')).toBe('http://localhost:5173/auth/callback?redirect=%2Fcheckout')
    for (const value of ['https://evil.test', '//evil.test', 'http://localhost:9999', '/\\evil.test']) expect(() => registrationRedirect(value)).toThrow()
  })
  it('limits registration through the shared database counter', async () => {
    for (let i = 0; i < 5; i++) expect((await request('POST', '/api/auth/register', registration, undefined, 'register-limit')).status).toBe(201)
    expect((await request('POST', '/api/auth/register', registration, undefined, 'register-limit')).status).toBe(429)
    expect(auth.signUp).toHaveBeenCalledTimes(5)
    expect(db.rpc).toHaveBeenCalledWith('hit_rate_limit', expect.objectContaining({ p_limit: 5, p_window_seconds: 900 }))
  })
})
describe('rate limiting', () => {
  it('hashes buckets so raw addresses never reach the database', async () => {
    await consumeRateLimit('order', { headers: {}, socket: { remoteAddress: '203.0.113.9' } }, 10, 60_000)
    const bucket = db.rpc.mock.calls[0][1].p_bucket
    expect(bucket).toMatch(/^[0-9a-f]{64}$/); expect(bucket).not.toContain('203.0.113.9')
  })
  it('trusts x-forwarded-for only on Vercel', () => {
    const req = { headers: { 'x-forwarded-for': '198.51.100.7, 10.0.0.1' }, socket: { remoteAddress: '10.0.0.1' } }
    expect(clientAddress(req)).toBe('10.0.0.1')
    vi.stubEnv('VERCEL', '1')
    expect(clientAddress(req)).toBe('198.51.100.7')
  })
  it('falls back to memory when the shared counter is unavailable', async () => {
    db.rpc.mockResolvedValue({ data: null, error: { code: 'PGRST202' } })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const req = { headers: {}, socket: { remoteAddress: 'memory-fallback' } }
    expect(await consumeRateLimit('test', req, 2, 60_000)).toBe(true)
    expect(await consumeRateLimit('test', req, 2, 60_000)).toBe(true)
    expect(await consumeRateLimit('test', req, 2, 60_000)).toBe(false)
  })
})
describe('order ownership and legacy compatibility', () => {
  it('keeps separate delivery unknown and distinguishes free delivery', () => {
    expect(normalisePaymentSettings([{ key: 'delivery_config', value: { mode: 'separate', amount: 5000 } }])).toMatchObject({ paymentScope: 'garments_only', deliveryCharge: null })
    expect(normalisePaymentSettings([{ key: 'delivery_config', value: { mode: 'free' } }])).toMatchObject({ paymentScope: 'full_order', deliveryCharge: 0 })
    expect(normalisePaymentSettings([])).toMatchObject({ paymentScope: 'full_order', deliveryCharge: null })
  })
  const placed = (details = {}) => ({ data: { order: { order_reference: 'GW', status: 'PENDING_PAYMENT', subtotal: 50000, delivery_charge: null, total: null, currency: 'NGN', delivery_details: details }, lines: [{ productId: 'p', unitPrice: 25000, quantity: 2, lineTotal: 50000 }] }, error: null })
  const placeOrderArgs = () => db.rpc.mock.calls.find(call => call[0] === 'place_order')[1]
  it('snapshots garments-only terms from settings, not browser input', async () => {
    replies.push({ data: [{ key: 'delivery_config', value: { mode: 'separate' } }] })
    rpcReplies.push(placed({ paymentScope: 'garments_only' }))
    const value = await createOrderInSupabase({ idempotencyKey: 'key', customer: { name: 'QA', email: null, phone: '08000000000' }, delivery: { state: 'Lagos', paymentScope: 'full_order' }, items: [{ productId: 'p', size: 'M', color: 'Black', quantity: 2 }] }, user)
    expect(placeOrderArgs().p_order).toMatchObject({ delivery_charge: null, delivery_details: { paymentScope: 'garments_only' } })
    expect(value.paymentScope).toBe('garments_only')
    expect(value.subtotal).toBe(50000)
  })
  it.each([['GW001', 'already been submitted'], ['GW002', 'products are unavailable'], ['GW003', 'variants are unavailable'], ['23505', 'already been submitted']])('maps database error %s to a 409', async (code, message) => {
    replies.push({ data: [] }); rpcReplies.push({ data: null, error: { code } })
    await expect(createOrderInSupabase({ idempotencyKey: 'key', customer: { name: 'QA', email: null, phone: '08000000000' }, delivery: {}, items: [{ productId: 'p', size: 'M', color: 'Black', quantity: 1 }] }, user)).rejects.toMatchObject({ status: 409, message: expect.stringContaining(message) })
  })
  it('does not hide unexpected database errors', async () => {
    replies.push({ data: [] }); rpcReplies.push({ data: null, error: { code: 'XX000', message: 'boom' } })
    await expect(createOrderInSupabase({ idempotencyKey: 'key', customer: { name: 'QA', email: null, phone: '08000000000' }, delivery: {}, items: [{ productId: 'p', size: 'M', color: 'Black', quantity: 1 }] }, user)).rejects.toMatchObject({ code: 'XX000' })
  })
  it('does not retroactively convert historical quotes when settings change', async () => {
    replies.push({ data: { user_id: user.id, order_reference: 'OLD', delivery_details: {}, total: null } }, { data: [{ key: 'delivery_config', value: { mode: 'separate' } }] })
    expect((await getOrderByAccessToken('OLD', '', user)).paymentScope).toBe('full_order')
    replies.push({ data: { user_id: user.id, order_reference: 'NEW', delivery_details: { paymentScope: 'garments_only' }, subtotal: 25000, total: null } }, { data: [{ key: 'delivery_config', value: { mode: 'free' } }] })
    expect((await getOrderByAccessToken('NEW', '', user)).paymentScope).toBe('garments_only')
  })
  const row = { user_id: user.id, order_reference: 'GW', access_token_hash: createHash('sha256').update(token).digest('hex'), access_token_expires_at: new Date(Date.now() + 60000).toISOString() }
  it('allows the owner without an order token and omits secrets', async () => {
    replies.push({ data: row }, { data: [] })
    const value = await getOrderByAccessToken('GW', '', user)
    expect(value.reference).toBe('GW'); expect(value).not.toHaveProperty('access_token_hash')
  })
  it('never lets a valid token bypass another owner', async () => {
    replies.push({ data: row }); expect(await getOrderByAccessToken('GW', token, { id: 'attacker' })).toBeNull()
  })
  it('requires valid unexpired tokens for authenticated legacy reads', async () => {
    for (const change of [{}, { access_token_expires_at: '2000-01-01' }]) {
      replies.push({ data: { ...row, user_id: null, ...change } }); expect(await getOrderByAccessToken('GW', change.access_token_expires_at ? token : '', user)).toBeNull()
    }
    replies.push({ data: { ...row, user_id: null } }, { data: [] }); expect((await getOrderByAccessToken('GW', token, user)).reference).toBe('GW')
    await expect(getOrderByAccessToken('GW', token)).rejects.toMatchObject({ status: 401 })
  })
  it('uses verified id and database pricing, preserving unquoted delivery', async () => {
    replies.push({ data: [] }); rpcReplies.push(placed())
    const value = await createOrderInSupabase({ user_id: 'attacker', idempotencyKey: 'key', customer: { name: 'Ada', email: null, phone: '08012345678' }, delivery: {}, items: [{ productId: 'p', size: 'M', color: 'Black', quantity: 2, price: 1 }] }, user)
    expect(placeOrderArgs().p_order).toMatchObject({ user_id: user.id, delivery_charge: null })
    // Browser prices never reach the database; it prices from its own tables.
    expect(placeOrderArgs().p_items).toEqual([{ productId: 'p', size: 'M', color: 'Black', quantity: 2 }])
    expect(value.total).toBeNull(); expect(value.items[0].unitPrice).toBe(25000)
    await expect(createOrderInSupabase({})).rejects.toMatchObject({ status: 401 })
  })
})
describe('admin order status changes', () => {
  it('only allows known statuses and keeps cancellation final', () => {
    const known = adminStatusSchema.shape.status.options
    expect(Object.keys(ORDER_STATUS_TRANSITIONS).sort()).toEqual([...known].sort())
    for (const targets of Object.values(ORDER_STATUS_TRANSITIONS)) for (const target of targets) expect(known).toContain(target)
    expect(ORDER_STATUS_TRANSITIONS.CANCELLED).toEqual([])
    expect(canChangeOrderStatus('DELIVERED', 'PENDING_PAYMENT')).toBe(false)
  })
  it('rejects disallowed jumps before writing anything', async () => {
    replies.push({ data: { id: 'o', status: 'DELIVERED' } })
    await expect(changeAdminOrderStatus('GW', 'PENDING_PAYMENT', '', 'admin')).rejects.toMatchObject({ status: 409 })
    replies.push({ data: { id: 'o', status: 'CANCELLED' } })
    await expect(changeAdminOrderStatus('GW', 'PAID', '', 'admin')).rejects.toMatchObject({ status: 409 })
    expect(db.rpc).not.toHaveBeenCalled()
  })
  it('writes allowed changes atomically with the status it checked', async () => {
    replies.push({ data: { id: 'o', status: 'PROCESSING' } }); rpcReplies.push({ data: { reference: 'GW', status: 'CANCELLED' }, error: null })
    expect(await changeAdminOrderStatus('GW', 'CANCELLED', 'Customer asked', 'admin')).toEqual({ reference: 'GW', status: 'CANCELLED' })
    expect(db.rpc).toHaveBeenCalledWith('admin_set_order_status', { p_reference: 'GW', p_from_status: 'PROCESSING', p_to_status: 'CANCELLED', p_notes: 'Customer asked', p_admin_user_id: 'admin', p_action: 'STATUS_CHANGED' })
  })
  it('reports a conflict when another admin changed the order first', async () => {
    replies.push({ data: { id: 'o', status: 'PAID' } }); rpcReplies.push({ data: null, error: { code: 'GW409' } })
    await expect(changeAdminOrderStatus('GW', 'PROCESSING', '', 'admin')).rejects.toMatchObject({ status: 409 })
  })
})
describe('customer data isolation', () => {
  it('filters order history by owner and excludes token columns', async () => {
    replies.push({ data: [] }); await getCustomerOrders(user)
    expect(queries[0].calls).toContainEqual(['eq', 'user_id', user.id])
    expect(queries[0].calls[0][1]).not.toMatch(/token|idempotency/)
  })
  it('rejects injected ownership on profiles and addresses', async () => {
    await expect(updateCustomerProfile(user, { full_name: 'Ada', user_id: 'victim' })).rejects.toMatchObject({ status: 400 })
    await expect(saveCustomerAddress(user, { ...address, user_id: 'victim' })).rejects.toMatchObject({ status: 400 }); expect(db.from).not.toHaveBeenCalled()
  })
  it('filters address updates and deletes by both id and owner', async () => {
    const id = '550e8400-e29b-41d4-a716-446655440000'
    replies.push({ data: { user_id: user.id } }, { data: null })
    await expect(saveCustomerAddress(user, address, id)).rejects.toMatchObject({ status: 404 })
    expect(queries[0].table).toBe('customer_profiles')
    expect(queries[1].table).toBe('customer_addresses')
    expect(queries[1].calls).toContainEqual(['eq', 'user_id', user.id]); expect(queries[1].calls).toContainEqual(['eq', 'id', id])
    await expect(deleteCustomerAddress(user, id)).rejects.toMatchObject({ status: 404 })
    expect(queries[2].calls).toContainEqual(['eq', 'user_id', user.id])
    expect(queries[2].table).toBe('customer_addresses')
  })
})

it('declares customer table timestamps and update triggers without generic tables', () => {
  const sql = readFileSync(new URL('../supabase/migrations/202612010001_customer_accounts.sql', import.meta.url), 'utf8')
  expect(sql).not.toMatch(/public\.(profiles|addresses)\b/)
  for (const table of ['customer_profiles', 'customer_addresses']) {
    expect(sql).toMatch(new RegExp(`create table public\\.${table} \\([\\s\\S]*?updated_at timestamptz not null default now\\(\\)`))
    expect(sql).toContain(`before update on public.${table}`)
  }
  expect(sql).toContain('new.updated_at := now()')
})
