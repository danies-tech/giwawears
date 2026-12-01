import { formatNaira } from '../../lib/currency'
import type { Product } from '../../types/catalog'

export function ProductCard({ product, onAdd }: { product: Product; onAdd: () => void }) {
  return <article className="product-card">
    <div className={`product-visual ${product.fit}`}><img src={product.image} alt={product.name} loading="lazy" />{product.tag && <span className="product-tag">{product.tag}</span>}<button className="favorite" aria-label={`Save ${product.name}`}>♡</button></div>
    <div className="product-info"><span className="product-name">{product.name}</span><span className="product-price">{formatNaira(product.price)}</span><button className="add-button" onClick={onAdd} aria-label={`Add ${product.name} to bag`}>→</button></div>
  </article>
}

