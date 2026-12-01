import { createRoute, Link } from '@tanstack/react-router'
import { Route as rootRoute } from './__root'
import { StoreHeader } from '../components/layout/StoreHeader'
import '../styles/brand-pages.css'

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/lookbook', component: LookbookRoute })

function LookbookRoute() { return <div className="brand-page lookbook-page"><StoreHeader /><main>
  <section className="lookbook-hero"><div><p className="brand-overline">LOOKBOOK / COLLECTION 001</p><h1>Scenes from<br /><em>the edit.</em></h1><p>A visual study of the garments, textures, and attitude behind GIWA WEARS.</p><Link className="brand-button brand-button-gold" to="/shop">Shop the current edit <span>↗</span></Link></div><img src="/images/heritage-shirt.jpeg" alt="Model wearing the GIWA heritage shirt" /><span className="lookbook-page-number">01 / 04</span></section>
  <section className="lookbook-gallery" aria-label="GIWA Collection 001 lookbook"><figure className="lookbook-feature"><img src="/images/heritage-campaign.jpeg" alt="GIWA campaign detail" /><figcaption><span>01 / THE HERITAGE FORM</span><strong>Made for presence.</strong></figcaption></figure><figure><img src="/images/emerald-jacket.png" alt="Emerald zip pocket jacket" /><figcaption><span>02 / COLOUR</span><strong>Quiet confidence.</strong></figcaption></figure><figure><img src="/images/ivory-jacket.png" alt="Ivory zip pocket jacket" /><figcaption><span>03 / STRUCTURE</span><strong>Light, considered, precise.</strong></figcaption></figure><figure className="lookbook-wide"><img src="/images/brown-jacket.png" alt="Heritage brown field jacket" /><figcaption><span>04 / THE LAYER</span><strong>Carry the story forward.</strong></figcaption></figure></section>
  <section className="brand-section lookbook-close"><p className="brand-overline">COLLECTION 001</p><h2>Wear the moment.<br /><em>Keep the meaning.</em></h2><Link className="brand-button brand-button-line" to="/collections">Discover the collection <span>↗</span></Link></section>
 </main><footer className="brand-footer"><div className="store-brand"><img src="/images/giwa-elephant.png" alt="" /><span>GIWA<small>W E A R S</small></span></div><p>WEAR YOUR STORY™</p><span>LOOKBOOK / COLLECTION 001</span></footer></div> }
