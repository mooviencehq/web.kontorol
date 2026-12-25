'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import {
  ArrowLeft, ArrowRight, Check, CheckCircle2, ChevronRight, Clock, Heart, LoaderCircle,
  Minus, Package, PackageCheck, Plus, Search, ShieldCheck, ShoppingBag, Store, Truck, UserRound, X,
} from 'lucide-react'
import { onlineStoreService } from '@/services/online-store.service'
import { handleError } from '@/lib/error-handler'
import { ACCOUNT_EVENT, readSessionAccount, type CustomerAccount } from '@/features/customer-account/account-store'
import { shopperService } from '@/services/shopper.service'
import '@/app/store/[tenantSlug]/store.css'

type StoreProduct = {
  id?: string
  productId?: string
  productName?: string
  name?: string
  onlinePrice?: number
  price?: number
  compareAtPrice?: number | null
  stockQty?: number
  isPurchasable?: boolean
  isPrescriptionRequired?: boolean
  isFeatured?: boolean
  available?: boolean
  images?: any
  description?: string | null
  category?: string | null
  createdAt?: string
}

type SortKey = 'featured' | 'newest' | 'price-asc' | 'price-desc'

const pid = (p: StoreProduct) => String(p.productId || p.id || '')
const pname = (p: StoreProduct) => p.productName || p.name || 'Product'
const pprice = (p: StoreProduct) => Number(p.onlinePrice ?? p.price ?? 0)
const canBuy = (p: StoreProduct) => Boolean(p.isPurchasable && p.available && !p.isPrescriptionRequired)

function productImages(product: StoreProduct): string[] {
  const raw = product.images
  if (Array.isArray(raw)) return raw.map((i) => (typeof i === 'string' ? i : i?.url)).filter(Boolean)
  if (typeof raw === 'string' && raw) return [raw]
  return []
}

function useMoney(currency: string) {
  return useMemo(() => {
    let fmt: Intl.NumberFormat
    try {
      fmt = new Intl.NumberFormat('en-NG', { style: 'currency', currency: currency || 'NGN', minimumFractionDigits: 0, maximumFractionDigits: 2 })
    } catch {
      fmt = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 0 })
    }
    return (value: number) => fmt.format(Number(value) || 0)
  }, [currency])
}

