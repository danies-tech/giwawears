import type { Product } from '../types/catalog'

export async function fetchProducts(): Promise<Product[]> {
  const response = await fetch('/api/products')
  if (!response.ok) throw new Error('Catalogue unavailable')
  const data = (await response.json()) as { products: Product[] }
  return data.products
}

export async function fetchProduct(id: string): Promise<Product> {
  const response = await fetch(`/api/products/${encodeURIComponent(id)}`)
  if (!response.ok) throw new Error('Product unavailable')
  return (await response.json()) as Product
}

