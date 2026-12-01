import { useEffect, useMemo, useState } from 'react'
import { createRoute, Link } from '@tanstack/react-router'
import { Route as rootRoute } from './__root'
import { StoreHeader } from '../components/layout/StoreHeader'
import { StoreProductCard } from '../components/catalog/StoreProductCard'
import { fetchProduct, fetchProducts } from '../services/catalog'
import { formatNaira } from '../lib/currency'
import { useBag } from '../stores/bag'
import type { Product } from '../types/catalog'
import '../styles/store.css'

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/products/$slug', component: ProductDetailRoute })

function ProductDetailRoute() {
  const { slug } = Route.useParams()
  const [product, setProduct] = useState<Product | null>(null)
  const [all, setAll] = useState<Product[]>([])
  const [size, setSize] = useState('')
  const [quantity, setQuantity] = useState(1)
  const [notice, setNotice] = useState('')
  const [zoom, setZoom] = useState(false)
  const bag = useBag()
  useEffect(() => { fetchProduct(slug).then(item => { setProduct(item); setSize(item.sizes[0] || '') }).catch(() => setProduct(null)); fetchProducts().then(setAll) }, [slug])
  const related = useMemo(() => all.filter(item => item.id !== product?.id && item.category === product?.category).slice(0, 3), [all, product])
  if (!product) return <div className="store-page"><StoreHeader /><main className="product-missing"><h1>Piece not found.</h1><Link className="luxury-store-button" to="/shop">Return to shop</Link></main></div>
  const addToBag = () => { if (!size) { setNotice('Select a size to continue'); return } bag.add(product, size, product.color, quantity); setNotice(`${product.name} added to your bag`); setTimeout(() => setNotice(''), 2600) }
  return <div className="store-page"><StoreHeader /><main className="product-main"><Link className="store-back" to="/shop">← Back to shop</Link><div className="product-detail-layout"><section className="product-gallery" aria-label={`${product.name} gallery`}><button className={`gallery-main ${zoom ? 'zoomed' : ''}`} type="button" onClick={() => setZoom(value => !value)} aria-label={zoom ? 'Close image zoom' : 'Zoom product image'}><img src={product.image} alt={product.name} /></button><div className="gallery-note">Single approved product view · tap image to zoom</div></section><section className="product-summary"><p className="store-overline">GIWA WEARS / COLLECTION 001</p><h1>{product.name}</h1><p className="product-price-large">{formatNaira(product.price)}</p><p className="product-description">{product.category} in {product.color}. Product details are limited to the information currently approved in the catalogue.</p><div className="detail-control"><h2>Size</h2><div className="detail-options">{product.sizes.map(option => <button className={size === option ? 'selected' : ''} key={option} type="button" onClick={() => setSize(option)}>{option}</button>)}</div></div><div className="detail-control"><h2>Color</h2><div className="chosen-color"><span className={`color-dot ${product.color}`} />{product.color}</div></div><div className="detail-control quantity-control"><h2>Quantity</h2><div><button type="button" onClick={() => setQuantity(value => Math.max(1, value - 1))}>−</button><span>{quantity}</span><button type="button" onClick={() => setQuantity(value => Math.min(9, value + 1))}>+</button></div></div><button className="luxury-store-button add-to-bag" type="button" onClick={addToBag}>Add to bag <span>↗</span></button><details className="product-accord" open><summary>Size guide <span>+</span></summary><p>Available sizes for this piece: {product.sizes.join(', ')}. No garment measurements are published in the current catalogue.</p></details><details className="product-accord"><summary>Fabric & details <span>+</span></summary><p>Fabric composition, closure, and construction details are not specified in the current catalogue.</p></details><p className="product-availability">{product.available ? 'Available to order' : 'Currently unavailable'}</p></section></div><section className="related-products"><div className="related-heading"><div><p className="store-overline">YOU MAY ALSO LIKE</p><h2>Related <em>pieces.</em></h2></div><Link className="store-text-link" to="/shop">View all ↗</Link></div><div className="store-grid">{related.map(item => <StoreProductCard key={item.id} product={item} />)}</div></section></main>{notice && <div className="store-notice" role="status" aria-live="polite">{notice}</div>}</div>
}
