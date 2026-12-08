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
  const [loading, setLoading] = useState(true)
  const [searching, setSearching] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [loadError, setLoadError] = useState(false)
  const [cart, setCart] = useState<Record<string, number>>({})
  const [customer, setCustomer] = useState({ name: '', email: '', phone: '', address: '' })
  const [deliveryMode, setDeliveryMode] = useState<'pickup' | 'delivery'>('pickup')
  const [deliveryZone, setDeliveryZone] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('')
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
        setPaymentMethod((current) => current || cfg?.paymentMethods?.[0] || '')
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

  if (loading) return <main style={{ padding: 24 }}>Loading store...</main>
  if (loadError) return <main style={{ padding: 24 }}>This store could not be loaded. Please try again later.</main>

  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: 24 }}>
      <h1>{config?.storeName || tenantSlug} — Online Store</h1>
      <p>Browse products and place an order.</p>
      {paymentStatus === 'paid' && <p role="status">Payment confirmed for your order.</p>}

      <form
        onSubmit={(event) => {
          event.preventDefault()
          void searchProducts()
        }}
        style={{ display: 'flex', gap: 8, maxWidth: 480, marginTop: 20 }}
      >
        <input
          aria-label="Search products"
          placeholder="Search products"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
        />
        <button type="submit" disabled={searching} style={{ padding: '6px 12px' }}>
          {searching ? 'Searching...' : 'Search'}
        </button>
      </form>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16, marginTop: 24 }}>
        {products.map((p: any) => (
          <article key={p.productId || p.id} style={{ border: '1px solid #e5e7eb', borderRadius: 12, padding: 16 }}>
            <h3 style={{ margin: '0 0 8px' }}>{p.productName || p.name}</h3>
            <p style={{ margin: '0 0 8px', fontWeight: 600 }}>{config?.currency || 'NGN'} {Number(p.onlinePrice ?? p.price ?? 0).toLocaleString('en-NG')}</p>
            <p style={{ margin: '0 0 12px', fontSize: 12, color: '#6b7280' }}>
              {p.available ? `${p.stockQty} in stock` : 'Out of stock'}
              {p.isPrescriptionRequired ? ' · Prescription required' : ''}
            </p>
            {p.isPurchasable && p.available && !p.isPrescriptionRequired && (
              <button onClick={() => addToCart(p.productId, Number(p.stockQty))} style={{ padding: '6px 12px', borderRadius: 8, border: 'none', background: '#7042c2', color: '#fff', cursor: 'pointer' }}>
                Add to cart {cart[p.productId] ? `(${cart[p.productId]})` : ''}
              </button>
            )}
          </article>
        ))}
        {products.length === 0 && <p>No products available.</p>}
      </section>

      {Object.keys(cart).length > 0 && (
        <section style={{ marginTop: 32, padding: 16, border: '1px solid #e5e7eb', borderRadius: 12 }}>
          <h2>Checkout</h2>
          <div style={{ display: 'grid', gap: 8, maxWidth: 400 }}>
            <input placeholder="Name" value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} />
            <input placeholder="Email" value={customer.email} onChange={(e) => setCustomer({ ...customer, email: e.target.value })} />
            <input placeholder="Phone" value={customer.phone} onChange={(e) => setCustomer({ ...customer, phone: e.target.value })} />
            <select value={deliveryMode} onChange={(e) => setDeliveryMode(e.target.value as 'pickup' | 'delivery')}>
              <option value="pickup">Pickup</option>
              <option value="delivery">Delivery</option>
            </select>
            {deliveryMode === 'delivery' && (
              <>
                <select value={deliveryZone} onChange={(e) => setDeliveryZone(e.target.value)}>
                  <option value="">Choose delivery zone</option>
                  {(config?.deliveryZones || []).map((zone: any) => (
                    <option key={zone.id || zone.name} value={zone.id || zone.name}>
                      {zone.name} — {config?.currency || 'NGN'} {Number(zone.fee || 0).toLocaleString('en-NG')}
                    </option>
                  ))}
                </select>
                <input placeholder="Delivery address" value={customer.address} onChange={(e) => setCustomer({ ...customer, address: e.target.value })} />
              </>
            )}
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              {(config?.paymentMethods || []).map((method: string) => (
                <option key={method} value={method}>{method}</option>
              ))}
            </select>
          </div>
          <button
            onClick={placeOrder}
            disabled={submitting}
            style={{ marginTop: 12, padding: '8px 16px', borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', cursor: 'pointer' }}
          >
            {submitting ? 'Placing order...' : 'Place order'}
          </button>
        </section>
      )}
    </main>
  )
}