import { useLayoutEffect, useRef, useState } from 'react'
import { createRoute, Link } from '@tanstack/react-router'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Route as rootRoute } from './__root'
import { fetchProducts } from '../services/catalog'
import { addToBag, useBag } from '../stores/bag'
import { formatNaira } from '../lib/currency'
import type { Product } from '../types/catalog'
import { CartDrawer } from '../components/cart/CartDrawer'
import '../styles/home.css'

gsap.registerPlugin(ScrollTrigger)

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/', component: HomeRoute })

function HomeRoute() {
  const root = useRef<HTMLDivElement>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [notice, setNotice] = useState('')
  const bag = useBag()
  useLayoutEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const context = gsap.context(() => {
      if (reduced) {
        gsap.set('.cinematic-intro', { display: 'none' })
        gsap.set('.home-shell, .hero-reveal, .motion-reveal', { clearProps: 'all', autoAlpha: 1, y: 0 })
        return
      }
      gsap.timeline({ defaults: { ease: 'power3.out' } }).to('.intro-mark', { scale: 1.08, opacity: 1, duration: .5 }).to('.intro-wordmark', { opacity: 1, y: 0, duration: .4 }).to('.cinematic-intro', { autoAlpha: 0, duration: .5, delay: .1, onComplete: () => gsap.set('.cinematic-intro', { display: 'none' }) }).from('.hero-reveal', { autoAlpha: 0, y: 42, stagger: .08, duration: .5 }, '-=.25')
      gsap.utils.toArray<HTMLElement>('.motion-reveal').forEach(element => gsap.from(element, { autoAlpha: 0, y: 48, duration: .85, ease: 'power3.out', scrollTrigger: { trigger: element, start: 'top 82%', once: true } }))
      gsap.to('.hero-image', { yPercent: -8, ease: 'none', scrollTrigger: { trigger: '.cinematic-hero', start: 'top top', end: 'bottom top', scrub: true } })
      gsap.to('.floating-garment', { y: -18, rotate: 1.2, duration: 3.4, repeat: -1, yoyo: true, ease: 'sine.inOut' })
      gsap.to('.gold-orbit', { rotate: 360, duration: 24, repeat: -1, ease: 'none' })
    }, root)
    return () => context.revert()
  }, [])
  useLayoutEffect(() => { fetchProducts().then(setProducts).catch(() => setNotice('Catalogue preview unavailable')) }, [])
  const featured = products.slice(0, 3)
  function notify(message: string) { setNotice(message); window.setTimeout(() => setNotice(''), 2600) }
  return <div ref={root} className="home-page"><div className="cinematic-intro" aria-label="Loading GIWA WEARS"><div className="intro-mark"><img src="/images/giwa-elephant.png" alt="GIWA" /></div><div className="intro-wordmark">GIWA <span>WEARS</span></div><p>WEAR YOUR STORY™</p></div><div className="home-shell"><HomeHeader count={bag.count} /><main>
    <section className="cinematic-hero" aria-labelledby="hero-title"><div className="hero-image" /><div className="hero-vignette" /><div className="hero-content"><p className="hero-kicker hero-reveal">NEW DROP / 2026</p><p className="hero-collection hero-reveal">G I W A / C O L L E C T I O N 0 0 1</p><h1 id="hero-title" className="hero-title"><span className="hero-reveal">WEAR</span><span className="hero-reveal">YOUR</span><em className="hero-reveal">STORY.</em></h1><p className="hero-description hero-reveal">Contemporary African menswear.<br />Tailored for character, culture and everyday distinction.</p><div className="hero-actions hero-reveal"><Link className="luxury-button luxury-button-gold" to="/shop">Explore collection <span>→</span></Link><Link className="luxury-button luxury-button-line" to="/story">Discover GIWA <span>↗</span></Link></div></div><div className="hero-index"><span>01</span><i /><span>03</span></div></section>
    <section className="home-section featured-section" id="collection"><div className="section-intro motion-reveal"><div><p className="home-overline">SHOP GIWA / THE CURRENT EDIT</p><h2>The <em>Current Edit.</em></h2></div><p>A considered selection of modern silhouettes, premium fabrics, and the GIWA identity in every detail.</p></div><div className="featured-grid">{featured.length ? featured.map(product => <HomeProductCard key={product.id} product={product} onAdd={() => notify(`${product.name} added to your bag`)} />) : <LoadingCards />}</div><div className="section-end motion-reveal"><span>01 — 03</span><Link to="/shop">Discover the full collection →</Link></div></section>
    <section className="story-section home-section" id="story"><div className="story-copy motion-reveal"><p className="home-overline">THE GIWA POINT OF VIEW</p><h2>Strength.<br /><em>Wisdom.</em><br />Individuality.</h2><p>Like the elephant, GIWA is grounded in strength and guided by wisdom. We create contemporary garments for people who move with intention and wear their story without compromise.</p><a className="text-link" href="#details">Explore our story <span>→</span></a></div><div className="story-emblem motion-reveal"><img src="/images/giwa-elephant.png" alt="GIWA elephant emblem" /><span>IDENTITY / CRAFT / LEGACY</span></div></section>
    <section className="floating-section home-section" id="showcase"><div className="floating-copy motion-reveal"><p className="home-overline">THE FLOATING EDIT</p><h2>Made to<br /><em>move.</em></h2><p>Quiet structure. Considered detail. A closer look at the pieces shaping Collection 001.</p></div><div className="floating-stage motion-reveal"><span className="gold-orbit" /><img className="floating-garment" src="/images/ivory-jacket.png" alt="Ivory zip pocket jacket" /><p>IVORY ZIP POCKET JACKET / 01</p></div></section>
    <section className="details-section home-section" id="details"><div className="section-intro motion-reveal"><div><p className="home-overline">THE DETAILS</p><h2>Every thread<br /><em>has a point of view.</em></h2></div><p>Authentic texture, signature embroidery, and the small decisions that make a GIWA piece feel like yours.</p></div><div className="details-grid"><Detail image="/images/heritage-campaign.jpeg" label="01 / EMBROIDERY" title="The elephant mark" /><Detail image="/images/marbled-shirt.png" label="02 / FABRIC" title="Texture in motion" /><Detail image="/images/brown-jacket.png" label="03 / STRUCTURE" title="Built for presence" /></div></section>
    <section className="studio-section home-section" id="studio"><div className="studio-image motion-reveal"><img src="/images/heritage-shirt.jpeg" alt="GIWA heritage shirt" /><span className="studio-stamp">COMING<br />SOON</span></div><div className="studio-copy motion-reveal"><p className="home-overline">GIWA STUDIO / PREVIEW</p><h2>Design your<br /><em>identity.</em></h2><p>Our future studio will let you shape fabric, colour, fit, and details around the way you move through the world.</p><div className="preview-note">Preview only — customization is not available in this milestone.</div><Link className="luxury-button luxury-button-line" to="/studio">Enter GIWA Studio <span>→</span></Link></div></section>
    <section className="lookbook-section home-section" id="lookbook"><div className="section-intro motion-reveal"><div><p className="home-overline">LOOKBOOK / COLLECTION 001</p><h2>Scenes from<br /><em>the edit.</em></h2></div><Link className="text-link" to="/lookbook">View lookbook →</Link></div><div className="lookbook-grid"><img className="lookbook-tall motion-reveal" src="/images/heritage-shirt.jpeg" alt="Model wearing GIWA heritage shirt" /><img className="motion-reveal" src="/images/emerald-jacket.png" alt="Emerald zip pocket jacket" /><img className="motion-reveal" src="/images/ivory-jacket.png" alt="Ivory zip pocket jacket" /><img className="lookbook-wide motion-reveal" src="/images/heritage-campaign.jpeg" alt="GIWA campaign details" /></div></section>
    <section className="newsletter-section home-section" id="newsletter"><div className="newsletter-card motion-reveal"><p className="home-overline">THE GIWA LETTER</p><h2>Stay close<br /><em>to the story.</em></h2><p>New drops, studio news, and the ideas behind the pieces.</p><form onSubmit={event => { event.preventDefault(); notify('Newsletter preview — subscription is not connected yet') }}><label className="sr-only" htmlFor="newsletter-email">Email address</label><input id="newsletter-email" type="email" required placeholder="Your email address" /><button className="luxury-button luxury-button-gold" type="submit">Join the letter <span>→</span></button></form><small>Preview only — newsletter backend not configured.</small></div></section>
  </main><HomeFooter /></div>{notice && <div className="home-notice" role="status" aria-live="polite">{notice}</div>}</div>
}

