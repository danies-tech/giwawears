import { useEffect, useMemo, useState } from 'react'
import { createRoute, Link } from '@tanstack/react-router'
import { Route as rootRoute } from './__root'
import { StoreHeader } from '../components/layout/StoreHeader'
import { CartLine } from '../components/cart/CartDrawer'
import { fetchProducts } from '../services/catalog'
import { formatNaira } from '../lib/currency'
import { useBag } from '../stores/bag'
import type { Product } from '../types/catalog'
import '../styles/cart.css'

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/cart', component: CartRoute })

function CartRoute() {
  const bag = useBag()
  const [products, setProducts] = useState<Product[]>([])
  useEffect(() => { fetchProducts().then(setProducts).catch(() => setProducts([])) }, [])
  const catalogue = useMemo(() => new Map(products.map(product => [product.id, product])), [products])
  const checkedItems = bag.items.map(item => { const product = catalogue.get(item.productId); return { item, product, unavailable: !product || !product.available } })
  const validSubtotal = checkedItems.reduce((total, line) => line.unavailable || !line.product ? total : total + line.product.price * line.item.quantity, 0)
  const hasUnavailable = checkedItems.some(line => line.unavailable)
  return <div className="cart-page"><StoreHeader /><main className="cart-main"><div className="cart-page-heading"><div><p className="cart-overline">GIWA WEARS / YOUR BAG</p><h1>Your <em>bag.</em></h1></div><Link to="/shop">Continue shopping →</Link></div>{!bag.items.length ? <div className="cart-page-empty"><span>✦</span><h2>Nothing here yet.</h2><p>Your selected pieces will appear here.</p><Link className="cart-primary-button" to="/shop">Explore the collection <span>→</span></Link></div> : <div className="cart-page-layout"><section className="cart-page-lines" aria-label="Cart items">{checkedItems.map(({ item, product, unavailable }) => <CartLine key={item.lineId} item={product ? { ...item, name: product.name, image: product.image, price: product.price, available: product.available } : item} unavailable={unavailable} />)}</section><aside className="cart-summary"><p className="cart-overline">ORDER SUMMARY</p><h2>Ready when<br /><em>you are.</em></h2><div className="cart-summary-row"><span>Subtotal</span><strong>{formatNaira(validSubtotal)}</strong></div><div className="cart-summary-row"><span>Delivery</span><span>Quoted after review</span></div>{hasUnavailable ? <button className="cart-primary-button" type="button" disabled>Remove unavailable pieces <span>→</span></button> : <Link className="cart-primary-button" to="/checkout">Continue to details <span>→</span></Link>}<p className="cart-summary-note">GIWA verifies products and prices on the server. Delivery is confirmed before payment instructions are issued.</p></aside></div>}</main></div>
}
