import { useEffect, useMemo, useState } from 'react'
import { createRoute, Link } from '@tanstack/react-router'
import { Route as rootRoute } from './__root'
import { StoreHeader } from '../components/layout/StoreHeader'
import { StoreProductCard } from '../components/catalog/StoreProductCard'
import { fetchProducts } from '../services/catalog'
import type { Product, ProductFilters } from '../types/catalog'
import '../styles/store.css'

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/shop', component: ShopRoute })

const colors = ['black', 'ivory', 'green', 'brown']
const sizes = ['S', 'M', 'L', 'XL', 'XXL']

function ShopRoute() {
  const [products, setProducts] = useState<Product[]>([])
  const [filters, setFilters] = useState<ProductFilters>({ query: '', category: 'All', color: 'All', size: 'All', sort: 'newest' })
  const [loading, setLoading] = useState(true)
  useEffect(() => { fetchProducts().then(setProducts).finally(() => setLoading(false)) }, [])
  const filtered = useMemo(() => products.filter(product => {
    const term = filters.query.trim().toLowerCase()
    return (!term || `${product.name} ${product.category}`.toLowerCase().includes(term)) && (filters.category === 'All' || product.category === filters.category) && (filters.color === 'All' || product.color === filters.color) && (filters.size === 'All' || product.sizes.includes(filters.size))
  }).sort((a, b) => filters.sort === 'price-low' ? a.price - b.price : filters.sort === 'price-high' ? b.price - a.price : filters.sort === 'name' ? a.name.localeCompare(b.name) : products.indexOf(a) - products.indexOf(b)), [filters, products])
  const setFilter = <K extends keyof ProductFilters>(key: K, value: ProductFilters[K]) => setFilters(current => ({ ...current, [key]: value }))
  return <div className="store-page"><StoreHeader /><main className="shop-main">
    <section className="store-hero"><div><p className="store-overline">SHOP GIWA WEARS</p><h1>The <em>Collection.</em></h1><p>Contemporary garments for a lasting identity.</p></div><Link className="store-text-link" to="/collections">Browse collections ↗</Link></section>
    <section className="shop-toolbar" aria-label="Product search and sorting"><label className="search-field"><span aria-hidden="true">⌕</span><input value={filters.query} onChange={event => setFilter('query', event.target.value)} placeholder="Search the collection..." aria-label="Search the collection" /></label><label className="sort-field">Sort by <select value={filters.sort} onChange={event => setFilter('sort', event.target.value as ProductFilters['sort'])}><option value="newest">Newest</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name</option></select></label></section>
    <div className="shop-layout"><aside className="store-filters" aria-label="Product filters"><div className="filter-heading"><h2>Filter</h2><button type="button" onClick={() => setFilters({ query: '', category: 'All', color: 'All', size: 'All', sort: 'newest' })}>Clear all</button></div><FilterGroup title="Category">{['Jackets', 'Shirts', 'Tops'].map(category => <label key={category}><input type="checkbox" checked={filters.category === category} onChange={() => setFilter('category', filters.category === category ? 'All' : category)} /> {category}</label>)}</FilterGroup><FilterGroup title="Size"><div className="filter-pills">{sizes.map(size => <button className={filters.size === size ? 'selected' : ''} key={size} type="button" onClick={() => setFilter('size', filters.size === size ? 'All' : size)}>{size}</button>)}</div></FilterGroup><FilterGroup title="Color"><div className="filter-colors">{colors.map(color => <button key={color} type="button" className={`color-dot ${color} ${filters.color === color ? 'selected' : ''}`} aria-label={color} onClick={() => setFilter('color', filters.color === color ? 'All' : color)} />)}</div></FilterGroup></aside><section className="shop-results" aria-live="polite"><div className="results-heading"><span>{loading ? 'Loading collection…' : `${filtered.length} pieces`}</span><span>Collection 001</span></div>{loading ? <div className="store-grid">{[1, 2, 3].map(item => <div className="store-skeleton" key={item} />)}</div> : filtered.length ? <div className="store-grid">{filtered.map(product => <StoreProductCard key={product.id} product={product} />)}</div> : <div className="store-empty"><h2>No pieces found.</h2><p>Try adjusting your search or filters.</p><button type="button" onClick={() => setFilters({ query: '', category: 'All', color: 'All', size: 'All', sort: 'newest' })}>Clear filters</button></div>}</section></div>
  </main></div>
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) { return <details className="filter-group" open><summary>{title}<span>⌄</span></summary><div>{children}</div></details> }
