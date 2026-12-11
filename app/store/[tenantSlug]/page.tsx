'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { onlineStoreService } from '@/services/online-store.service'
import { handleSuccess, handleError } from '@/lib/error-handler'

export default function StorefrontPage() {
  const params = useParams()
  const tenantSlug = String(params?.tenantSlug || '')
  const [config, setConfig] = useState<any>(null)
  const [products, setProducts] = useState<any[]>([])
  const themeColor = config?.themeColor || '#7042c2'
  const [loading, setLoading] = useState(true)
  const [searching, setSearching] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [loadError, setLoadError] = useState(false)
  const [cart, setCart] = useState<Record<string, number>>({})
  const [customer, setCustomer] = useState({ name: '', email: '', phone: '', address: '' })
  const [deliveryMode, setDeliveryMode] = useState<'pickup' | 'delivery'>('pickup')
  const [deliveryZone, setDeliveryZone] = useState('')
  const [paymentMethod] = useState('paystack')
  const [submitting, setSubmitting] = useState(false)
  const [paymentStatus, setPaymentStatus] = useState('')

  useEffect(() => {
    if (!tenantSlug) return
    let cancelled = false
    async function load() {
      setLoading(true)
      setLoadError(false)
      try {
        const [cfg, prods] = await Promise.all([
          onlineStoreService.publicConfig(tenantSlug),
          onlineStoreService.publicProducts(tenantSlug),
        ])
        if (cancelled) return
        setConfig(cfg)
        setProducts(Array.isArray(prods?.items) ? prods.items : Array.isArray(prods) ? prods : [])
      } catch (error) {
        if (cancelled) return
        setLoadError(true)
        handleError(error, 'Could not load this store')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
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
        else handleError(`Payment status: ${result.paymentStatus}`)
        window.history.replaceState(null, '', window.location.pathname)
      })
      .catch((error) => {
        if (active) handleError(error, 'Could not verify the payment')
      })
    return () => { active = false }
  }, [tenantSlug])

  function addToCart(productId: string, stockQty: number) {
    setCart((c) => {
      if ((c[productId] || 0) >= stockQty) return c
      return { ...c, [productId]: (c[productId] || 0) + 1 }
    })
  }

  function updateCart(productId: string, delta: number) {
    setCart((c) => {
      const next = { ...c }
      const current = next[productId] || 0
      const updated = current + delta
      if (updated <= 0) delete next[productId]
      else next[productId] = updated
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
    const items = Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity }))
    if (items.length === 0) {
      handleError('Your cart is empty')
      return
    }
    if (!customer.name.trim() || !customer.email.trim() || !customer.phone.trim()) {
      handleError('Enter your name, email, and phone number')
      return
    }
    if (deliveryMode === 'delivery' && (!deliveryZone || !customer.address.trim())) {
      handleError('Choose a delivery zone and enter your address')
      return
    }
    setSubmitting(true)
    try {
      const order = await onlineStoreService.publicOrder(tenantSlug, {
        customerName: customer.name.trim(),
        customerEmail: customer.email.trim(),
        customerPhone: customer.phone.trim(),
        items,
        deliveryMode,
        deliveryZone: deliveryMode === 'delivery' ? deliveryZone : undefined,
        deliveryAddress: deliveryMode === 'delivery' ? customer.address.trim() : undefined,
        paymentMethod,
      })
      setCart({})
      if (order?.payment?.authorizationUrl) {
        window.location.assign(order.payment.authorizationUrl)
      } else {
        handleSuccess(`Order placed. Reference: ${order.orderNumber || order.id}`)
      }
    } catch (error) {
      handleError(error, 'Could not place your order')
    } finally {
      setSubmitting(false)
    }
  }

  const cartItems = Object.entries(cart).map(([productId, quantity]) => {
    const product = products.find((p: any) => String(p.productId) === productId)
    return { productId, quantity, product }
  })
  const cartTotal = cartItems.reduce((sum, item) => sum + Number(item.product?.onlinePrice ?? item.product?.price ?? 0) * item.quantity, 0)
  const cartCount = Object.values(cart).reduce((a, b) => a + b, 0)

  if (loading) return <main style={{ padding: 24 }}>Loading store...</main>
  if (loadError) return <main style={{ padding: 24 }}>This store could not be loaded. Please try again later.</main>
  if (config?.status && config.status !== 'active') return <main style={{ padding: 24 }}>This store is not published yet.</main>

  return (
    <main style={{ minHeight: '100vh', background: '#fafafa', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Header */}
      <header style={{
        background: themeColor,
        color: '#fff',
        padding: '20px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
        flexWrap: 'wrap',
        borderBottom: '1px solid rgba(0,0,0,0.1)',
        boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {config?.logoUrl && <img src={config.logoUrl} alt={config?.storeName || tenantSlug} style={{ height: 48, borderRadius: 8, background: '#fff', padding: 4 }} />}
          <div>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700 }}>
              {config?.storeName || tenantSlug}
            </h1>
            <small style={{ opacity: 0.85, fontSize: 13 }}>{config?.heroTitle || 'Online Store'}</small>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <form onSubmit={(e) => { e.preventDefault(); void searchProducts() }} style={{ display: 'flex', gap: 8 }}>
            <input
              aria-label="Search products"
              placeholder="Search products"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                border: 'none',
                minWidth: 200,
                fontSize: 14,
                background: '#fff',
                color: '#333'
              }}
            />
            <button
              type="submit"
              disabled={searching}
              style={{
                padding: '8px 12px',
                borderRadius: 8,
                border: 'none',
                background: '#fff',
                color: themeColor,
                fontWeight: 600,
                fontSize: 14,
                cursor: 'pointer'
              }}
            >
              {searching ? '...' : 'Search'}
            </button>
          </form>
          <div style={{ fontWeight: 700, fontSize: 18, color: '#fff' }}>🛒 {cartCount}</div>
        </div>
      </header>

      {/* Hero Banner */}
      <section style={{
        background: `linear-gradient(135deg, ${themeColor}, #2d3748)`,
        color: '#fff',
        padding: '60px 24px',
        textAlign: 'center',
        margin: '0 auto',
        maxWidth: 1200,
        borderRadius: '0 0 24px 24px',
        marginTop: '-40px',
        position: 'relative',
        overflow: 'hidden'
      }}>
        <div style={{ position: 'relative', zIndex: 1 }}>
          <h2 style={{ margin: '0 0 12px', fontSize: 32, fontWeight: 700 }}>
            {config?.heroTitle || `Welcome to ${config?.storeName || tenantSlug}`}
          </h2>
          <p style={{ margin: 0, opacity: 0.9, fontSize: 18, maxWidth: 600, marginLeft: 'auto', marginRight: 'auto' }}>
            {config?.description || 'Browse products and place your order.'}
          </p>
        </div>
        {paymentStatus === 'paid' && (
          <p
            role="status"
            style={{
              marginTop: 12,
              fontWeight: 600,
              fontSize: 14,
              marginLeft: 'auto',
              marginRight: 'auto',
              marginBottom: 0
            }}
          >
            Payment confirmed for your order.
          </p>
        )}
      </section>

      {/* Products Grid */}
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '32px 24px' }}>
        <section style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
          gap: 20
        }}>
          {products.map((p: any) => {
            const imageUrl = Array.isArray(p.images) && p.images[0]?.url ? p.images[0].url : p.images?.[0]
            return (
              <article
                key={p.productId || p.id}
                style={{
                  background: '#fff',
                  borderRadius: 16,
                  padding: 20,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  transition: 'transform 0.2s ease, box-shadow 0.2s ease',
                  boxShadow: '0 4px 6px rgba(0,0,0,0.05)',
                  ':hover': {
                    transform: 'translateY(-4px)',
                    boxShadow: '0 12px 24px rgba(0,0,0,0.1)'
                  }
                }}
              >
                {imageUrl && (
                  <img
                    src={imageUrl}
                    alt={p.productName || p.name}
                    style={{
                      width: '100%',
                      height: 180,
                      objectFit: 'cover',
                      borderRadius: 12,
                      marginBottom: 12
                    }}
                  />
                )}
                <h3
                  style={{
                    margin: 0,
                    fontSize: 17,
                    fontWeight: 600,
                    color: '#2d3748',
                    lineHeight: 1.3
                  }}
                >
                  {p.productName || p.name}
                </h3>
                <p
                  style={{
                    margin: 0,
                    fontWeight: 700,
                    color: themeColor,
                    fontSize: 18,
                    marginBottom: 8
                  }}
                >
                  {config?.currency || 'NGN'} {Number(p.onlinePrice ?? p.price ?? 0).toLocaleString('en-NG')}
                </p>
                <p
                  style={{
                    margin: 0,
                    fontSize: 12,
                    color: '#718096'
                  }}
                >
                  {p.available ? `${p.stockQty} in stock` : 'Out of stock'}
                  {p.isPrescriptionRequired ? ' · Prescription required' : ''}
                </p>
                {p.isPurchasable && p.available && !p.isPrescriptionRequired && (
                  <button
                    onClick={() => addToCart(p.productId, Number(p.stockQty))}
                    style={{
                      width: '100%',
                      padding: '10px 16px',
                      borderRadius: 10,
                      border: 'none',
                      background: themeColor,
                      color: '#fff',
                      cursor: 'pointer',
                      fontWeight: 600,
                      fontSize: 14,
                      marginTop: 4,
                      transition: 'background 0.2s ease'
                    }}
                  >
                    Add to cart {cart[p.productId] ? `(${cart[p.productId]})` : ''}
                  </button>
                )}
              </article>
            )
          })}
          {products.length === 0 && (
            <p style={{ textAlign: 'center', color: '#718096', padding: '40px 20', fontSize: 14 }}>
              No products available.
            </p>
          )}
        </section>
      </div>

      {/* Sticky Cart Sidebar */}
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>
        <aside
          style={{
            background: '#fff',
            borderRadius: 20,
            padding: 24,
            position: 'sticky',
            top: 100,
            border: '1px solid #e2e8f0',
            boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
            marginBottom: 24
          }}
        >
          <h2
            style={{
              marginTop: 0,
              marginBottom: 20,
              fontSize: 18,
              fontWeight: 600,
              color: '#2d3748',
              paddingBottom: 12,
              borderBottom: '1px solid #f1f1f1'
            }}
          >
            Cart ({cartCount})
          </h2>
          {cartItems.length === 0 && (
            <p
              style={{
                color: '#718096',
                fontSize: 14,
                marginBottom: 20
              }}
            >
              Your cart is empty.
            </p>
          )}
          {cartItems.map((item) => (
            <div
              key={item.productId}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                padding: '12px 0',
                borderBottom: '1px solid #f7fafc'
              }}
            >
              <div style={{ flex: 1 }}>
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: 14,
                    color: '#2d3748'
                  }}
                >
                  {item.product?.productName || item.product?.name || item.productId}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: '#718096'
                  }}
                >
                  {config?.currency || 'NGN'} {Number(item.product?.onlinePrice ?? item.product?.price ?? 0).toLocaleString('en-NG')}
                </div>
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10
                }}
              >
                <button
                  onClick={() => updateCart(item.productId, -1)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: '1px solid #e2e8f0',
                    background: '#fff',
                    cursor: 'pointer',
                    fontSize: 13,
                    color: '#e53e3e',
                    transition: 'background 0.2s ease'
                  }}
                >
                  -
                </button>
                <span
                  style={{
                    minWidth: 30,
                    textAlign: 'center',
                    fontWeight: 600,
                    fontSize: 14
                  }}
                >
                  {item.quantity}
                </span>
                <button
                  onClick={() => updateCart(item.productId, 1)}
                  style={{
                    padding: '6px 10px',
                    borderRadius: 8,
                    border: '1px solid #e2e8f0',
                    background: '#fff',
                    cursor: 'pointer',
                    fontSize: 13,
                    color: '#38a169',
                    transition: 'background 0.2s ease'
                  }}
                >
                  +
                </button>
              </div>
            </div>
          ))}

          {cartItems.length > 0 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontWeight: 700,
                fontSize: 15,
                marginTop: 20,
                paddingTop: 16,
                borderTop: '1px solid #f1f1f1'
              }}
            >
              <span>Total</span>
              <span
                style={{
                  color: themeColor,
                  fontSize: 18
                }}
              >
                {config?.currency || 'NGN'} {cartTotal.toLocaleString('en-NG')}
              </span>
            </div>
          )}

          {cartItems.length > 0 && (
            <div style={{ marginTop: 24, padding: 20, background: '#faffff', borderRadius: 12, border: '1px solid #e2e8f0' }}>
              <input
                placeholder="Name"
                value={customer.name}
                onChange={(e) => setCustomer({ ...customer, name: e.target.value })}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 10,
                  border: '1px solid #e2e8f0',
                  marginBottom: 12,
                  fontSize: 14,
                  transition: 'border-color 0.2s ease'
                }}
              />
              <input
                placeholder="Email"
                value={customer.email}
                onChange={(e) => setCustomer({ ...customer, email: e.target.value })}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 10,
                  border: '1px solid #e2e8f0',
                  marginBottom: 12,
                  fontSize: 14,
                  transition: 'border-color 0.2s ease'
                }}
              />
              <input
                placeholder="Phone"
                value={customer.phone}
                onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 10,
                  border: '1px solid #e2e8f0',
                  marginBottom: 12,
                  fontSize: 14,
                  transition: 'border-color 0.2s ease'
                }}
              />
              <select
                value={deliveryMode}
                onChange={(e) => setDeliveryMode(e.target.value as 'pickup' | 'delivery')}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 10,
                  border: '1px solid #e2e8f0',
                  marginBottom: 12,
                  fontSize: 14,
                  appearance: 'none',
                  backgroundImage: 'url("data:image/svg+xml;charset=UTF-8,%3Csvg%20viewBox=%270%200%2016%2016%27%20%3Cpath%20fill=%23718096%20d=%27M7.28 3.72l2.96 2.96a1.22 1.22 0 0 0 1.72 0l2.96-2.96a1.22 1.22 0 1 0-1.72-1.72l-2.96 2.96-2.96-2.96a1.22 1.22 0 0 0-1.72 1.72l2.96 2.96-2.96 2.96a1.22 1.22 0 1 0 1.72 1.72z%27/%3E%3C/svg%3E")',
                  backgroundRepeat: 'no-repeat',
                  backgroundPosition: 'calc(100% - 12px) calc(0.5em + 2px)',
                  backgroundSize: '12px 12px'
                }}
              >
                <option value="pickup">Pickup</option>
                <option value="delivery">Delivery</option>
              </select>
              {deliveryMode === 'delivery' && (
                <>
                  <select
                    value={deliveryZone}
                    onChange={(e) => setDeliveryZone(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: 10,
                      border: '1px solid #e2e8f0',
                      marginBottom: 12,
                      fontSize: 14,
                      appearance: 'none',
                      backgroundImage: 'url("data:image/svg+xml;charset=UTF-8,%3Csvg%20viewBox=%270%200%2016%2016%27%20%3Cpath%20fill=%23718096%20d=%27M7.28 3.72l2.96 2.96a1.22 1.22 0 0 0 1.72 0l2.96-2.96a1.22 1.22 0 1 0 1.72 0l2.96-2.96a1.22 1.22 0 1 0-1.72-1.72l-2.96 2.96-2.96-2.96a1.22 1.22 0 0 0-1.72 1.72l2.96 2.96-2.96 2.96a1.22 1.22 0 1 0 1.72 1.72z%27/%3E%3C/svg%3E")',
                      backgroundRepeat: 'no-repeat',
                      backgroundPosition: 'calc(100% - 12px) calc(0.5em + 2px)',
                      backgroundSize: '12px 12px'
                    }}
                  >
                    <option value="">Choose delivery zone</option>
                    {(config?.deliveryZones || []).map((zone: any) => (
                      <option
                        key={zone.id || zone.name}
                        value={zone.id || zone.name}
                      >
                        {zone.name} — {config?.currency || 'NGN'} {Number(zone.fee || 0).toLocaleString('en-NG')}
                      </option>
                    ))}
                  </select>
                  <input
                    placeholder="Delivery address"
                    value={customer.address}
                    onChange={(e) => setCustomer({ ...customer, address: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: 10,
                      border: '1px solid #e2e8f0',
                      marginBottom: 12,
                      fontSize: 14,
                      transition: 'border-color 0.2s ease'
                    }}
                  />
                </>
              )}
              <p
                style={{
                  fontSize: 12,
                  color: '#718096',
                  margin: 0,
                  marginBottom: 16
                }}
              >
                Payment via Paystack
              </p>
              <button
                onClick={placeOrder}
                disabled={submitting}
                style={{
                  width: '100%',
                  padding: '12px 20px',
                  borderRadius: 12,
                  border: 'none',
                  background: '#38a169',
                  color: '#fff',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: 15,
                  marginTop: 4,
                  transition: 'background 0.2s ease',
                  boxShadow: '0 4px 12px rgba(56, 161, 105, 0.3)'
                }}
              >
                {submitting ? 'Placing order...' : 'Checkout with Paystack'}
              </button>
            </div>
          )}
        </aside>
      </div>
    </main>
  )
}