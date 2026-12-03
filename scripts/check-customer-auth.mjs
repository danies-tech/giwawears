// Opt-in live integration check. Creates only uniquely identified QA users/orders,
// sends no emails/messages/payments, and removes its own fixtures in finally.
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { loadEnvFile } from 'node:process'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { createClient } from '@supabase/supabase-js'
import { getSupabaseAdmin } from '../server/supabase.js'

try { loadEnvFile() } catch { /* Deployment environment may inject values. */ }
const admin = getSupabaseAdmin()
const publishable = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
const fixtures = []
const orderIds = []
let apiProcess
let base
function pass(name) { console.log(`PASS: ${name}`) }
function requireResult(result, label) {
  if (result.error) throw new Error(`${label} failed (${result.error.code || 'network/auth error'})`)
  return result.data
}
const client = () => createClient(process.env.SUPABASE_URL, publishable, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
async function request(path, token, method = 'GET', body) {
  const response = await globalThis.fetch(`${base}${path}`, {
    method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  return { status: response.status, data: response.status === 204 ? null : await response.json() }
}

try {
  assert(admin && publishable, 'Server and publishable Supabase configuration required')
  for (const [table, columns] of [['orders', 'id,user_id,customer_email'], ['customer_profiles', 'user_id,full_name,phone_number'], ['customer_addresses', 'id,user_id,is_default']]) {
    requireResult(await admin.from(table).select(columns).limit(0), `Schema preflight ${table}; apply customer-account migration first`)
  }
  pass('schema preflight')
  const portProbe = createServer().listen(0, '127.0.0.1')
  await once(portProbe, 'listening')
  const port = portProbe.address().port
  await new Promise(resolve => portProbe.close(resolve))
  base = `http://127.0.0.1:${port}`
  apiProcess = spawn(process.execPath, ['server-runner.js'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] })
  // Do not forward server output: errors may contain implementation details.
  apiProcess.stderr.resume()
  await Promise.race([once(apiProcess.stdout, 'data'), once(apiProcess, 'exit').then(() => { throw new Error('QA API could not start') })])
  assert.equal((await request('/api/orders', null, 'POST', {})).status, 401)
  assert.equal((await request('/api/customer/profile', 'invalid-token')).status, 401)
  assert.equal((await request('/api/admin/orders/GIWA-QA/payment', null, 'POST', {})).status, 401)
  pass('anonymous checkout, invalid session, and anonymous payment update denied')

  for (let i = 0; i < 2; i++) {
    const email = `giwa-qa-${randomUUID()}@example.com`
    const password = `${randomBytes(24).toString('base64url')}aA9!`
    const data = requireResult(await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: 'GIWA QA Test', phone_number: '+2348000000000' } }), 'QA user fixture')
    fixtures.push({ id: data.user.id, email, password, auth: client() })
  }
  const [a, b] = fixtures
  assert((await a.auth.auth.signInWithPassword({ email: a.email, password: `${a.password}-wrong` })).error)
  for (const fixture of fixtures) {
    const login = requireResult(await fixture.auth.auth.signInWithPassword({ email: fixture.email, password: fixture.password }), 'QA password login')
    fixture.session = login.session
    fixture.token = login.session.access_token
  }
  const restored = client()
  requireResult(await restored.auth.setSession(a.session), 'Session restoration')
  assert.equal(requireResult(await restored.auth.getUser(), 'Restored user').user.id, a.id)
  pass('live login, invalid credentials, and session restoration')

  const profile = await request('/api/customer/profile', a.token, 'PATCH', { full_name: 'QA Name & Identity', phone_number: '+2348000000000' })
  assert.equal(profile.status, 200)
  assert.equal(profile.data.profile.user_id, a.id)
  const otherProfiles = requireResult(await b.auth.from('customer_profiles').select('user_id').eq('user_id', a.id), 'Profile RLS')
  assert.equal(otherProfiles.length, 0)
  const addressBody = { recipient_name: 'QA Recipient', phone_number: '+2348000000000', state: 'FCT', city: 'Abuja', address_line: 'QA & Test Road\nSuite #4', additional_directions: 'TEST ONLY — do not deliver', is_default: true }
  const address = await request('/api/customer/addresses', a.token, 'POST', addressBody)
  assert.equal(address.status, 201)
  const addressId = address.data.address.id
  assert.equal((await request(`/api/customer/addresses/${addressId}`, b.token, 'PUT', addressBody)).status, 404)
  assert.equal((await request(`/api/customer/addresses/${addressId}`, b.token, 'DELETE')).status, 404)
  assert.equal(requireResult(await b.auth.from('customer_addresses').select('id').eq('id', addressId), 'Address RLS').length, 0)
  assert.equal((await request(`/api/customer/addresses/${addressId}`, a.token, 'PUT', { ...addressBody, city: 'QA Abuja' })).status, 200)
  pass('profile update, address CRUD, and two-customer RLS isolation')

  const catalogue = await request('/api/products')
  assert.equal(catalogue.status, 200)
  const product = catalogue.data.products.find(p => p.available && p.variants.some(v => v.available && (v.stockQuantity === null || v.stockQuantity >= 1)))
  assert(product, 'Available QA product needed')
  const variant = product.variants.find(v => v.available && (v.stockQuantity === null || v.stockQuantity >= 1))
  const checkout = { idempotencyKey: `qa-${randomUUID()}`, customer: { name: 'GIWA QA & Account', email: '  ', phone: '+2348000000000' }, delivery: { state: 'FCT', city: 'Abuja', address: addressBody.address_line, instructions: addressBody.additional_directions }, items: [{ productId: product.id, size: variant.size, color: variant.color, quantity: 1 }] }
  const created = await request('/api/orders', a.token, 'POST', checkout)
  assert.equal(created.status, 201)
  const saved = requireResult(await admin.from('orders').select('id,user_id,customer_email,status,subtotal,delivery_charge,total,delivery_details').eq('idempotency_key', checkout.idempotencyKey).single(), 'QA saved order')
  orderIds.push(saved.id)
  assert.equal(saved.user_id, a.id)
  assert.equal(saved.customer_email, null)
  assert.equal(saved.status, 'PENDING_PAYMENT')
  assert.equal(saved.subtotal, variant.price)
  assert.equal(saved.total, saved.delivery_charge === null ? null : saved.subtotal + saved.delivery_charge)
  const reference = created.data.reference
  const owned = await request(`/api/orders/${reference}`, a.token)
  assert.equal(owned.status, 200)
  assert.equal(owned.data.delivery.address, addressBody.address_line)
  assert.equal(owned.data.items[0].selectedSize, variant.size)
  assert.equal(owned.data.paymentScope, saved.delivery_details.paymentScope)
  if (saved.delivery_details.paymentScope === 'garments_only') {
    assert.equal(saved.delivery_charge, null)
    assert.equal(saved.total, null)
    const { createServer: createViteServer } = await import('vite')
    const vite = await createViteServer({ configFile: false, server: { middlewareMode: true }, appType: 'custom' })
    try {
      const { makeWhatsAppUrl } = await vite.ssrLoadModule('/src/lib/whatsapp.ts')
      const url = new URL(makeWhatsAppUrl(owned.data))
      assert.equal(url.hostname, 'wa.me')
      assert.equal(url.pathname, '/2348141245141')
      const message = url.searchParams.get('text')
      for (const text of [reference, checkout.customer.name, checkout.customer.phone, checkout.delivery.address, product.name, variant.size, variant.color]) assert(message.includes(text), 'Saved order field missing from WhatsApp message')
      assert(!message.includes(created.data.accessToken), 'Access token leaked into message')
      assert(!message.includes(owned.data.payment.bankDetails.accountNumber), 'Bank account unexpectedly included in message')
      assert(/delivery.*separat/i.test(message), 'Separate delivery notice missing')
      assert(/ready/i.test(message), 'Delivery timing missing')
      assert.equal(requireResult(await admin.from('orders').select('status').eq('id', saved.id).single(), 'Unchanged payment status').status, 'PENDING_PAYMENT')
      pass('saved garments-only payment terms and WhatsApp message; destination verified without opening or sending')
    } finally { await vite.close() }
  }
  assert.equal((await request(`/api/orders/${reference}?token=${encodeURIComponent(created.data.accessToken)}`, b.token)).status, 404)
  assert.equal((await request(`/api/orders/${reference}`, null)).status, 401)
  assert.equal((await request('/api/orders', a.token, 'POST', checkout)).status, 409)
  assert.equal((await request(`/api/admin/orders/${reference}/payment`, a.token, 'POST', {})).status, 403)
  assert.equal((await request('/api/customer/orders', b.token)).data.orders.length, 0)
  pass('saved authenticated checkout, NULL email, server totals, owner-only access, duplicate rejection, and customer payment denial')
  assert.equal((await request(`/api/customer/addresses/${addressId}`, a.token, 'DELETE')).status, 204)

  // Generate a recovery token through the admin fixture API: no email is sent.
  const recovery = requireResult(await admin.auth.admin.generateLink({ type: 'recovery', email: a.email }), 'QA recovery link')
  const recoveryClient = client()
  requireResult(await recoveryClient.auth.verifyOtp({ token_hash: recovery.properties.hashed_token, type: 'recovery' }), 'QA recovery verification')
  const nextPassword = `${randomBytes(24).toString('base64url')}aA9!`
  requireResult(await recoveryClient.auth.updateUser({ password: nextPassword }), 'QA password reset')
  requireResult(await client().auth.signInWithPassword({ email: a.email, password: nextPassword }), 'Login after password reset')
  requireResult(await a.auth.auth.signOut(), 'Logout')
  assert.equal((await a.auth.auth.getSession()).data.session, null)
  pass('recovery token, password reset, new-password login, and logout; no email sent')
  console.log('Live customer integration checks passed. Email delivery and browser visuals require separate verification.')
} catch (error) {
  console.error(`Customer integration check failed: ${error instanceof assert.AssertionError ? error.message : String(error.message).slice(0,220)}`)
  process.exitCode = 1
} finally {
  if (apiProcess) apiProcess.kill()
  let cleanupFailed = false
  for (const id of orderIds) {
    const { error } = await admin.from('orders').delete().eq('id', id)
    if (error) cleanupFailed = true
  }
  for (const fixture of fixtures) {
    // Scope cleanup to this run's exact QA-owned records, never other users.
    const orderDelete = await admin.from('orders').delete().eq('user_id', fixture.id)
    const userDelete = await admin.auth.admin.deleteUser(fixture.id)
    if (orderDelete.error || userDelete.error) cleanupFailed = true
  }
  if (cleanupFailed) { console.error('QA cleanup requires review; fixture deletion failed.'); process.exitCode = 1 }
  else if (fixtures.length) console.log('QA users and their test orders removed; no real customer records changed.')
}