function useStored<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial)
  const loaded = useRef(false)
  useEffect(() => {
    loaded.current = false
    try {
      const raw = window.localStorage.getItem(key)
      setValue(raw ? JSON.parse(raw) : initial)
    } catch { setValue(initial) }
    loaded.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  useEffect(() => {
    if (!loaded.current) return
    try { window.localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage full or blocked */ }
  }, [key, value])
  return [value, setValue] as const
}

export default function StorefrontPage() {
  const params = useParams()
  const tenantSlug = String(params?.tenantSlug || '')
  const [config, setConfig] = useState<any>(null)
  const [products, setProducts] = useState<StoreProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [sort, setSort] = useState<SortKey>('featured')
  const [onlyWishlist, setOnlyWishlist] = useState(false)
  const [cart, setCart] = useStored<Record<string, number>>(`kontorol.cart.${tenantSlug}`, {})
  const [wishlist, setWishlist] = useStored<string[]>(`kontorol.wishlist.${tenantSlug}`, [])
  const [recentOrders, setRecentOrders] = useStored<{ id: string; number?: string; at: string }[]>(`kontorol.orders.${tenantSlug}`, [])
  const [cartOpen, setCartOpen] = useState(false)
  const [step, setStep] = useState<'bag' | 'checkout'>('bag')
  const [detail, setDetail] = useState<StoreProduct | null>(null)
  const [trackingId, setTrackingId] = useState<string | null>(null)
  const [bump, setBump] = useState(0)
  const [scrolled, setScrolled] = useState(false)
  const [account, setAccount] = useState<CustomerAccount | null>(null)

  const currency = config?.currency || 'NGN'
  const money = useMoney(currency)

  // ─── Data ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!tenantSlug) return
    let cancelled = false
    setLoading(true)
    setLoadError('')
    Promise.all([
      onlineStoreService.publicConfig(tenantSlug),
      onlineStoreService.publicProducts(tenantSlug, { limit: 100 }),
    ]).then(([storeConfig, storeProducts]) => {
      if (cancelled) return
      setConfig(storeConfig)
      setProducts(Array.isArray(storeProducts?.items) ? storeProducts.items : Array.isArray(storeProducts) ? storeProducts : [])
      if (storeConfig?.storeName) document.title = storeConfig.cms?.seoTitle || storeConfig.storeName
    }).catch((error) => {
      if (cancelled) return
      setLoadError(error?.response?.data?.message || error?.message || 'Could not load this store')
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [tenantSlug])

  useEffect(() => {
    const orderId = new URLSearchParams(window.location.search).get('orderId')
    if (orderId) setTrackingId(orderId)
  }, [])

  useEffect(() => {
    const sync = () => setAccount(readSessionAccount(tenantSlug))
    sync()
    window.addEventListener(ACCOUNT_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => {
      window.removeEventListener(ACCOUNT_EVENT, sync)
      window.removeEventListener('storage', sync)
    }
  }, [tenantSlug])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const lock = cartOpen || Boolean(detail) || Boolean(trackingId)
    document.body.style.overflow = lock ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [cartOpen, detail, trackingId])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (detail) setDetail(null)
      else if (cartOpen) setCartOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [cartOpen, detail])

  // ─── Derived ───────────────────────────────────────────────────────
  const byId = useMemo(() => new Map(products.map((p) => [pid(p), p])), [products])
  const categories = useMemo(() => {
    const names = Array.from(new Set(products.map((p) => p.category).filter(Boolean) as string[])).sort()
    return names.length ? ['All', ...names] : []
  }, [products])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    let list = products.filter((p) =>
      (!q || pname(p).toLowerCase().includes(q) || String(p.category || '').toLowerCase().includes(q))
      && (category === 'All' || p.category === category)
      && (!onlyWishlist || wishlist.includes(pid(p))))
    if (sort === 'price-asc') list = [...list].sort((a, b) => pprice(a) - pprice(b))
    else if (sort === 'price-desc') list = [...list].sort((a, b) => pprice(b) - pprice(a))
    else if (sort === 'newest') list = [...list].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    else list = [...list].sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)) || Number(canBuy(b)) - Number(canBuy(a)))
    return list
  }, [products, query, category, sort, onlyWishlist, wishlist])

  const featured = useMemo(() => products.filter((p) => p.isFeatured && canBuy(p)).slice(0, 4), [products])

  const cartItems = useMemo(() => Object.entries(cart).flatMap(([id, quantity]) => {
    const product = byId.get(id)
    return product && quantity > 0 ? [{ id, quantity: Math.min(quantity, Math.max(0, Number(product.stockQty || 0))), product }] : []
  }).filter((i) => i.quantity > 0), [cart, byId])
  const cartCount = cartItems.reduce((s, i) => s + i.quantity, 0)
  const subtotal = cartItems.reduce((s, i) => s + pprice(i.product) * i.quantity, 0)

  // ─── Actions ───────────────────────────────────────────────────────
  const addToCart = useCallback((product: StoreProduct, qty = 1, open = true) => {
    const id = pid(product)
    if (!id || !canBuy(product)) return
    const max = Math.max(0, Number(product.stockQty || 0))
    setCart((c) => ({ ...c, [id]: Math.min((c[id] || 0) + qty, max) }))
    setBump((b) => b + 1)
    if (open) { setStep('bag'); setCartOpen(true) }
  }, [setCart])

  function setQty(id: string, qty: number) {
    const max = Math.max(0, Number(byId.get(id)?.stockQty || 0))
    setCart((c) => {
      const next = { ...c }
      if (qty <= 0) delete next[id]
      else next[id] = Math.min(qty, max)
      return next
    })
  }

  function toggleWish(id: string) {
    setWishlist((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]))
  }

  async function onOrderPlaced(order: any) {
    setCart({})
    setCartOpen(false)
    setStep('bag')
    if (order?.id) {
      setRecentOrders((list) => [{ id: order.id, number: order.orderNumber, at: new Date().toISOString() }, ...list.filter((o) => o.id !== order.id)].slice(0, 5))
      if (account) {
        try { await shopperService.linkOrder(tenantSlug, order.id) } catch { /* ignore */ }
      }
    }
    if (order?.payment?.authorizationUrl) {
      window.location.assign(order.payment.authorizationUrl)
      return
    }
    if (order?.id) setTrackingId(order.id)
  }

  const accent = config?.accentColor || config?.themeColor || '#5b3fd1'
  const style = { '--store-accent': accent, fontFamily: config?.fontFamily || undefined } as React.CSSProperties
  const cms = config?.cms || {}

  if (loading) return <StoreSkeleton />
  if (loadError) {
    return (
      <main className="sf-state">
        <div className="sf-state-card"><Store size={34} /><h1>Store unavailable</h1><p>{loadError}</p></div>
      </main>
    )
  }
  if (config?.status && config.status !== 'active') {
    return (
      <main className="sf-state" style={style}>
        <div className="sf-state-card"><Package size={34} /><h1>Opening soon</h1><p>{config?.storeName || 'This store'} is getting ready. Check back shortly.</p></div>
      </main>
    )
  }

  return (
    <div className="sf" style={style}>
      {cms.announcement && <div className="sf-announce">{cms.announcement}</div>}

      <header className={`sf-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="sf-wrap sf-header-row">
          <button className="sf-brand" type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            {config?.logoUrl ? <img src={config.logoUrl} alt="" /> : <span className="sf-brand-mark">{String(config?.storeName || tenantSlug).charAt(0).toUpperCase()}</span>}
            <b>{config?.storeName || tenantSlug}</b>
          </button>
          <label className="sf-search">
            <Search size={17} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') document.getElementById('sf-shop')?.scrollIntoView({ behavior: 'smooth' }) }}
              placeholder={`Search ${config?.storeName || 'the store'}`}
              aria-label="Search products"
            />
            {query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X size={15} /></button>}
          </label>
          <div className="sf-header-actions">
            <Link
              href={`/store/${tenantSlug}/account`}
              className="sf-icon-btn"
              aria-label={account ? `Your account, ${account.name}` : 'Sign in or create an account'}
              title={account ? 'Your account' : 'Sign in'}
            >
              <UserRound size={19} />
              {account && <span className="sf-dot sf-dot-account">{account.name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join("")}</span>}
            </Link>
            {recentOrders.length > 0 && (
              <button type="button" className="sf-icon-btn" aria-label="Track my order" title="Track my order" onClick={() => setTrackingId(recentOrders[0].id)}>
                <Truck size={19} />
              </button>
            )}
            <button type="button" className={`sf-icon-btn ${onlyWishlist ? 'is-on' : ''}`} aria-label="Saved items" title="Saved items" onClick={() => { setOnlyWishlist((v) => !v); document.getElementById('sf-shop')?.scrollIntoView({ behavior: 'smooth' }) }}>
              <Heart size={19} />
              {wishlist.length > 0 && <span className="sf-dot">{wishlist.length}</span>}
            </button>
            <button type="button" className="sf-cart-btn" onClick={() => { setStep('bag'); setCartOpen(true) }} aria-label={`Open bag, ${cartCount} items`}>
              <ShoppingBag size={18} />
              <span className="sf-cart-label">Bag</span>
              <span key={bump} className={`sf-badge ${bump ? 'bump' : ''}`}>{cartCount}</span>
            </button>
          </div>
        </div>
      </header>

      <section className="sf-hero">
        {config?.coverImageUrl && <img className="sf-hero-img" src={config.coverImageUrl} alt="" fetchPriority="high" />}
        <div className="sf-hero-shade" />
        <div className="sf-wrap sf-hero-copy">
          <span className="sf-eyebrow sf-rise">{cms.eyebrow || 'Welcome'}</span>
          <h1 className="sf-rise d1">{config?.heroTitle || `Shop ${config?.storeName || 'our collection'}`}</h1>
          <p className="sf-rise d2">{config?.description || 'Quality products, delivered to your door or ready for pickup.'}</p>
          <div className="sf-rise d3">
            <button type="button" className="sf-btn sf-btn-light" onClick={() => document.getElementById('sf-shop')?.scrollIntoView({ behavior: 'smooth' })}>
              Shop now <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </section>

      <div className="sf-trust sf-wrap">
        <span><Truck size={18} /> Delivery or pickup</span>
        <span><ShieldCheck size={18} /> Secure checkout</span>
        <span><PackageCheck size={18} /> Live stock</span>
      </div>

      {featured.length > 0 && !query && category === 'All' && !onlyWishlist && (
        <section className="sf-section sf-wrap">
          <div className="sf-section-head"><div><span>Hand-picked</span><h2>{cms.featuredLabel || 'Featured'}</h2></div></div>
          <div className="sf-grid">
            {featured.map((p, i) => (
              <ProductCard key={`f-${pid(p)}`} product={p} index={i} money={money} wished={wishlist.includes(pid(p))} inCart={cart[pid(p)] || 0}
                onOpen={() => setDetail(p)} onAdd={() => addToCart(p)} onWish={() => toggleWish(pid(p))} />
            ))}
          </div>
        </section>
      )}

      <section className="sf-section sf-wrap" id="sf-shop">
        <div className="sf-section-head">
          <div><span>{onlyWishlist ? 'Your saved items' : 'The collection'}</span><h2>{onlyWishlist ? 'Saved' : category === 'All' ? 'Shop all' : category}</h2></div>
          <div className="sf-tools">
            <small>{visible.length} {visible.length === 1 ? 'item' : 'items'}</small>
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort products">
              <option value="featured">Featured</option>
              <option value="newest">Newest</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
            </select>
          </div>
        </div>
        {(categories.length > 0 || onlyWishlist) && (
          <div className="sf-chips" role="tablist" aria-label="Categories">
            {onlyWishlist && <button type="button" className="sf-chip is-on" onClick={() => setOnlyWishlist(false)}><Heart size={13} /> Saved <X size={13} /></button>}
            {categories.map((c) => (
              <button key={c} type="button" role="tab" aria-selected={category === c} className={`sf-chip ${category === c ? 'is-on' : ''}`} onClick={() => setCategory(c)}>{c}</button>
            ))}
          </div>
        )}
        {visible.length ? (
          <div className="sf-grid">
            {visible.map((p, i) => (
              <ProductCard key={pid(p)} product={p} index={i} money={money} wished={wishlist.includes(pid(p))} inCart={cart[pid(p)] || 0}
                onOpen={() => setDetail(p)} onAdd={() => addToCart(p)} onWish={() => toggleWish(pid(p))} />
            ))}
          </div>
        ) : (
          <div className="sf-empty">
            <Search size={28} />
            <h3>{onlyWishlist ? 'Nothing saved yet' : 'No products match'}</h3>
            <p>{onlyWishlist ? 'Tap the heart on any product to save it here.' : 'Try a different search or category.'}</p>
            {(query || category !== 'All' || onlyWishlist) && <button type="button" className="sf-btn" onClick={() => { setQuery(''); setCategory('All'); setOnlyWishlist(false) }}>Clear filters</button>}
          </div>
        )}
      </section>

      <footer className="sf-footer">
        <div className="sf-wrap sf-footer-row">
          <div><b>{config?.storeName || tenantSlug}</b><small>{cms.footerText || config?.description || ''}</small></div>
          <div className="sf-footer-links">
            <Link href={`/store/${tenantSlug}/account`}>{account ? 'Your account' : 'Sign in'}</Link>
            {cms.socialLinks?.instagram && <a href={cms.socialLinks.instagram} target="_blank" rel="noreferrer">Instagram</a>}
            {cms.socialLinks?.facebook && <a href={cms.socialLinks.facebook} target="_blank" rel="noreferrer">Facebook</a>}
            {cms.socialLinks?.tiktok && <a href={cms.socialLinks.tiktok} target="_blank" rel="noreferrer">TikTok</a>}
            {recentOrders.length > 0 && <button type="button" onClick={() => setTrackingId(recentOrders[0].id)}>Track my order</button>}
          </div>
        </div>
        <div className="sf-wrap sf-powered">Powered by Kontorol</div>
      </footer>

      {cartCount > 0 && !cartOpen && (
        <button type="button" className="sf-mobile-bar" onClick={() => { setStep('bag'); setCartOpen(true) }}>
          <span><ShoppingBag size={17} /> {cartCount} {cartCount === 1 ? 'item' : 'items'}</span>
          <b>View bag · {money(subtotal)}</b>
        </button>
      )}

      {detail && (
        <ProductDetail product={detail} money={money} wished={wishlist.includes(pid(detail))} inCart={cart[pid(detail)] || 0}
          onClose={() => setDetail(null)} onWish={() => toggleWish(pid(detail))}
          onAdd={(qty) => { addToCart(detail, qty); setDetail(null) }} />
      )}

      <div className={`sf-scrim ${cartOpen ? 'is-open' : ''}`} onClick={() => setCartOpen(false)} aria-hidden />
      <aside className={`sf-drawer ${cartOpen ? 'is-open' : ''}`} aria-label="Shopping bag" aria-hidden={!cartOpen} inert={!cartOpen ? true : undefined}>
        <div className="sf-drawer-head">
          {step === 'checkout'
            ? <button type="button" className="sf-icon-btn" onClick={() => setStep('bag')} aria-label="Back to bag"><ArrowLeft size={18} /></button>
            : <span />}
          <h2>{step === 'bag' ? `Your bag (${cartCount})` : 'Checkout'}</h2>
          <button type="button" className="sf-icon-btn" onClick={() => setCartOpen(false)} aria-label="Close"><X size={19} /></button>
        </div>
        {cartItems.length === 0 ? (
          <div className="sf-drawer-empty">
            <div className="sf-empty-icon"><ShoppingBag size={28} /></div>
            <h3>Your bag is empty</h3>
            <p>Add a few things you love.</p>
            <button type="button" className="sf-btn" onClick={() => setCartOpen(false)}>Start shopping</button>
          </div>
        ) : step === 'bag' ? (
          <>
            <div className="sf-drawer-body">
              {cartItems.map(({ id, quantity, product }) => {
                const img = productImages(product)[0]
                return (
                  <div className="sf-line" key={id}>
                    <div className="sf-line-thumb">{img ? <img src={img} alt="" loading="lazy" decoding="async" /> : <Package size={18} />}</div>
                    <div className="sf-line-copy">
                      <b>{pname(product)}</b>
                      <small>{money(pprice(product))}</small>
                      <div className="sf-qty">
                        <button type="button" aria-label="Decrease" onClick={() => setQty(id, quantity - 1)}><Minus size={13} /></button>
                        <span>{quantity}</span>
                        <button type="button" aria-label="Increase" disabled={quantity >= Number(product.stockQty || 0)} onClick={() => setQty(id, quantity + 1)}><Plus size={13} /></button>
                      </div>
                    </div>
                    <div className="sf-line-end">
                      <b>{money(pprice(product) * quantity)}</b>
                      <button type="button" className="sf-link" onClick={() => setQty(id, 0)}>Remove</button>
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="sf-drawer-foot">
              <div className="sf-sum"><span>Subtotal</span><b>{money(subtotal)}</b></div>
              <small className="sf-muted">Delivery{Number(config?.taxRate) > 0 ? ' and tax' : ''} calculated at checkout.</small>
              {!account ? (
                <>
                  <p className="sf-muted" style={{ margin: '0 0 10px' }}>Sign in or create an account to place your order.</p>
                  <Link href={`/store/${tenantSlug}/account`} className="sf-btn sf-btn-block">Sign in to checkout <ArrowRight size={17} /></Link>
                </>
              ) : (
                <button type="button" className="sf-btn sf-btn-block" onClick={() => setStep('checkout')}>Checkout <ArrowRight size={17} /></button>
              )}
            </div>
          </>
        ) : (
          <Checkout tenantSlug={tenantSlug} config={config} money={money} items={cartItems} subtotal={subtotal} account={account} onPlaced={onOrderPlaced} />
        )}
      </aside>

      {trackingId && (
        <OrderTracker tenantSlug={tenantSlug} orderId={trackingId} money={money}
          onClose={() => { setTrackingId(null); if (window.location.search) window.history.replaceState(null, '', window.location.pathname) }} />
      )}
    </div>
  )
}

// ─── Product card ─────────────────────────────────────────────────────

function ProductCard({ product, index, money, wished, inCart, onOpen, onAdd, onWish }: {
  product: StoreProduct; index: number; money: (v: number) => string; wished: boolean; inCart: number
  onOpen: () => void; onAdd: () => void; onWish: () => void
}) {
  const images = productImages(product)
  const [loaded, setLoaded] = useState(false)
  const price = pprice(product)
  const compare = Number(product.compareAtPrice || 0)
  const off = compare > price ? Math.round((1 - price / compare) * 100) : 0
  const stock = Number(product.stockQty || 0)
  const buyable = canBuy(product)
  return (
    <article className="sf-card" style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}>
      <div className="sf-card-media" onClick={onOpen} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onOpen() }} aria-label={`View ${pname(product)}`}>
        {images[0] ? (
          <>
            <img className={`sf-img ${loaded ? 'is-loaded' : ''}`} src={images[0]} alt={pname(product)} loading={index < 4 ? 'eager' : 'lazy'} decoding="async" onLoad={() => setLoaded(true)} />
            {images[1] && <img className="sf-img sf-img-alt" src={images[1]} alt="" loading="lazy" decoding="async" />}
          </>
        ) : <div className="sf-img-placeholder"><Package size={30} /></div>}
        <div className="sf-tags">
          {off > 0 && <span className="sf-tag sale">-{off}%</span>}
          {!buyable && <span className="sf-tag muted">{product.isPrescriptionRequired ? 'Rx only' : 'Sold out'}</span>}
          {buyable && stock > 0 && stock <= 5 && <span className="sf-tag warn">Only {stock} left</span>}
        </div>
        {buyable && (
          <button type="button" className="sf-quick-add" onClick={(e) => { e.stopPropagation(); onAdd() }}>
            {inCart ? <><Check size={15} /> In bag ({inCart})</> : <><Plus size={15} /> Add to bag</>}
          </button>
        )}
      </div>
      <button type="button" className={`sf-wish ${wished ? 'is-on' : ''}`} aria-label={wished ? 'Remove from saved' : 'Save'} aria-pressed={wished} onClick={onWish}>
        <Heart size={16} />
      </button>
      <div className="sf-card-copy" onClick={onOpen}>
        {product.category && <small>{product.category}</small>}
        <h3>{pname(product)}</h3>
        <div className="sf-price">
          <b>{money(price)}</b>
          {off > 0 && <s>{money(compare)}</s>}
        </div>
      </div>
    </article>
  )
}

// ─── Product detail ───────────────────────────────────────────────────

function ProductDetail({ product, money, wished, inCart, onClose, onAdd, onWish }: {
  product: StoreProduct; money: (v: number) => string; wished: boolean; inCart: number
  onClose: () => void; onAdd: (qty: number) => void; onWish: () => void
}) {
  const images = productImages(product)
  const [active, setActive] = useState(0)
  const stock = Math.max(0, Number(product.stockQty || 0))
  const room = Math.max(0, stock - inCart)
  const [qty, setQty] = useState(room > 0 ? 1 : 0)
  const buyable = canBuy(product) && room > 0
  const price = pprice(product)
  const compare = Number(product.compareAtPrice || 0)
  return (
    <div className="sf-modal" role="dialog" aria-modal="true" aria-label={pname(product)} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="sf-modal-card">
        <button type="button" className="sf-icon-btn sf-modal-close" onClick={onClose} aria-label="Close"><X size={19} /></button>
        <div className="sf-pd-media">
          {images[active] ? <img key={images[active]} src={images[active]} alt={pname(product)} /> : <div className="sf-img-placeholder"><Package size={40} /></div>}
          {images.length > 1 && (
            <div className="sf-pd-thumbs">
              {images.slice(0, 6).map((src, i) => (
                <button key={src + i} type="button" className={i === active ? 'is-on' : ''} onClick={() => setActive(i)} aria-label={`Image ${i + 1}`}><img src={src} alt="" loading="lazy" /></button>
              ))}
            </div>
          )}
        </div>
        <div className="sf-pd-copy">
          {product.category && <small className="sf-eyebrow dark">{product.category}</small>}
          <h2>{pname(product)}</h2>
          <div className="sf-price lg"><b>{money(price)}</b>{compare > price && <s>{money(compare)}</s>}</div>
          <p className={`sf-stock ${stock > 5 ? 'ok' : stock > 0 ? 'low' : 'out'}`}>
            {product.isPrescriptionRequired ? 'Prescription required. Please visit the store.' : stock > 5 ? 'In stock' : stock > 0 ? `Only ${stock} left` : 'Out of stock'}
          </p>
          {product.description && <p className="sf-pd-desc">{product.description}</p>}
          {buyable ? (
            <div className="sf-pd-buy">
              <div className="sf-qty lg">
                <button type="button" aria-label="Decrease" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus size={15} /></button>
                <span>{qty}</span>
                <button type="button" aria-label="Increase" disabled={qty >= room} onClick={() => setQty((q) => Math.min(room, q + 1))}><Plus size={15} /></button>
              </div>
              <button type="button" className="sf-btn sf-btn-block" onClick={() => onAdd(qty)}>Add to bag · {money(price * qty)}</button>
            </div>
          ) : canBuy(product) && inCart > 0 ? <p className="sf-muted">All available stock is already in your bag.</p> : null}
          <button type="button" className={`sf-btn sf-btn-ghost ${wished ? 'is-on' : ''}`} onClick={onWish}><Heart size={16} /> {wished ? 'Saved' : 'Save for later'}</button>
          <ul className="sf-pd-points">
            <li><Truck size={16} /> Delivery or in-store pickup</li>
            <li><ShieldCheck size={16} /> Secure payment</li>
          </ul>
        </div>
      </div>
    </div>
  )
}

// ─── Checkout ─────────────────────────────────────────────────────────

function Checkout({ tenantSlug, config, money, items, subtotal, account, onPlaced }: {
  tenantSlug: string; config: any; money: (v: number) => string
  items: { id: string; quantity: number; product: StoreProduct }[]; subtotal: number; account?: CustomerAccount | null; onPlaced: (order: any) => void | Promise<void>
}) {
  const [customer, setCustomer] = useState({ name: '', email: '', phone: '', address: '' })
  const zones: any[] = Array.isArray(config?.deliveryZones) ? config.deliveryZones.filter((z: any) => z && z.active !== false) : []
  const [mode, setMode] = useState<'delivery' | 'pickup'>(zones.length ? 'delivery' : 'pickup')
  const [zone, setZone] = useState('')
  const methods = paymentOptions(config)
  const [payment, setPayment] = useState(methods[0]?.value || 'paystack')
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem('kontorol.buyer') || 'null')
      if (saved) setCustomer((c) => ({ ...c, ...saved }))
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    if (account) {
      setCustomer((c) => ({
        ...c,
        name: c.name || account.name || '',
        email: c.email || account.email || '',
        phone: c.phone || account.phone || '',
      }))
    }
  }, [account])

  const selectedZone = zones.find((z) => (z.id || z.name) === zone)
  const deliveryFee = mode === 'delivery' ? Number(selectedZone?.fee || 0) : 0
  const taxRate = Number(config?.taxRate || 0)
  const tax = Math.round(subtotal * taxRate) / 100
  const total = subtotal + tax + deliveryFee

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const next: Record<string, string> = {}
    if (!customer.name.trim()) next.name = 'Enter your name'
    if (!/^\S+@\S+\.\S+$/.test(customer.email.trim())) next.email = 'Enter a valid email'
    if (customer.phone.replace(/\D/g, '').length < 7) next.phone = 'Enter a valid phone number'
    if (mode === 'delivery' && !zone) next.zone = 'Choose a delivery area'
    if (mode === 'delivery' && !customer.address.trim()) next.address = 'Enter your delivery address'
    setErrors(next)
    if (Object.keys(next).length) return
    setSubmitting(true)
    try {
      window.localStorage.setItem('kontorol.buyer', JSON.stringify(customer))
      const order = await onlineStoreService.publicOrder(tenantSlug, {
        customerName: customer.name.trim(),
        customerEmail: customer.email.trim(),
        customerPhone: customer.phone.trim(),
        items: items.map((i) => ({ productId: i.id, quantity: i.quantity })),
        deliveryMode: mode,
        deliveryZone: mode === 'delivery' ? zone : undefined,
        deliveryAddress: mode === 'delivery' ? customer.address.trim() : undefined,
        paymentMethod: payment,
      })
      await onPlaced(order)
    } catch (error) {
      handleError(error, 'Could not place your order')
    } finally {
      setSubmitting(false)
    }
  }

  const field = (key: keyof typeof customer, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className={`sf-field ${errors[key] ? 'has-error' : ''}`}>
      <span>{label}</span>
      <input value={customer[key]} onChange={(e) => setCustomer({ ...customer, [key]: e.target.value })} {...props} />
      {errors[key] && <em>{errors[key]}</em>}
    </label>
  )

  return (
    <form className="sf-checkout" onSubmit={submit} noValidate>
      <div className="sf-drawer-body">
        <h3 className="sf-step-title">Contact</h3>
        {field('name', 'Full name', { autoComplete: 'name', placeholder: 'Ada Okafor' })}
        <div className="sf-two">
          {field('email', 'Email', { type: 'email', autoComplete: 'email', placeholder: 'you@example.com', readOnly: !!account, ...(account ? { 'aria-readonly': true } : {}) })}
          {field('phone', 'Phone', { type: 'tel', autoComplete: 'tel', placeholder: '080…' })}
        </div>

        <h3 className="sf-step-title">Delivery</h3>
        <div className="sf-segment">
          <button type="button" className={mode === 'delivery' ? 'is-on' : ''} disabled={!zones.length} onClick={() => setMode('delivery')}><Truck size={16} /> Delivery</button>
          <button type="button" className={mode === 'pickup' ? 'is-on' : ''} onClick={() => setMode('pickup')}><Store size={16} /> Pickup</button>
        </div>
        {mode === 'delivery' ? (
          <>
            <div className={`sf-options ${errors.zone ? 'has-error' : ''}`}>
              {zones.map((z) => {
                const value = z.id || z.name
                return (
                  <label key={value} className={`sf-option ${zone === value ? 'is-on' : ''}`}>
                    <input type="radio" name="zone" value={value} checked={zone === value} onChange={() => setZone(value)} />
                    <span>{z.name}{z.estimatedTime || z.eta ? <small>{z.estimatedTime || z.eta}</small> : null}</span>
                    <b>{Number(z.fee) ? money(Number(z.fee)) : 'Free'}</b>
                  </label>
                )
              })}
              {errors.zone && <em>{errors.zone}</em>}
            </div>
            {field('address', 'Delivery address', { autoComplete: 'street-address', placeholder: 'Street, area, landmark' })}
          </>
        ) : <p className="sf-muted">Pick up from the store once we confirm your order is ready.</p>}

        <h3 className="sf-step-title">Payment</h3>
        <div className="sf-options">
          {methods.map((m) => (
            <label key={m.value} className={`sf-option ${payment === m.value ? 'is-on' : ''}`}>
              <input type="radio" name="payment" value={m.value} checked={payment === m.value} onChange={() => setPayment(m.value)} />
              <span>{m.label}<small>{m.hint}</small></span>
            </label>
          ))}
        </div>

        <div className="sf-summary">
          {items.map((i) => <div key={i.id} className="sf-sum sm"><span>{i.quantity} × {pname(i.product)}</span><span>{money(pprice(i.product) * i.quantity)}</span></div>)}
          <div className="sf-sum"><span>Subtotal</span><span>{money(subtotal)}</span></div>
          {tax > 0 && <div className="sf-sum"><span>Tax ({taxRate}%)</span><span>{money(tax)}</span></div>}
          {mode === 'delivery' && <div className="sf-sum"><span>Delivery</span><span>{zone ? (deliveryFee ? money(deliveryFee) : 'Free') : '—'}</span></div>}
        </div>
      </div>
      <div className="sf-drawer-foot">
        <div className="sf-sum total"><span>Total</span><b>{money(total)}</b></div>
        <button type="submit" className="sf-btn sf-btn-block" disabled={submitting}>
          {submitting ? <><LoaderCircle className="sf-spin" size={17} /> Placing order…</> : payment.includes('cod') || payment === 'cash_on_delivery' ? <>Place order <ArrowRight size={17} /></> : <>Pay {money(total)} <ArrowRight size={17} /></>}
        </button>
        <small className="sf-muted sf-center"><ShieldCheck size={13} /> Payments are processed securely</small>
      </div>
    </form>
  )
}

function paymentOptions(config: any) {
  const enabled: string[] = Array.isArray(config?.paymentMethods) && config.paymentMethods.length ? config.paymentMethods : ['paystack']
  const out: { value: string; label: string; hint: string }[] = []
  if (enabled.includes('paystack') || enabled.includes('card')) out.push({ value: enabled.includes('card') ? 'card' : 'paystack', label: 'Card, bank or USSD', hint: 'Pay securely online' })
  if (enabled.includes('monnify_card')) out.push({ value: 'monnify_card', label: 'Card', hint: 'Pay securely online' })
  if (enabled.includes('transfer') || enabled.includes('monnify_transfer')) out.push({ value: enabled.includes('transfer') ? 'transfer' : 'monnify_transfer', label: 'Bank transfer', hint: 'Get account details at the next step' })
  if (enabled.includes('cod') || enabled.includes('cash_on_delivery')) out.push({ value: enabled.includes('cod') ? 'cod' : 'cash_on_delivery', label: 'Pay on delivery', hint: 'Cash or transfer when your order arrives' })
  return out.length ? out : [{ value: 'paystack', label: 'Card, bank or USSD', hint: 'Pay securely online' }]
}

// ─── Order tracking ───────────────────────────────────────────────────

const STAGES = [
  { key: 'placed', label: 'Order placed', icon: Clock },
  { key: 'confirmed', label: 'Confirmed', icon: CheckCircle2 },
  { key: 'fulfilled', label: 'Ready / on the way', icon: Truck },
  { key: 'delivered', label: 'Completed', icon: PackageCheck },
]

function stageIndex(status: string) {
  const s = String(status || '').toLowerCase()
  if (['delivered', 'completed'].includes(s)) return 3
  if (['fulfilled', 'shipped', 'ready', 'out_for_delivery', 'dispatched'].includes(s)) return 2
  if (['confirmed', 'processing', 'paid'].includes(s)) return 1
  return 0
}

function OrderTracker({ tenantSlug, orderId, money, onClose }: { tenantSlug: string; orderId: string; money: (v: number) => string; onClose: () => void }) {
  const [order, setOrder] = useState<any>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function run() {
      try {
        // Returning from the payment page: confirm the payment first.
        await onlineStoreService.verifyPublicOrderPayment(tenantSlug, orderId).catch(() => null)
        const data = await onlineStoreService.publicOrderStatus(tenantSlug, orderId)
        if (active) setOrder(data)
      } catch (e: any) {
        if (active) setError(e?.response?.data?.message || 'We could not find this order')
      }
    }
    void run()
    const timer = window.setInterval(() => {
      onlineStoreService.publicOrderStatus(tenantSlug, orderId).then((d) => { if (active) setOrder(d) }).catch(() => undefined)
    }, 20000)
    return () => { active = false; window.clearInterval(timer) }
  }, [tenantSlug, orderId])

  const cancelled = ['cancelled', 'refunded'].includes(String(order?.status || '').toLowerCase())
  const idx = order ? stageIndex(order.status) : 0
  const paid = order?.paymentStatus === 'paid'
  const awaitingPayment = order && !paid && !['cod', 'cash_on_delivery'].includes(String(order.paymentMethod)) && !cancelled

  return (
    <div className="sf-modal" role="dialog" aria-modal="true" aria-label="Order status" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="sf-modal-card sf-track">
        <button type="button" className="sf-icon-btn sf-modal-close" onClick={onClose} aria-label="Close"><X size={19} /></button>
        {!order && !error && <div className="sf-track-loading"><LoaderCircle className="sf-spin" size={26} /><p>Checking your order…</p></div>}
        {error && <div className="sf-track-loading"><Package size={28} /><p>{error}</p></div>}
        {order && (
          <>
            <div className={`sf-track-hero ${cancelled ? 'is-bad' : awaitingPayment ? 'is-wait' : ''}`}>
              <div className="sf-track-icon">{cancelled ? <X size={26} /> : awaitingPayment ? <Clock size={26} /> : <Check size={26} />}</div>
              <h2>{cancelled ? 'Order cancelled' : awaitingPayment ? 'Awaiting payment' : idx === 0 ? 'Thank you! Order received' : STAGES[idx].label}</h2>
              <p>Order <b>{order.orderNumber || order.id.slice(0, 8)}</b> · {new Date(order.createdAt).toLocaleString()}</p>
            </div>
            {!cancelled && (
              <ol className="sf-timeline">
                {STAGES.map((s, i) => {
                  const Icon = s.icon
                  return <li key={s.key} className={i < idx ? 'done' : i === idx ? 'now' : ''}><span><Icon size={15} /></span>{s.label}</li>
                })}
              </ol>
            )}
            <div className="sf-summary">
              {order.items.map((i: any) => <div key={i.productId + i.productName} className="sf-sum sm"><span>{i.quantity} × {i.productName}</span><span>{money(i.total || i.unitPrice * i.quantity)}</span></div>)}
              {order.tax > 0 && <div className="sf-sum sm"><span>Tax</span><span>{money(order.tax)}</span></div>}
              {order.deliveryFee > 0 && <div className="sf-sum sm"><span>Delivery{order.deliveryZone ? ` · ${order.deliveryZone}` : ''}</span><span>{money(order.deliveryFee)}</span></div>}
              <div className="sf-sum total"><span>Total</span><b>{money(order.total)}</b></div>
              <div className="sf-sum sm"><span>Payment</span><span className={`sf-pay ${paid ? 'ok' : ''}`}>{paid ? 'Paid' : ['cod', 'cash_on_delivery'].includes(String(order.paymentMethod)) ? 'Pay on delivery' : 'Not paid yet'}</span></div>
            </div>
            <button type="button" className="sf-btn sf-btn-block" onClick={onClose}>Continue shopping <ChevronRight size={17} /></button>
          </>
        )}
      </div>
    </div>
  )
}

// ─── Skeleton ─────────────────────────────────────────────────────────

function StoreSkeleton() {
  return (
    <div className="sf sf-skeleton" aria-busy="true" aria-label="Loading store">
      <header className="sf-header"><div className="sf-wrap sf-header-row"><span className="sk sk-brand" /><span className="sk sk-search" /><span className="sk sk-btn" /></div></header>
      <div className="sk sk-hero" />
      <div className="sf-wrap sf-section">
        <span className="sk sk-title" />
        <div className="sf-grid">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="sf-card-sk"><span className="sk sk-media" /><span className="sk sk-line" /><span className="sk sk-line short" /></div>
          ))}
        </div>
      </div>
    </div>
  )
}
