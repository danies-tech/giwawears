import { useState } from 'react'
import { buildDeliveryQuoteMessage, makeDeliveryQuoteWhatsAppUrl } from '../lib/whatsapp'
import type { CheckoutOrder } from '../types/catalog'

export function DeliveryWhatsApp({ order }: { order: CheckoutOrder }) {
  const [notice, setNotice] = useState('')
  const url = makeDeliveryQuoteWhatsAppUrl(order)
  const message = buildDeliveryQuoteMessage(order)
  async function copy() {
    try { await navigator.clipboard.writeText(message); setNotice('Order summary copied.') }
    catch { setNotice('Unable to copy automatically. Please select and copy the summary below.') }
  }
  return <div className="payment-pending"><strong>Delivery will be confirmed on WhatsApp.</strong><p>Your order is saved. Send the prefilled summary to GIWA so we can discuss delivery and confirm the final amount. Do not transfer money until it is confirmed.</p>
    {url ? <a className="checkout-button" href={url} target="_blank" rel="noreferrer">Send order on WhatsApp <span>-&gt;</span></a> : <p role="status">WhatsApp contact is unavailable. Keep your order reference and contact GIWA.</p>}
    <p className="payment-note">Your order details are already filled in. Press Send in WhatsApp to share them with GIWA. Opening WhatsApp alone does not send the message.</p>
    <details><summary>WhatsApp did not open?</summary><p>Copy the summary and paste it into your conversation with GIWA{url ? ` at +${new URL(url).pathname.slice(1)}` : ''}.</p><button type="button" onClick={() => void copy()}>Copy order summary</button><pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{message}</pre></details>{notice && <p role="status">{notice}</p>}
  </div>
}
