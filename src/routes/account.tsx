import { useEffect, useState, type FormEvent } from 'react'
import { createRoute } from '@tanstack/react-router'
import { Route as rootRoute } from './__root'
import { StoreHeader } from '../components/layout/StoreHeader'
import { AccountSecurity } from '../components/AccountSecurity'
import { authNavigation, LoginGate, useAuth } from '../lib/customer-auth'
import { supabaseBrowser } from '../lib/supabase-browser'
import { customerRequest, type Address, type Profile, type CustomerOrder } from '../services/customer'
import { formatNaira } from '../lib/currency'
import '../styles/checkout.css'
import '../styles/account.css'

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/account', component: AccountRoute })
const blankAddress = { recipient_name: '', phone_number: '', state: '', city: '', address_line: '', additional_directions: '', is_default: false }
export function AccountRoute() {
  const { session, loading } = useAuth()
  if (loading) return <p role="status">Restoring your session...</p>
  if (!session) return <LoginGate redirect="/account" />
  return <AccountContent key={session.user.id} />
}
function AccountContent() {
  const [profile, setProfile] = useState<Profile>({ full_name: '', phone_number: '' })
  const [addresses, setAddresses] = useState<Address[]>([])
  const [orders, setOrders] = useState<CustomerOrder[]>([])
  const [draft, setDraft] = useState<Omit<Address, 'id'>>(blankAddress)
  const [editing, setEditing] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    setLoading(true); setError('')
    Promise.all([customerRequest<{ profile: Profile }>('profile'), customerRequest<{ addresses: Address[] }>('addresses'), customerRequest<{ orders: CustomerOrder[] }>('orders')]).then(([p, a, o]) => {
      if (active) { setProfile({ full_name: p.profile?.full_name || '', phone_number: p.profile?.phone_number || '' }); setAddresses(a.addresses); setOrders(o.orders) }
    }).catch(value => { if (active) setError(value instanceof Error ? value.message : 'Unable to load account.') }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [revision])
  async function action(work: () => Promise<void>) {
    setBusy(true); setError(''); setNotice('')
    try { await work() } catch (value) { setError(value instanceof Error ? value.message : 'Unable to save changes.') } finally { setBusy(false) }
  }
  function saveAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void action(async () => {
      await customerRequest(editing ? `addresses/${encodeURIComponent(editing)}` : 'addresses', editing ? 'PUT' : 'POST', draft)
      const result = await customerRequest<{ addresses: Address[] }>('addresses')
      setAddresses(result.addresses); setDraft(blankAddress); setEditing(null); setNotice('Address saved.')
    })
  }
  return <div className="checkout-page"><StoreHeader /><main className="checkout-main account-main"><h1>Your account.</h1><button type="button" disabled={busy} onClick={() => void action(async () => { const result = await supabaseBrowser!.auth.signOut(); if (result.error) throw result.error; authNavigation.assign('/login') })}>Sign out</button>
    {error && <p className="checkout-error" role="alert">{error} <button type="button" onClick={() => setRevision(value => value + 1)}>Reload account</button></p>}{notice && <p role="status">{notice}</p>}
    {loading ? <p role="status">Loading your account...</p> : <>
    <section className="checkout-card"><h2>Profile</h2><form className="checkout-form" onSubmit={event => { event.preventDefault(); void action(async () => { await customerRequest('profile', 'PATCH', profile); setNotice('Profile saved.') }) }}><label>Full name<input autoComplete="name" required minLength={2} value={profile.full_name} onChange={event => setProfile({ ...profile, full_name: event.target.value })} /></label><label>Phone number<input type="tel" autoComplete="tel" required minLength={7} value={profile.phone_number} onChange={event => setProfile({ ...profile, phone_number: event.target.value })} /></label><button className="checkout-button" disabled={busy}>Save profile</button></form></section>
    <section className="checkout-card"><h2>Saved addresses</h2>{!addresses.length && <p>No saved addresses yet.</p>}{addresses.map(address => <div className="account-row" key={address.id}><p><strong>{address.recipient_name}{address.is_default ? ' — Default' : ''}</strong><br />{address.address_line}, {address.city}, {address.state}<br />{address.phone_number}</p><button disabled={busy} onClick={() => { setEditing(address.id); setDraft({ recipient_name: address.recipient_name, phone_number: address.phone_number, state: address.state, city: address.city, address_line: address.address_line, additional_directions: address.additional_directions || '', is_default: address.is_default }) }}>Edit</button><button disabled={busy} onClick={() => { if (window.confirm('Delete this saved address?')) void action(async () => { await customerRequest(`addresses/${encodeURIComponent(address.id)}`, 'DELETE'); setAddresses(addresses.filter(item => item.id !== address.id)); if (editing === address.id) { setEditing(null); setDraft(blankAddress) } setNotice('Address deleted.') }) }}>Delete</button></div>)}
    <h3>{editing ? 'Edit address' : 'Add an address'}</h3><form className="checkout-form" onSubmit={saveAddress}>{(['recipient_name', 'phone_number', 'state', 'city', 'address_line', 'additional_directions'] as const).map(field => <label key={field}>{{ recipient_name: 'Recipient name', phone_number: 'Phone number', state: 'State', city: 'City', address_line: 'Delivery address', additional_directions: 'Additional directions (optional)' }[field]}<input required={field !== 'additional_directions'} value={draft[field]} onChange={event => setDraft({ ...draft, [field]: event.target.value })} /></label>)}<label className="account-checkbox"><input type="checkbox" checked={draft.is_default} onChange={event => setDraft({ ...draft, is_default: event.target.checked })} />Use as default address</label><button className="checkout-button" disabled={busy}>Save address</button>{editing && <button type="button" onClick={() => { setEditing(null); setDraft(blankAddress) }}>Cancel editing</button>}</form></section>
    <AccountSecurity /><section className="checkout-card"><h2>Your orders</h2>{!orders.length && <p>You have no orders yet. <a href="/shop">Explore the collection</a></p>}{orders.map(order => <article className="account-row" key={order.id}><p><a href={`/order/${encodeURIComponent(order.order_reference)}`}>{order.order_reference}</a><br />{order.created_at && <><time dateTime={order.created_at}>{new Date(order.created_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' })}</time><br /></>}{order.status} · {order.delivery_details?.paymentScope === 'garments_only' ? `Garments: ${order.subtotal != null ? formatNaira(order.subtotal) : 'Amount unavailable'} / Delivery charged separately / Final total awaiting confirmation` : order.total == null ? 'Total awaiting confirmation' : formatNaira(order.total)}<br />{order.order_items?.map(item => `${item.product_name || item.name || 'Item'} × ${item.quantity}`).join(', ')}</p></article>)}</section></>}
  </main></div>
}
