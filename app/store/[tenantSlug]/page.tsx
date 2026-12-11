'use client'

import { useEffect, useMemo, useState } from 'react'
import { useParams } from 'next/navigation'
import {
  ArrowRight, Check, ChevronRight, CreditCard, Heart, LoaderCircle,
  Minus, Package, Plus, Search, ShoppingBag, Store, Truck, X,
} from 'lucide-react'
import { onlineStoreService } from '@/services/online-store.service'
import { handleError, handleSuccess } from '@/lib/error-handler'
import '@/app/store/[tenantSlug]/store.css'

type StoreProduct = {
  id?: string
  productId?: string
  productName?: string
  name?: string
  onlinePrice?: number
  price?: number
  stockQty?: number
  isPurchasable?: boolean
  isPrescriptionRequired?: boolean
  isFeatured?: boolean
  available?: boolean
  images?: any
}

export default function StorefrontPage() {
  const params = useParams()
  const routeSlug = String(params?.tenantSlug || '')
  const [tenantSlug, setTenantSlug] = useState(routeSlug)
  const [config, setConfig] = useState<any>(null)
  const [products, setProducts] = useState<StoreProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [cart, setCart] = useState<Record<string, number>>({})
  const [cartOpen, setCartOpen] = useState(false)
  const [customer, setCustomer] = useState({ name: '', email: '', phone: '', address: '' })
  const [deliveryMode, setDeliveryMode] = useState<'pickup' | 'delivery'>('delivery')
  const [deliveryZone, setDeliveryZone] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('paystack')
  const [submitting, setSubmitting] = useState(false)
  const [paymentStatus, setPaymentStatus] = useState('')

  useEffect(() => {
    const hostname = window.location.hostname.toLowerCase().replace(/\.$/, '')
    const platformHosts = new Set([
      'localhost',
      'kontorol.com',
      'www.kontorol.com',
      'app.kontorol.com',
      'api.kontorol.com',
    ])

    let hostSlug = routeSlug
    if (hostname.endsWith('.app.kontorol.com') && routeSlug) {
      hostSlug = routeSlug
    } else if (hostname.endsWith('.app.kontorol.com')) {
      hostSlug = hostname.slice(0, -'.app.kontorol.com'.length)
    } else if (!platformHosts.has(hostname) && hostname !== 'localhost' && hostname.includes('.')) {
      hostSlug = hostname
    } else if (!hostSlug) {
      hostSlug = routeSlug
    }
    setTenantSlug(hostSlug)
  }, [routeSlug])

  useEffect(() => {
    if (!tenantSlug) return
    let cancelled = false
    async function load() {
      setLoading(true)
      setLoadError('')
      try {
        const [storeConfig, storeProducts] = await Promise.all([
          onlineStoreService.publicConfig(tenantSlug),
          onlineStoreService.publicProducts(tenantSlug),
        ])
        if (cancelled) return
        setConfig(storeConfig)
        setProducts(Array.isArray(storeProducts?.items) ? storeProducts.items : Array.isArray(storeProducts) ? storeProducts : [])
      } catch (error) {
        if (cancelled) return
        setLoadError(error instanceof Error ? error.message : 'Could not load this store')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => { cancelled = true }
  }, [tenantSlug])

  useEffect(() => {
    const returnedOrderId = new URLSearchParams(window.location.search).get('orderId')
    if (!tenantSlug || !returnedOrderId) return
    let active = true
    onlineStoreService.verifyPublicOrderPayment(tenantSlug, returnedOrderId)
      .then((result) => {
        if (!active) return
        setPaymentStatus(result.paymentStatus)
        if (result.paymentStatus === 'paid') handleSuccess('Payment confirmed')
        window.history.replaceState(null, '', window.location.pathname)
      })
      .catch((error) => handleError(error, 'Could not verify payment'))
    return () => { active = false }
  }, [tenantSlug])

  useEffect(() => {
    if (!config) return
    const methods = Array.isArray(config.paymentMethods) ? config.paymentMethods : []
    if (methods.includes('card')) setPaymentMethod('card')
    else if (methods.includes('monnify_card')) setPaymentMethod('monnify_card')
    else if (methods.includes('transfer')) setPaymentMethod('transfer')
    else if (methods.includes('monnify_transfer')) setPaymentMethod('monnify_transfer')
    else if (methods.includes('cod')) setPaymentMethod('cod')
    else if (methods.includes('cash_on_delivery')) setPaymentMethod('cash_on_delivery')
    else setPaymentMethod('paystack')
  }, [config])

  const themeColor = config?.accentColor || config?.themeColor || '#5b3fd1'
  const cms = config?.cms || {}
  const featuredProducts = useMemo(() => products.filter((product) => product.isFeatured), [products])
  const cartItems = useMemo(() => Object.entries(cart).flatMap(([productId, quantity]) => {
    const product = products.find((item) => String(item.productId || item.id) === productId)
    return product ? [{ productId, quantity, product }] : []
  }), [cart, products])
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0)
  const cartTotal = cartItems.reduce((sum, item) =>
    sum + Number(item.product.onlinePrice ?? item.product.price ?? 0) * item.quantity, 0)
  const deliveryFee = deliveryMode === 'delivery'
    ? Number((config?.deliveryZones || []).find((zone: any) => zone.id === deliveryZone || zone.name === deliveryZone)?.fee || 0)
    : 0

  function productId(product: StoreProduct) {
    return String(product.productId || product.id || '')
  }

  function addToCart(product: StoreProduct) {
    const id = productId(product)
    if (!id) return
    setCart((current) => ({
      ...current,
      [id]: Math.min((current[id] || 0) + 1, Number(product.stockQty || 0)),
    }))
    setCartOpen(true)
  }

  function updateCart(id: string, delta: number) {
    setCart((current) => {
      const next = { ...current }
      const quantity = (next[id] || 0) + delta
      if (quantity <= 0) delete next[id]
      else next[id] = quantity
      return next
    })
  }

  async function searchProducts() {
    setSearching(true)
    try {
      const result = await onlineStoreService.publicProducts(
        tenantSlug,
        searchTerm.trim() ? { search: searchTerm.trim() } : undefined,
      )
      setProducts(Array.isArray(result?.items) ? result.items : Array.isArray(result) ? result : [])
    } catch (error) {
      handleError(error, 'Could not search this store')
    } finally {
      setSearching(false)
    }
  }

  async function placeOrder() {
    if (!cartItems.length) return handleError('Your cart is empty')
    if (!customer.name.trim() || !customer.email.trim() || !customer.phone.trim()) {
      return handleError('Enter your name, email, and phone number')
    }
    if (deliveryMode === 'delivery' && (!deliveryZone || !customer.address.trim())) {
      return handleError('Choose a delivery zone and enter your address')
    }
    setSubmitting(true)
    try {
      const order = await onlineStoreService.publicOrder(tenantSlug, {
        customerName: customer.name.trim(),
        customerEmail: customer.email.trim(),
        customerPhone: customer.phone.trim(),
        items: cartItems.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        deliveryMode,
        deliveryZone: deliveryMode === 'delivery' ? deliveryZone : undefined,
        deliveryAddress: deliveryMode === 'delivery' ? customer.address.trim() : undefined,
        paymentMethod,
      })
      setCart({})
      setCartOpen(false)
      if (order?.payment?.authorizationUrl) window.location.assign(order.payment.authorizationUrl)
      else handleSuccess(`Order placed. Reference: ${order.orderNumber || order.id}`)
    } catch (error) {
      handleError(error, 'Could not place your order')
    } finally {
      setSubmitting(false)
    }
  }

  const fontFamily = config?.fontFamily || 'Inter, system-ui, sans-serif'
  const enabledPayments = Array.isArray(config?.paymentMethods) && config.paymentMethods.length
    ? config.paymentMethods
    : ['paystack']

  if (loading) {
    return (
      <main className="store-loader" style={{ '--store-accent': themeColor } as React.CSSProperties}>
        <div className="store-loader-mark"><ShoppingBag size={26} /></div>
        <div className="store-loader-line"><span /></div>
        <p>Preparing your shopping experience</p>
      </main>
    )
  }

  if (loadError) {
    return (
      <main className="store-state-page">
        <div className="store-state-card"><Store size={34} /><h1>Store unavailable</h1><p>{loadError}</p></div>
      </main>
    )
  }
  if (config?.status && config.status !== 'active') {
    return (
      <main className="store-state-page">
        <div className="store-state-card"><Package size={34} /><h1>Coming soon</h1><p>This storefront is currently being prepared.</p></div>
      </main>
    )
  }

  return (
    <main className="storefront" style={{ '--store-accent': themeColor, fontFamily } as React.CSSProperties}>
      {cms?.announcement && <div className="store-announcement"><span>{cms.announcement}</span><ArrowRight size={14} /></div>}
      <header className="store-header">
        <button className="store-brand" type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          {config?.logoUrl
            ? <img src={config.logoUrl} alt={config.storeName || 'Store'} />
            : <span className="store-brand-mark"><ShoppingBag size={19} /></span>}
          <span><b>{config?.storeName || tenantSlug}</b><small>{config?.heroTitle || 'Official store'}</small></span>
        </button>
        <form className="store-search" onSubmit={(event) => { event.preventDefault(); void searchProducts() }}>
          <Search size={17} />
          <input value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} placeholder="Search the collection" aria-label="Search products" />
          <button type="submit" aria-label="Submit search">{searching ? <LoaderCircle className="spin" size={16} /> : <ArrowRight size={16} />}</button>
        </form>
        <button className="store-cart-button" type="button" onClick={() => setCartOpen(true)}>
          <ShoppingBag size={18} /><span>Cart</span><b>{cartCount}</b>
        </button>
      </header>

      <section className="store-hero">
        {config?.coverImageUrl
          ? <img className="store-hero-image" src={config.coverImageUrl} alt="" />
          : <div className="store-hero-pattern" />}
        <div className="store-hero-overlay" />
        <div className="store-hero-copy">
          <span className="store-eyebrow">{cms?.eyebrow || 'Curated for everyday living'}</span>
          <h1>{config?.heroTitle || `Discover ${config?.storeName || 'our collection'}`}</h1>
          <p>{config?.description || 'Thoughtfully selected products, ready for delivery or pickup.'}</p>
          <button type="button" onClick={() => document.getElementById('store-products')?.scrollIntoView({ behavior: 'smooth' })}>
            Shop collection <ChevronRight size={17} />
          </button>
        </div>
      </section>

      {cms?.sections?.includes('featured') && featuredProducts.length > 0 && (
        <section className="store-featured">
          <div className="store-section-heading"><div><span>Just arrived</span><h2>{cms.featuredLabel || 'Featured pieces'}</h2></div></div>
          <div className="store-featured-grid">
            {featuredProducts.slice(0, 3).map((product) => (
              <StoreProductCard key={productId(product)} product={product} config={config} quantity={cart[productId(product)] || 0} onAdd={() => addToCart(product)} />
            ))}
          </div>
        </section>
      )}

      <section className="store-catalog" id="store-products">
        <div className="store-section-heading">
          <div><span>The collection</span><h2>Shop all</h2></div>
          <small>{products.length} {products.length === 1 ? 'product' : 'products'}</small>
        </div>
        {products.length ? (
          <div className="store-product-grid">
            {products.map((product) => (
              <StoreProductCard key={productId(product)} product={product} config={config} quantity={cart[productId(product)] || 0} onAdd={() => addToCart(product)} />
            ))}
          </div>
        ) : <div className="store-empty"><Package size={28} /><h3>No products found</h3><p>Try another search or check back soon.</p></div>}
      </section>

      {cms?.sections?.includes('newsletter') && (
        <section className="store-newsletter">
          <div><span>Stay in the know</span><h2>New arrivals, quietly delivered.</h2></div>
          <form onSubmit={(event) => event.preventDefault()}>
            <input type="email" placeholder="Email address" aria-label="Email address" />
            <button type="submit">Subscribe <ArrowRight size={15} /></button>
          </form>
        </section>
      )}

      <footer className="store-footer">
        <div><b>{config?.storeName || tenantSlug}</b><small>{cms?.footerText || config?.description || 'Selected with care.'}</small></div>
        <div className="store-footer-links">
          {cms?.socialLinks?.instagram && <a href={cms.socialLinks.instagram}>Instagram</a>}
          {cms?.socialLinks?.facebook && <a href={cms.socialLinks.facebook}>Facebook</a>}
          {cms?.socialLinks?.tiktok && <a href={cms.socialLinks.tiktok}>TikTok</a>}
        </div>
      </footer>

      {paymentStatus === 'paid' && <div className="store-payment-toast"><Check size={16} /> Payment confirmed</div>}
      {cartOpen && <div className="store-cart-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setCartOpen(false) }} />}
      <aside className={`store-cart ${cartOpen ? 'open' : ''}`} aria-label="Shopping cart">
        <div className="store-cart-head"><div><span>Your order</span><h2>Shopping bag</h2></div><button type="button" onClick={() => setCartOpen(false)} aria-label="Close cart"><X size={20} /></button></div>
        {cartItems.length === 0 ? (
          <div className="store-cart-empty"><ShoppingBag size={29} /><h3>Your bag is empty</h3><p>Add something beautiful to get started.</p><button type="button" onClick={() => setCartOpen(false)}>Continue shopping</button></div>
        ) : (
          <>
            <div className="store-cart-items">
              {cartItems.map((item) => (
                <div className="store-cart-item" key={item.productId}>
                  <div className="store-cart-thumb">{productImage(item.product) ? <img src={productImage(item.product)} alt="" /> : <Package size={18} />}</div>
                  <div className="store-cart-item-copy"><b>{item.product.productName || item.product.name}</b><small>{config?.currency || 'NGN'} {Number(item.product.onlinePrice ?? item.product.price ?? 0).toLocaleString('en-NG')}</small></div>
                  <div className="store-quantity"><button type="button" onClick={() => updateCart(item.productId, -1)}><Minus size={13} /></button><b>{item.quantity}</b><button type="button" onClick={() => updateCart(item.productId, 1)}><Plus size={13} /></button></div>
                </div>
              ))}
            </div>
            <div className="store-checkout">
              <label><span>Full name</span><input value={customer.name} onChange={(event) => setCustomer({ ...customer, name: event.target.value })} placeholder="Your name" /></label>
              <div className="store-checkout-grid">
                <label><span>Email</span><input type="email" value={customer.email} onChange={(event) => setCustomer({ ...customer, email: event.target.value })} placeholder="you@example.com" /></label>
                <label><span>Phone</span><input value={customer.phone} onChange={(event) => setCustomer({ ...customer, phone: event.target.value })} placeholder="+234" /></label>
              </div>
              <div className="store-checkout-grid">
                <label><span>Fulfilment</span><select value={deliveryMode} onChange={(event) => setDeliveryMode(event.target.value as 'pickup' | 'delivery')}><option value="delivery">Delivery</option><option value="pickup">Pickup</option></select></label>
                {deliveryMode === 'delivery' && <label><span>Delivery zone</span><select value={deliveryZone} onChange={(event) => setDeliveryZone(event.target.value)}><option value="">Choose zone</option>{(config?.deliveryZones || []).map((zone: any) => <option key={zone.id || zone.name} value={zone.id || zone.name}>{zone.name} · {config?.currency || 'NGN'} {Number(zone.fee || 0).toLocaleString('en-NG')}</option>)}</select></label>}
              </div>
              {deliveryMode === 'delivery' && <label><span>Delivery address</span><input value={customer.address} onChange={(event) => setCustomer({ ...customer, address: event.target.value })} placeholder="Street, area, landmark" /></label>}
              <label>
                <span>Payment method</span>
                <select
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value)}
                >
                  {(enabledPayments.includes('paystack') || enabledPayments.includes('card')) && (
                    <option value={enabledPayments.includes('card') ? 'card' : 'paystack'}>
                      Card - {enabledPayments.includes('card') ? 'Monnify' : 'Paystack'}
                    </option>
                  )}
                  {enabledPayments.includes('monnify_card') && (
                    <option value="monnify_card">Card - Monnify</option>
                  )}
                  {(enabledPayments.includes('transfer') || enabledPayments.includes('monnify_transfer')) && (
                    <option value={enabledPayments.includes('transfer') ? 'transfer' : 'monnify_transfer'}>
                      Bank transfer - Monnify
                    </option>
                  )}
                  {(enabledPayments.includes('cod') || enabledPayments.includes('cash_on_delivery')) && (
                    <option value={enabledPayments.includes('cod') ? 'cod' : 'cash_on_delivery'}>
                      Pay on delivery - Cash
                    </option>
                  )}
                </select>
              </label>
              <div className="store-total-row"><span>Subtotal</span><b>{config?.currency || 'NGN'} {cartTotal.toLocaleString('en-NG')}</b></div>
              {deliveryFee > 0 && <div className="store-total-row"><span>Delivery</span><b>{config?.currency || 'NGN'} {deliveryFee.toLocaleString('en-NG')}</b></div>}
              <button className="store-checkout-button" type="button" disabled={submitting} onClick={() => void placeOrder()}>{submitting ? <><LoaderCircle className="spin" size={16} /> Processing</> : <>Checkout · {config?.currency || 'NGN'} {(cartTotal + deliveryFee).toLocaleString('en-NG')} <ArrowRight size={17} /></>}</button>
            </div>
          </>
        )}
      </aside>
    </main>
  )
}