function HomeHeader({ count }: { count: number }) { const [drawerOpen, setDrawerOpen] = useState(false); return <><header className="home-header"><Link className="home-brand" to="/" aria-label="GIWA WEARS home"><img src="/images/giwa-elephant.png" alt="" /><span>GIWA<small>W E A R S</small></span></Link><nav aria-label="Main navigation"><Link className="active" to="/shop">Shop</Link><Link to="/collections">Collections</Link><Link to="/studio">Studio <b>New</b></Link><Link to="/lookbook">Lookbook</Link><Link to="/story">Our story</Link></nav><div className="home-actions"><button aria-label="Search collection" onClick={() => undefined}>⌕</button><button aria-label="Account">◎</button><button onClick={() => setDrawerOpen(true)} aria-label="Shopping bag">♧<span>{count}</span></button></div></header><CartDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} /></> }
function HomeProductCard({ product, onAdd }: { product: Product; onAdd: () => void }) { return <article className="home-product-card motion-reveal"><div className="home-product-image"><img src={product.image} alt={product.name} />{product.tag && <span className="product-badge">{product.tag}</span>}<button className="product-heart" aria-label={`Save ${product.name}`}>♡</button></div><div className="home-product-meta"><div><h3>{product.name}</h3><p>Signature cut · Premium build</p></div><strong>{formatNaira(product.price)}</strong></div><button className="product-add" onClick={() => { addToBag(product, product.sizes[0] || 'Standard', product.color); onAdd() }} aria-label={`Add ${product.name} to bag`}>→</button></article> }
function Detail({ image, label, title }: { image: string; label: string; title: string }) { return <article className="detail-card motion-reveal"><img src={image} alt={title} /><div><p>{label}</p><h3>{title}</h3></div></article> }
function LoadingCards() { return <>{[1, 2, 3].map(item => <div className="home-loading-card" key={item}><span /></div>)}</> }
function HomeFooter() { return <footer className="home-footer"><div className="home-brand"><img src="/images/giwa-elephant.png" alt="" /><span>GIWA<small>W E A R S</small></span></div><p>WEAR YOUR STORY™</p><div><Link to="/shop">Shop</Link><Link to="/story">Our story</Link><a href="#newsletter">Contact</a></div><small>© 2026 GIWA WEARS</small></footer> }
