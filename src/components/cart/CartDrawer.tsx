import { useEffect } from 'react'
import { Link } from '@tanstack/react-router'
import { formatNaira } from '../../lib/currency'
import { useBag } from '../../stores/bag'

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const bag = useBag()
  useEffect(() => { if (!open) return; const close = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close) }, [open, onClose])
  return <div className={`cart-drawer-layer ${open ? 'is-open' : ''}`} aria-hidden={!open}>
    <button className="cart-drawer-scrim" type="button" aria-label="Close cart" onClick={onClose} />
    <aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-drawer-title">
      <div className="cart-drawer-header"><div><p className="cart-overline">GIWA WEARS / BAG</p><h2 id="cart-drawer-title">Your bag <span>({bag.count})</span></h2></div><button type="button" aria-label="Close cart" onClick={onClose}>×</button></div>
      {bag.items.length ? <><div className="cart-drawer-items">{bag.items.map(item => <CartLine key={item.lineId} item={item} compact />)}</div><div className="cart-drawer-footer"><div><span>Subtotal</span><strong>{formatNaira(bag.subtotal)}</strong></div><Link className="cart-primary-button" to="/cart" onClick={onClose}>View bag <span>↗</span></Link><p>Final product availability and prices are verified server-side at checkout.</p></div></> : <div className="cart-empty"><span>✦</span><h3>Your bag is quiet.</h3><p>Add a piece from the current edit to begin.</p><Link to="/shop" onClick={onClose}>Explore the collection ↗</Link></div>}
    </aside>
  </div>
}

export function CartLine({ item, compact = false, unavailable = false }: { item: ReturnType<typeof useBag>['items'][number]; compact?: boolean; unavailable?: boolean }) {
  const bag = useBag()
  return <article className={`cart-line ${compact ? 'is-compact' : ''} ${unavailable ? 'is-unavailable' : ''}`}><img src={item.image} alt={item.name} /><div className="cart-line-copy"><h3>{item.name}</h3><p>{item.size} / {item.color}</p>{unavailable && <span className="cart-line-warning">Unavailable — remove to continue</span>}<div className="cart-line-bottom"><div className="cart-quantity"><button type="button" aria-label={`Decrease ${item.name} quantity`} onClick={() => bag.updateQuantity(item.lineId, item.quantity - 1)}>−</button><span>{item.quantity}</span><button type="button" aria-label={`Increase ${item.name} quantity`} onClick={() => bag.updateQuantity(item.lineId, item.quantity + 1)}>+</button></div><strong>{formatNaira(item.price * item.quantity)}</strong></div><button className="cart-remove" type="button" onClick={() => bag.remove(item.lineId)}>Remove</button></div></article>
}
