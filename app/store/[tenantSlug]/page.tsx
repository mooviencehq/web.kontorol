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
  const [cart, setCart] = useState<Record<string, number>>({})
  const [customer, setCustomer] = useState({ name: '', email: '', phone: '', address: '' })
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!tenantSlug) return
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const [cfg, prods] = await Promise.all([
          onlineStoreService.publicConfig(tenantSlug).catch(() => null),
          onlineStoreService.publicProducts(tenantSlug).catch(() => ({ items: [] })),
        ])
        if (cancelled) return
        setConfig(cfg)
        setProducts(Array.isArray(prods?.items) ? prods.items : Array.isArray(prods) ? prods : [])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [tenantSlug])

  function addToCart(productId: string) {
    setCart((c) => ({ ...c, [productId]: (c[productId] || 0) + 1 }))
  }

  async function placeOrder() {
    const items = Object.entries(cart).map(([productId, quantity]) => {
      const p = products.find((x) => x.id === productId || x.productId === productId)
      return { productId, productName: p?.productName || p?.name, quantity, price: p?.onlinePrice || p?.price }
    })
    if (items.length === 0) {
      handleError('Your cart is empty')
      return
    }
    setSubmitting(true)
    try {
      await onlineStoreService.publicOrder(tenantSlug, { customer, items, delivery: 'pickup' })
      handleSuccess('Order placed successfully!')
      setCart({})
    } catch {
      // toast handled
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <main style={{ padding: 24 }}>Loading store...</main>

  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: 24 }}>
      <h1>{config?.storeName || tenantSlug} — Online Store</h1>
      <p>Browse products and place an order.</p>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16, marginTop: 24 }}>
        {products.map((p: any) => (
          <article key={p.id || p.productId} style={{ border: '1px solid #e5e7eb', borderRadius: 12, padding: 16 }}>
            <h3 style={{ margin: '0 0 8px' }}>{p.productName || p.name}</h3>
            <p style={{ margin: '0 0 8px', fontWeight: 600 }}>₦{Number(p.onlinePrice || p.price || 0).toLocaleString('en-NG')}</p>
            <p style={{ margin: '0 0 12px', fontSize: 12, color: '#6b7280' }}>
              {p.isVisible ? 'Available' : 'Unavailable'}
            </p>
            {p.isPurchasable !== false && (
              <button onClick={() => addToCart(p.id || p.productId)} style={{ padding: '6px 12px', borderRadius: 8, border: 'none', background: '#7042c2', color: '#fff', cursor: 'pointer' }}>
                Add to cart {cart[p.id || p.productId] ? `(${cart[p.id || p.productId]})` : ''}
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
            <input placeholder="Address" value={customer.address} onChange={(e) => setCustomer({ ...customer, address: e.target.value })} />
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