export function SiteHeader({ count }: { count: number }) {
  return <header className="topbar">
    <a className="brand" href="#home" aria-label="GIWA WEARS home"><img src="/images/giwa-elephant.png" alt="" /><span className="brand-name">GIWA<small>W E A R S</small></span></a>
    <button className="menu-toggle" aria-label="Open menu"><span /><span /></button>
    <nav className="main-nav" aria-label="Main navigation"><a className="nav-shop" href="#shop">Shop⌄</a><a href="#shop">Collections</a><a href="#craft">Lookbook</a><a href="#story">Our story</a></nav>
    <div className="nav-actions"><button className="icon-button" aria-label="Search collection">⌕</button><a className="icon-button" href="/account" aria-label="Account">Account</a><button className="icon-button" aria-label="Shopping bag">♧<span className="cart-count">{count}</span></button></div>
  </header>
}


