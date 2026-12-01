import { useEffect, useState } from 'react'
import { createRoute, Link } from '@tanstack/react-router'
import { Route as rootRoute } from './__root'
import { StoreHeader } from '../components/layout/StoreHeader'
import { DeliveryWhatsApp } from '../components/DeliveryWhatsApp'
import { fetchOrder } from '../services/checkout'
import { useAuth, LoginGate } from '../lib/customer-auth'
import { formatNaira } from '../lib/currency'
import { canPayOrder, payableNow, makeWhatsAppUrl } from '../lib/whatsapp'
import type { CheckoutOrder } from '../types/catalog'
import '../styles/checkout.css'

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/order/$reference', component: OrderRoute, validateSearch: (search: Record<string, unknown>) => ({ token: typeof search.token === 'string' ? search.token : undefined }) })

export function OrderRoute() {
  const { reference } = Route.useParams()
  const { session, loading } = useAuth()
  const search = Route.useSearch() as { token?: string }
  const token = typeof search.token === 'string' ? search.token : ''
  const [order, setOrder] = useState<CheckoutOrder | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    if (loading || !session) return
    let active = true
    setOrder(null); setError('')
    fetchOrder(reference, token).then(value => { if (active) setOrder(value) }).catch(value => { if (active) setError(value instanceof Error ? value.message : 'Order unavailable') })
    return () => { active = false }
  }, [reference, token, loading, session])
  if (!loading && !session) return <LoginGate redirect={`/order/${encodeURIComponent(reference)}${token ? `?token=${encodeURIComponent(token)}` : ''}`} />
  if (error) return <div className="checkout-page"><StoreHeader /><main className="checkout-main checkout-empty"><p className="checkout-overline">GIWA WEARS / ORDER</p><h1>Order not <em>found.</em></h1><p>{error}</p><Link className="checkout-button" to="/shop">Return to the collection <span>-&gt;</span></Link></main></div>
  if (!order) return <div className="checkout-page"><StoreHeader /><main className="checkout-main checkout-empty"><p className="checkout-overline">GIWA WEARS / ORDER</p><h1>Preparing your <em>order.</em></h1><p>Verifying your secure order link...</p></main></div>
  const whatsappUrl = makeWhatsAppUrl(order)
  const garmentsOnly = order.paymentScope === 'garments_only'
  const amount = payableNow(order)
  const active = canPayOrder(order)
  return <div className="checkout-page"><StoreHeader /><main className="checkout-main"><div className="checkout-heading"><p className="checkout-overline">GIWA WEARS / ORDER RECEIVED</p><h1>{order.reference}</h1><p>Your order is saved. Keep this reference for your records.</p></div><div className="payment-layout"><section className="checkout-card payment-card"><div className="payment-status">01 <span>{order.status.replaceAll('_', ' ')}</span></div><h2>Review your order</h2>{order.items.map(item => <div className="checkout-item" key={`${item.productId}-${item.selectedSize}-${item.selectedColor}`}><div><strong>{item.productName || item.name}</strong><span>{item.selectedSize} / {item.selectedColor} x {item.quantity}</span></div><b>{formatNaira(item.lineTotal)}</b></div>)}<div className="checkout-total"><span>Subtotal</span><strong>{formatNaira(order.subtotal)}</strong></div><div className="checkout-total"><span>Delivery</span><span>{garmentsOnly ? 'Charged separately when ready' : order.deliveryCharge === null ? 'Confirmed on WhatsApp' : formatNaira(order.deliveryCharge)}</span></div><div className="checkout-total checkout-total-final"><span>Total</span><strong>{garmentsOnly || order.total === null ? 'Awaiting delivery confirmation' : formatNaira(order.total)}</strong></div></section><aside className="checkout-card bank-card"><p className="checkout-step">02 / OFFICIAL PAYMENT DETAILS</p><h2>{!active ? 'Order status' : amount !== null ? 'Bank transfer' : 'Delivery arrangements'}</h2>{!active ? <p>Payment actions are unavailable for this order ({order.status.replaceAll('_', ' ')}).</p> : order.payment.bankDetails && amount !== null ? <><div className="checkout-total checkout-total-final"><span>{garmentsOnly ? 'Amount payable now — garments only' : 'Amount payable now'}</span><strong>{formatNaira(amount)}</strong></div>{garmentsOnly && <p className="payment-note">Delivery is charged separately and will be discussed on WhatsApp when your package is ready.</p>}<p className="payment-note">Transfer only after confirming these details. GIWA staff will verify the transaction manually.</p><dl className="bank-details"><div><dt>Bank</dt><dd>{order.payment.bankDetails.bankName}</dd></div><div><dt>Account name</dt><dd>{order.payment.bankDetails.accountName}</dd></div><div><dt>Account number</dt><dd><span>{order.payment.bankDetails.accountNumber}</span><button type="button" onClick={() => navigator.clipboard?.writeText(order.payment.bankDetails?.accountNumber || '')}>Copy account number</button></dd></div></dl><p className="payment-note">WhatsApp will open with your order summary. Tap attach in WhatsApp and manually add your transfer screenshot, then press Send.</p>{whatsappUrl ? <a className="checkout-button" href={whatsappUrl} target="_blank" rel="noreferrer">I've paid — send order &amp; receipt on WhatsApp <span>-&gt;</span></a> : <button className="checkout-button" type="button" disabled>WhatsApp confirmation unavailable</button>}</> : !garmentsOnly && (order.total === null || order.deliveryCharge === null) ? <DeliveryWhatsApp order={order} /> : <p>Verified bank details are unavailable. Please wait for GIWA to confirm payment instructions.</p>}</aside></div><div className="payment-disclaimer"><strong>Important:</strong> Opening WhatsApp does not prove that a message was sent, and a screenshot does not prove payment. GIWA staff must verify the bank transaction before marking this order paid.</div></main></div>
}
