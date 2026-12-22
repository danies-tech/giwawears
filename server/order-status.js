// Single source of truth for which order status changes are allowed.
// Used by the API to reject bad changes and by the admin page to show only
// valid choices. Each status may step back one stage to correct a mis-click.
// CANCELLED is final because cancelling returns the order's stock.
export const ORDER_STATUS_TRANSITIONS = {
  PENDING_PAYMENT: ['PAYMENT_REVIEW', 'PAID', 'CANCELLED'],
  PAYMENT_REVIEW: ['PENDING_PAYMENT', 'PAID', 'CANCELLED'],
  PAID: ['PAYMENT_REVIEW', 'PROCESSING', 'CANCELLED'],
  PROCESSING: ['PAID', 'SHIPPED', 'CANCELLED'],
  SHIPPED: ['PROCESSING', 'DELIVERED'],
  DELIVERED: ['SHIPPED'],
  CANCELLED: [],
}

export function canChangeOrderStatus(from, to) {
  return (ORDER_STATUS_TRANSITIONS[from] || []).includes(to)
}
