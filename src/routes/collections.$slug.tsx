import { createRoute, Link } from '@tanstack/react-router'
import { Route as rootRoute } from './__root'
import { StoreHeader } from '../components/layout/StoreHeader'
import { StoreProductCard } from '../components/catalog/StoreProductCard'
import { fetchProducts } from '../services/catalog'
import type { Product } from '../types/catalog'
import { useEffect, useState } from 'react'
import '../styles/store.css'

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/collections/$slug', component: CollectionDetailRoute })
function CollectionDetailRoute() { const { slug } = Route.useParams(); const [products, setProducts] = useState<Product[]>([]); useEffect(() => { fetchProducts().then(setProducts) }, []); const visible = slug === 'outerwear' ? products.filter(item => item.category === 'Jackets') : products; return <div className="store-page"><StoreHeader /><main className="collection-detail"><Link className="store-back" to="/collections">← All collections</Link><p className="store-overline">COLLECTION 001</p><h1>{slug === 'outerwear' ? 'Outerwear / Presence' : 'The Heritage Form'}</h1><p className="collection-lede">{slug === 'outerwear' ? 'Jackets designed to carry presence through every layer.' : 'Contemporary pieces rooted in identity, crafted for expression, and designed to last.'}</p><div className="store-grid">{visible.map(product => <StoreProductCard key={product.id} product={product} />)}</div></main></div> }
