import { beforeEach, describe, expect, it, vi } from 'vitest'
import { authHeaders, safeRedirect } from './customer-auth'
import { createPendingOrder, fetchOrder } from '../services/checkout'
import { customerRequest } from '../services/customer'
const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }))
vi.mock('./supabase-browser', () => ({ supabaseBrowser: { auth: { getSession } } }))
beforeEach(() => { vi.restoreAllMocks(); getSession.mockResolvedValue({ data: { session: { access_token: 'customer-token' } } }); vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ reference: 'GW-1' }) })) })
describe('customer authentication boundaries', () => {
  it.each(['https://evil.test', '//evil.test', '/\\evil.test', '/%2f%2fevil.test', '/login', '/register?redirect=/login', '/a\n'])('rejects unsafe or looping redirect %s', value => { expect(safeRedirect(value)).toBe('/account') })
  it('preserves checkout and owner order destinations', () => { expect(safeRedirect('/checkout')).toBe('/checkout'); expect(safeRedirect('/order/GW-1')).toBe('/order/GW-1') })
  it('requires a restored session before protected requests', async () => { getSession.mockResolvedValue({ data: { session: null } }); await expect(authHeaders()).rejects.toThrow('sign in'); await expect(customerRequest('profile')).rejects.toThrow('sign in'); expect(fetch).not.toHaveBeenCalled() })
  it('sends bearer credentials when creating orders', async () => { await createPendingOrder({ idempotencyKey: 'key', customer: { name: 'Ada', email: null, phone: '08012345678' }, delivery: { state: 'Lagos', city: 'Ikeja', address: '1 Street', instructions: '' }, items: [] }); expect(fetch).toHaveBeenCalledWith('/api/orders', expect.objectContaining({ headers: expect.objectContaining({ Authorization: 'Bearer customer-token' }), method: 'POST' })) })
  it('loads owner orders with bearer authentication', async () => { await fetchOrder('GW-1'); expect(fetch).toHaveBeenCalledWith('/api/orders/GW-1', { headers: { Authorization: 'Bearer customer-token' } }) })
  it('requires bearer authentication even for legacy token links', async () => { getSession.mockResolvedValue({ data: { session: null } }); await expect(fetchOrder('GW/1', 'legacy+token')).rejects.toThrow('sign in'); expect(fetch).not.toHaveBeenCalled() })
  it('preserves legacy tokens alongside bearer auth', async () => { await fetchOrder('GW/1', 'legacy+token'); expect(fetch).toHaveBeenCalledWith('/api/orders/GW%2F1?token=legacy%2Btoken', { headers: { Authorization: 'Bearer customer-token' } }); expect(safeRedirect('/order/GW-1?token=legacy%2Btoken')).toBe('/order/GW-1?token=legacy%2Btoken') })
  it('uses the profile contract and reports API errors', async () => { vi.mocked(fetch).mockResolvedValue({ ok: false, json: async () => ({ error: 'Invalid phone number' }) } as Response); await expect(customerRequest('profile', 'PATCH', { full_name: 'Ada', phone_number: 'bad' })).rejects.toThrow('Invalid phone number'); expect(fetch).toHaveBeenCalledWith('/api/customer/profile', expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ full_name: 'Ada', phone_number: 'bad' }), headers: expect.objectContaining({ Authorization: 'Bearer customer-token' }) })) })
  it('accepts empty successful delete responses', async () => { vi.mocked(fetch).mockResolvedValue({ ok: true, status: 204 } as Response); await expect(customerRequest('addresses/id', 'DELETE')).resolves.toBeUndefined() })
})
