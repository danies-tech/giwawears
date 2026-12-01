import { Link } from '@tanstack/react-router'
import { formatNaira } from '../../lib/currency'
import type { Product } from '../../types/catalog'

export function StoreProductCard({ product }: { product: Product }) {
  return <article className="store-product-card">
    <Link className="store-product-media" to="/products/$slug" params={{ slug: product.id }}>
      <img src={product.image} alt={product.name} loading="lazy" />
      {product.tag && <span className="store-badge">{product.tag}</span>}
      <span className="store-product-arrow" aria-hidden="true">↗</span>
    </Link>
    <div className="store-product-info">
      <div><Link to="/products/$slug" params={{ slug: product.id }}><h3>{product.name}</h3></Link><p>{product.category} · {product.color}</p></div>
      <strong>{formatNaira(product.price)}</strong>
    </div>
    <p className={`availability ${product.available ? 'is-available' : 'is-unavailable'}`}>{product.available ? 'Available to order' : 'Currently unavailable'}</p>
  </article>
}
