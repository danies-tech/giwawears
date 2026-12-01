export type Product = {
  id: string
  name: string
  category: string
  price: number
  currency: 'NGN'
  color: string
  image: string
  fit: 'model' | 'contain'
  tag?: string
  sizes: string[]
  available: boolean
}

export type ProductFilters = {
  query: string
  category: string
  color: string
  size: string
  sort: 'newest' | 'price-low' | 'price-high' | 'name'
}

export type PaymentSettings = {
  bankDetails: { bankName: string; accountName: string; accountNumber: string } | null
  whatsappNumber: string | null
}

export type CheckoutOrder = {
  paymentScope?: 'garments_only' | 'full_order'
  reference: string
  accessToken: string
  createdAt: string
  status: string
  currency: 'NGN'
  customer: { name: string; email: string | null; phone: string }
  delivery: { state: string; city: string; address: string; instructions?: string }
  items: Array<{ productId: string; productName?: string; name?: string; selectedSize: string; selectedColor: string; quantity: number; unitPrice: number; lineTotal: number }>
  subtotal: number
  deliveryCharge: number | null
  total: number | null
  payment: PaymentSettings
}

