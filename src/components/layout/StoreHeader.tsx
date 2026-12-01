import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useBag } from '../../stores/bag'
import { CartDrawer } from '../cart/CartDrawer'

export function StoreHeader() {
  const bag = useBag()
  const [drawerOpen, setDrawerOpen] = useState(false)
  return <header className="store-header">
    <Link className="store-brand" to="/" aria-label="GIWA WEARS home">
      <img src="/images/giwa-elephant.png" alt="" /><span>GIWA<small>W E A R S</small></span>
    </Link>
    <nav aria-label="Main navigation">
      <Link to="/shop" activeProps={{ className: 'active' }}>Shop</Link>
      <Link to="/collections" activeProps={{ className: 'active' }}>Collections</Link>
      <Link to="/studio" activeProps={{ className: 'active' }}>Studio <b>New</b></Link>
      <Link to="/lookbook" activeProps={{ className: 'active' }}>Lookbook</Link>
      <Link to="/story" activeProps={{ className: 'active' }}>Our story</Link>
    </nav>
    <div className="store-actions">
      <button type="button" aria-label="Search collection">⌕</button>
      <a href="/account" aria-label="Account">Account</a>
      <button type="button" aria-label={`Shopping bag, ${bag.count} items`} onClick={() => setDrawerOpen(true)}>♧<span>{bag.count}</span></button>
    </div><CartDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
  </header>
}