function productImage(product: StoreProduct) {
  if (Array.isArray(product.images) && product.images[0]?.url) return product.images[0].url
  if (Array.isArray(product.images) && typeof product.images[0] === 'string') return product.images[0]
  if (typeof product.images === 'string') return product.images
  return ''
}

function StoreProductCard({ product, config, quantity, onAdd }: { product: StoreProduct; config: any; quantity: number; onAdd: () => void }) {
  const id = String(product.productId || product.id || '')
  const image = productImage(product)
  const canBuy = product.isPurchasable && product.available && !product.isPrescriptionRequired
  return (
    <article className="store-product-card">
      <div className="store-product-image">
        {image ? <img src={image} alt={product.productName || product.name || 'Product'} /> : <div className="store-product-placeholder"><Package size={34} /></div>}
        {product.isFeatured && <span className="store-featured-badge">Featured</span>}
        <button type="button" className="store-wishlist" aria-label="Save product"><Heart size={16} /></button>
      </div>
      <div className="store-product-copy">
        <div><span>{product.isPrescriptionRequired ? 'Prescription required' : product.available ? `${product.stockQty || 0} in stock` : 'Unavailable'}</span><h3>{product.productName || product.name}</h3></div>
        <b>{config?.currency || 'NGN'} {Number(product.onlinePrice ?? product.price ?? 0).toLocaleString('en-NG')}</b>
      </div>
      {canBuy ? (
        <button type="button" className="store-add-button" onClick={onAdd}><ShoppingBag size={15} />{quantity ? `Add another · ${quantity}` : 'Add to bag'}<ArrowRight size={15} /></button>
      ) : <button type="button" className="store-add-button disabled" disabled>{product.isPrescriptionRequired ? 'Prescription required' : 'Unavailable'}</button>}
    </article>
  )
}
