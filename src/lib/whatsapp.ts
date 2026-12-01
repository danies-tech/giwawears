import { formatNaira } from './currency'
import type { CheckoutOrder } from '../types/catalog'

export function canPayOrder(order: CheckoutOrder) {
  return order.status === 'PENDING_PAYMENT' || order.status === 'PAYMENT_REVIEW'
}

export function payableNow(order: CheckoutOrder) {
  if (!canPayOrder(order)) return null
  const amount = order.paymentScope === 'garments_only' ? order.subtotal : order.deliveryCharge != null ? order.total : null
  return amount != null && Number.isFinite(amount) && amount >= 0 ? amount : null
}

export function buildWhatsAppMessage(order: CheckoutOrder) {
  const items = order.items.map(item => [`${item.productName || item.name}`, `Size: ${item.selectedSize}`, `Color: ${item.selectedColor}`, `Quantity: ${item.quantity}`, `Unit Price: ${formatNaira(item.unitPrice)}`, `Subtotal: ${formatNaira(item.lineTotal)}`].join('\n')).join('\n\n')
  const customer = [`Full Name: ${order.customer.name}`, `Phone: ${order.customer.phone}`, ...(order.customer.email ? [`Email: ${order.customer.email}`] : [])].join('\n')
  const delivery = [`State: ${order.delivery.state}`, `City: ${order.delivery.city}`, `Full Address: ${order.delivery.address}`, ...(order.delivery.instructions ? [`Instructions: ${order.delivery.instructions}`] : [])].join('\n')
  return ['🐘 GIWA WEARS — PAYMENT CONFIRMATION', '', 'Hello GIWA,', '', order.paymentScope === 'garments_only' ? 'I have completed my bank transfer for the garments only.' : 'I have completed my bank transfer.', 'Please verify my order.', '', 'ORDER REFERENCE:', order.reference, '', 'CUSTOMER INFORMATION', customer, '', 'DELIVERY INFORMATION', delivery, '', 'ORDER DETAILS', items, '', 'PAYMENT SUMMARY', ...(order.paymentScope === 'garments_only' ? [`Garment amount paid: ${formatNaira(order.subtotal)}`, 'Delivery is charged separately. Please discuss delivery on WhatsApp when the package is ready.', 'Final total including delivery: Not yet confirmed.'] : [`Products: ${formatNaira(order.subtotal)}`, `Delivery: ${formatNaira(order.deliveryCharge!)}`, `Total: ${formatNaira(order.total!)}`]), '', 'Payment Method: Bank Transfer', '', 'I will attach my payment receipt.', '', 'Thank you for shopping with GIWA WEARS.', '', 'WEAR YOUR STORY.'].join('\n')
}

export function makeWhatsAppUrl(order: CheckoutOrder) {
  const configured = order.payment.whatsappNumber?.trim()
  if (!configured || !/^\+?[\d\s()-]+$/.test(configured)) return null
  const number = configured.replace(/\D/g, '')
  if (!/^[1-9]\d{7,14}$/.test(number) || payableNow(order) === null) return null
  return `https://wa.me/${number}?text=${encodeURIComponent(buildWhatsAppMessage(order))}`
}

export function buildDeliveryQuoteMessage(order: CheckoutOrder) {
  const items = order.items.map(item => [item.productName || item.name, `Size: ${item.selectedSize}`, `Color: ${item.selectedColor}`, `Quantity: ${item.quantity}`, `Unit Price: ${formatNaira(item.unitPrice)}`, `Subtotal: ${formatNaira(item.lineTotal)}`].join('\n')).join('\n\n')
  return ['🐘 GIWA WEARS — ORDER & DELIVERY REQUEST', '', 'Hello GIWA,', '', 'I have placed this order. Please confirm delivery arrangements and the delivery charge on WhatsApp before I make payment.', '', 'ORDER REFERENCE:', order.reference, '', 'CUSTOMER INFORMATION', `Full Name: ${order.customer.name}`, `Phone: ${order.customer.phone}`, ...(order.customer.email?.trim() ? [`Email: ${order.customer.email}`] : []), '', 'DELIVERY INFORMATION', `State: ${order.delivery.state}`, `City: ${order.delivery.city}`, `Full Address: ${order.delivery.address}`, ...(order.delivery.instructions?.trim() ? [`Instructions: ${order.delivery.instructions}`] : []), '', 'ORDER DETAILS', items, '', 'ORDER SUMMARY', `Products subtotal: ${formatNaira(order.subtotal)}`, 'Delivery charge: To be confirmed by GIWA on WhatsApp.', 'Total payable: Awaiting delivery confirmation.', '', 'This is an order request, not a payment confirmation.', '', 'WEAR YOUR STORY.'].join('\n')
}

export function makeDeliveryQuoteWhatsAppUrl(order: CheckoutOrder) {
  if (!canPayOrder(order) || order.paymentScope === 'garments_only' || (order.total != null && order.deliveryCharge != null)) return null
  const configured = order.payment.whatsappNumber?.trim()
  if (!configured || !/^\+?[\d\s()-]+$/.test(configured)) return null
  const number = configured.replace(/\D/g, '')
  if (!/^[1-9]\d{7,14}$/.test(number)) return null
  return `https://wa.me/${number}?text=${encodeURIComponent(buildDeliveryQuoteMessage(order))}`
}
