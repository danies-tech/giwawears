import { useEffect, useSyncExternalStore } from 'react'
import type { Product } from '../types/catalog'

export type CartItem = {
  lineId: string
  productId: string
  name: string
  image: string
  price: number
  currency: 'NGN'
  size: string
  color: string
  quantity: number
  available: boolean
}

type BagState = { items: CartItem[] }
const STORAGE_KEY = 'giwa-cart-v1'
let state: BagState = { items: [] }
let hydrated = false
const listeners = new Set<() => void>()

function emit() { listeners.forEach(listener => listener()) }
function hydrate() {
  if (hydrated || typeof window === 'undefined') return
  hydrated = true
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]') as CartItem[]
    if (Array.isArray(saved)) state = { items: saved.filter(item => item && typeof item.productId === 'string' && Number.isInteger(item.quantity) && item.quantity > 0) }
  } catch { state = { items: [] } }
  emit()
}
function persist() { if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items)) }
function commit(items: CartItem[]) { state = { items }; persist(); emit() }

export function addToBag(product: Product, size: string, color = product.color, quantity = 1) {
  const lineId = `${product.id}:${size}:${color}`
  const existing = state.items.find(item => item.lineId === lineId)
  if (existing) {
    commit(state.items.map(item => item.lineId === lineId ? { ...item, quantity: Math.min(99, item.quantity + quantity), price: product.price, available: product.available } : item))
  } else {
    commit([...state.items, { lineId, productId: product.id, name: product.name, image: product.image, price: product.price, currency: product.currency, size, color, quantity: Math.min(99, Math.max(1, quantity)), available: product.available }])
  }
}
export function removeFromBag(lineId: string) { commit(state.items.filter(item => item.lineId !== lineId)) }
export function updateBagQuantity(lineId: string, quantity: number) { if (quantity <= 0) return removeFromBag(lineId); commit(state.items.map(item => item.lineId === lineId ? { ...item, quantity: Math.min(99, Math.max(1, Math.trunc(quantity))) } : item)) }
export function clearBag() { commit([]) }

export function useBag() {
  const snapshot = useSyncExternalStore(listener => { listeners.add(listener); return () => listeners.delete(listener) }, () => state, () => state)
  useEffect(() => { hydrate() }, [])
  const count = snapshot.items.reduce((total, item) => total + item.quantity, 0)
  const subtotal = snapshot.items.reduce((total, item) => total + item.price * item.quantity, 0)
  return { ...snapshot, count, subtotal, add: addToBag, remove: removeFromBag, updateQuantity: updateBagQuantity, clear: clearBag }
}
