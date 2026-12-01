import { Link, Outlet, createRoute, useLocation } from '@tanstack/react-router'
import { Route as rootRoute } from './__root'
import { StoreHeader } from '../components/layout/StoreHeader'
import '../styles/store.css'

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/collections', component: CollectionsRoute })
function CollectionsRoute() { const location = useLocation(); if (location.pathname !== '/collections') return <Outlet />; return <div className="store-page"><StoreHeader /><main className="collections-main"><p className="store-overline">GIWA WEARS / COLLECTIONS</p><h1>Stories in <em>form.</em></h1><p className="collection-lede">Explore the considered worlds behind Collection 001.</p><div className="collection-list"><CollectionCard slug="collection-001" title="The Heritage Form" image="/images/heritage-shirt.jpeg" description="A study in identity, structure, and everyday distinction." /><CollectionCard slug="outerwear" title="Outerwear / Presence" image="/images/emerald-jacket.png" description="Layered silhouettes with quiet confidence." /></div></main></div> }
function CollectionCard({ slug, title, image, description }: { slug: string; title: string; image: string; description: string }) { return <Link className="collection-card" to="/collections/$slug" params={{ slug }}><img src={image} alt="" /><div><p className="store-overline">COLLECTION</p><h2>{title}</h2><p>{description}</p><span>Explore collection ↗</span></div></Link> }
