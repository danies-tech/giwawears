import { useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useBag } from '../../stores/bag'
import { useAuth } from '../../lib/customer-auth'
import { CartDrawer } from '../cart/CartDrawer'
import '../../styles/header.css'

const links = [
  { to: '/shop', label: 'Shop' },
  { to: '/collections', label: 'Collections' },
  { to: '/studio', label: 'Studio', badge: 'New' },
  { to: '/lookbook', label: 'Lookbook' },
  { to: '/story', label: 'Our story' },
] as const

// One header for every page. It stays pinned to the top while scrolling, and on
// phones the links move to a second row under the logo instead of disappearing.
// "overlay" sits transparent over the home hero until the visitor scrolls.
export function StoreHeader({ variant = 'solid' }: { variant?: 'solid' | 'overlay' }) {
  const bag = useBag()
  const { session } = useAuth()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    if (variant !== 'overlay') return
    const update = () => setScrolled(window.scrollY > 40)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [variant])
  return <>
    <header className={`site-header site-header--${variant}${scrolled ? ' is-scrolled' : ''}`}>
      <Link className="site-header__brand" to="/" aria-label="GIWA WEARS home">
        <img src="/images/giwa-elephant.png" alt="" /><span>GIWA<small>W E A R S</small></span>
      </Link>
      <nav className="site-header__nav" aria-label="Main navigation">
        {links.map(link => <Link key={link.to} to={link.to} activeProps={{ className: 'active' }}>{link.label}{'badge' in link && <b>{link.badge}</b>}</Link>)}
      </nav>
      <div className="site-header__actions">
        <Link to="/shop" aria-label="Search the collection" title="Search">⌕</Link>
        <Link className="site-header__account" to={session ? '/account' : '/login'}>{session ? 'Account' : 'Sign in'}</Link>
        <button type="button" aria-label={`Shopping bag, ${bag.count} items`} onClick={() => setDrawerOpen(true)}>♧<span>{bag.count}</span></button>
      </div>
    </header>
    <CartDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
  </>
}
