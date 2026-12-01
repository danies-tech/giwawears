import { FormEvent, useEffect, useMemo, useState } from 'react'
import { createRoute, Link } from '@tanstack/react-router'
import { Route as rootRoute } from './__root'
import { StoreHeader } from '../components/layout/StoreHeader'
import { formatNaira } from '../lib/currency'
import { createPendingOrder } from '../services/checkout'
import { useBag } from '../stores/bag'
import { useAuth, LoginGate } from '../lib/customer-auth'
import { customerRequest, type Address } from '../services/customer'
import '../styles/account.css'
import '../styles/checkout.css'

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/checkout', component: CheckoutRoute })

export function CheckoutRoute() {
  const bag = useBag()
  const { session, loading: authLoading } = useAuth()
  const userId = session?.user.id
  const [addresses, setAddresses] = useState<Address[]>([])
  const [selectedAddress, setSelectedAddress] = useState('')
  const [addressError, setAddressError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const subtotal = useMemo(() => bag.items.reduce((sum, item) => sum + item.price * item.quantity, 0), [bag.items])

  useEffect(() => {
    if (!userId) { setAddresses([]); setSelectedAddress(''); return }
    let active = true
    customerRequest<{ addresses: Address[] }>('addresses').then(result => {
      if (active) { setAddresses(result.addresses); setSelectedAddress(result.addresses.find(address => address.is_default)?.id || '') }
    }).catch(() => { if (active) setAddressError('Saved addresses could not be loaded. Please enter your delivery details below.') })
    return () => { active = false }
  }, [userId])
  const address = addresses.find(item => item.id === selectedAddress)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    const form = new FormData(event.currentTarget)
    try {
      const order = await createPendingOrder({
        idempotencyKey: crypto.randomUUID(),
        customer: { name: String(form.get('name') || ''), email: String(form.get('email') || ''), phone: String(form.get('phone') || '') },
        delivery: { state: String(form.get('state') || ''), city: String(form.get('city') || ''), address: String(form.get('address') || ''), instructions: String(form.get('instructions') || '') },
        items: bag.items.map(item => ({ productId: item.productId, size: item.size, color: item.color, quantity: item.quantity })),
      })
      bag.clear()
      window.location.assign(`/order/${encodeURIComponent(order.reference)}`)
    } catch (submitError) { setError(submitError instanceof Error ? submitError.message : 'Unable to create order') } finally { setSubmitting(false) }
  }

  if (authLoading) return <div className="checkout-page"><StoreHeader /><main className="checkout-main checkout-empty"><p className="checkout-overline">GIWA WEARS / CHECKOUT</p><h1>Preparing your <em>checkout.</em></h1><p>Checking your secure customer session...</p></main></div>
  if (!session) return <LoginGate redirect="/checkout" />
  if (!bag.items.length) return <div className="checkout-page"><StoreHeader /><main className="checkout-main checkout-empty"><p className="checkout-overline">GIWA WEARS / CHECKOUT</p><h1>Your bag is <em>empty.</em></h1><Link className="checkout-button" to="/shop">Explore the collection <span>-&gt;</span></Link></main></div>
  return <div className="checkout-page"><StoreHeader /><main className="checkout-main"><div className="checkout-heading"><p className="checkout-overline">GIWA WEARS / PAYMENT BY BANK TRANSFER</p><h1>Review your <em>details.</em></h1><p>Save your order to see its payment instructions. Where applicable, garments are paid for first and delivery is discussed and charged separately on WhatsApp when the package is ready.</p></div><div className="checkout-layout"><form key={selectedAddress} className="checkout-form" onSubmit={submit}>{addressError && <p role="status">{addressError}</p>}{addresses.length > 0 && <label>Saved delivery address<select value={selectedAddress} onChange={event => setSelectedAddress(event.target.value)}><option value="">Enter a new address</option>{addresses.map(item => <option key={item.id} value={item.id}>{item.recipient_name} / {item.address_line}{item.is_default ? " (Default)" : ""}</option>)}</select></label>}<section className="checkout-card"><p className="checkout-step">01 / CONTACT</p><h2>Your details</h2><div className="checkout-fields"><label>Full name<input name="name" defaultValue={address?.recipient_name || String(session.user.user_metadata?.full_name || '')} required minLength={2} autoComplete="name" /></label><label>Phone number<input name="phone" defaultValue={address?.phone_number || String(session.user.user_metadata?.phone_number || '')} required minLength={7} autoComplete="tel" /></label><label>Email address <span className="checkout-optional">Optional</span><input name="email" defaultValue={session.user.email || ''} type="email" autoComplete="email" /></label></div></section><section className="checkout-card"><p className="checkout-step">02 / DELIVERY</p><h2>Where should we deliver?</h2><div className="checkout-fields"><label>State<input name="state" defaultValue={address?.state || ''} required autoComplete="address-level1" /></label><label>City<input name="city" defaultValue={address?.city || ''} required autoComplete="address-level2" /></label><label className="checkout-wide">Delivery address<textarea name="address" defaultValue={address?.address_line || ''} required minLength={5} autoComplete="street-address" /></label><label className="checkout-wide">Additional instructions <span className="checkout-optional">Optional</span><textarea name="instructions" defaultValue={address?.additional_directions || ''} /></label></div></section>{error && <p className="checkout-error" role="alert">{error}</p>}<button className="checkout-button" type="submit" disabled={submitting}>{submitting ? 'Creating pending order...' : 'Create pending order'}<span>-&gt;</span></button><p className="checkout-disclaimer">No payment is taken here. Follow the payment instructions on your saved order. GIWA verifies bank transfers manually.</p></form><aside className="checkout-summary"><p className="checkout-step">03 / YOUR ORDER</p><h2>Selected <em>pieces.</em></h2>{bag.items.map(item => <div className="checkout-item" key={item.lineId}><img src={item.image} alt="" /><div><strong>{item.name}</strong><span>{item.size} / {item.color} x {item.quantity}</span></div><b>{formatNaira(item.price * item.quantity)}</b></div>)}<div className="checkout-total"><span>Subtotal</span><strong>{formatNaira(subtotal)}</strong></div><div className="checkout-total"><span>Delivery</span><span>Confirmed after review</span></div><div className="checkout-total checkout-total-final"><span>Payment total</span><strong>Confirmed after review</strong></div></aside></div></main></div>
}
