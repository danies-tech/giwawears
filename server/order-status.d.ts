export type OrderStatus = 'PENDING_PAYMENT' | 'PAYMENT_REVIEW' | 'PAID' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED'
export const ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]>
export function canChangeOrderStatus(from: string, to: string): boolean
