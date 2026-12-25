'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight, Bell, Check, CheckCircle2, ChevronRight, Clock, Heart, Home, LoaderCircle,
  LogOut, Menu, Package, PackageCheck, Search, Settings, ShoppingBag, Sparkles, Trash2,
  Truck, UserRound, Wallet, X,
} from 'lucide-react'
import { onlineStoreService } from '@/services/online-store.service'
import { shopperService } from '@/services/shopper.service'
import {
  cacheAccount, readWishlist, signOut, writeWishlist,
  type CustomerAccount, type CustomerOrder,
} from './account-store'
import './customer-account.css'
import '@/app/store/[tenantSlug]/store.css'

type Section = 'overview' | 'orders' | 'wishlist' | 'settings'

type StoreProduct = {
  id?: string
  productId?: string
  productName?: string
  name?: string
  onlinePrice?: number
  price?: number
  stockQty?: number
  images?: any
  category?: string | null
}

const NAV: { label: string; group: string; icon: typeof Home }[] = [
  { label: 'overview', group: 'YOUR SHOPPING', icon: Home },
  { label: 'orders', group: 'YOUR SHOPPING', icon: Package },
  { label: 'wishlist', group: 'YOUR SHOPPING', icon: Heart },
  { label: 'settings', group: 'YOUR ACCOUNT', icon: Settings },
]

const SECTION_TITLES: Record<Section, string> = {
  overview: 'Overview',
  orders: 'My orders',
  wishlist: 'Saved items',
  settings: 'Settings',
}

const pid = (product: StoreProduct) => String(product.productId || product.id || '')
const pname = (product: StoreProduct) => product.productName || product.name || 'Product'
const pprice = (product: StoreProduct) => Number(product.onlinePrice ?? product.price ?? 0)

function images(product: StoreProduct): string[] {
  const raw = product.images
  if (Array.isArray(raw)) return raw.map((item) => (typeof item === 'string' ? item : item?.url)).filter(Boolean)
  if (typeof raw === 'string' && raw) return [raw]
  return []
}

const STAGE_LABELS: Record<string, string> = {
  placed: 'Order placed',
  pending: 'Order placed',
  confirmed: 'Confirmed',
  processing: 'Confirmed',
  paid: 'Confirmed',
  fulfilled: 'On the way',
  shipped: 'On the way',
  ready: 'Ready for pickup',
  out_for_delivery: 'On the way',
  delivered: 'Completed',
  completed: 'Completed',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
}

function statusLabel(status?: string) {
  const key = String(status || 'placed').toLowerCase()
  return STAGE_LABELS[key] || key.replace(/_/g, ' ')
}

function stageIndex(status?: string) {
  const key = String(status || '').toLowerCase()
  if (['delivered', 'completed'].includes(key)) return 3
  if (['fulfilled', 'shipped', 'ready', 'out_for_delivery', 'dispatched'].includes(key)) return 2
  if (['confirmed', 'processing', 'paid'].includes(key)) return 1
  return 0
}

function initials(value: string) {
  return value.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || 'U'
}

export function CustomerDashboard({ storeSlug, account, onSessionChange }: {
  storeSlug: string
  account: CustomerAccount
  onSessionChange: () => void
}) {
  const [section, setSection] = useState<Section>('overview')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [storeName, setStoreName] = useState(storeSlug)
  const [currency, setCurrency] = useState('NGN')
  const [products, setProducts] = useState<StoreProduct[]>([])
  const [orders, setOrders] = useState<CustomerOrder[]>([])
  const [ordersError, setOrdersError] = useState('')
  const [wishlist, setWishlist] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [trackingId, setTrackingId] = useState<string | null>(null)

  const reload = useCallback(() => {
    setWishlist(readWishlist(storeSlug))
    shopperService.myOrders(storeSlug).then((list) => {
      setOrders(list)
      setOrdersError('')
    }).catch((error) => {
      setOrdersError(error instanceof Error ? error.message : 'Could not load your orders')
    })
  }, [storeSlug])

  useEffect(reload, [reload])

  useEffect(() => {
    document.body.style.overflow = trackingId ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [trackingId])

  useEffect(() => {
    if (!trackingId) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setTrackingId(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [trackingId])

  useEffect(() => {
    let active = true
    Promise.all([
      onlineStoreService.publicConfig(storeSlug).catch(() => null),
      onlineStoreService.publicProducts(storeSlug, { limit: 100 }).catch(() => null),
    ]).then(([config, productData]) => {
      if (!active) return
      if (config?.storeName) setStoreName(config.storeName)
      if (config?.currency) setCurrency(config.currency)
      const items = Array.isArray(productData?.items) ? productData.items : Array.isArray(productData) ? productData : []
      setProducts(items)
    })
    return () => { active = false }
  }, [storeSlug])

  const money = useMemo(() => {
    let formatter: Intl.NumberFormat
    try {
      formatter = new Intl.NumberFormat('en-NG', { style: 'currency', currency: currency || 'NGN', maximumFractionDigits: 0 })
    } catch {
      formatter = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 })
    }
    return (value: number) => formatter.format(Number(value) || 0)
  }, [currency])

  const byId = useMemo(() => new Map(products.map((product) => [pid(product), product])), [products])
  const savedProducts = useMemo(
    () => wishlist.map((id) => byId.get(id)).filter((product): product is StoreProduct => Boolean(product)),
    [wishlist, byId],
  )
  const totalSpent = orders.reduce((sum, order) => sum + Number(order.total || 0), 0)
  const openOrders = orders.filter((order) => stageIndex(order.status) < 3 && !['cancelled', 'refunded'].includes(String(order.status)))
  const visibleOrders = useMemo(() => {
    const search = query.trim().toLowerCase()
    if (!search) return orders
    return orders.filter((order) =>
      `${order.orderNumber || ''} ${order.id} ${order.status || ''}`.toLowerCase().includes(search)
      || order.items.some((item) => item.productName.toLowerCase().includes(search)))
  }, [orders, query])

  function removeSaved(id: string) {
    const next = wishlist.filter((item) => item !== id)
    writeWishlist(storeSlug, next)
    setWishlist(next)
  }

  function signOutNow() {
    signOut(storeSlug)
    onSessionChange()
  }

  const navGroups = useMemo(() => {
    const groups: { label: string; items: typeof NAV }[] = []
    NAV.forEach((item) => {
      const group = groups.find((entry) => entry.label === item.group)
      if (group) group.items.push(item)
      else groups.push({ label: item.group, items: [item] })
    })
    return groups
  }, [])

  return (
    <main className="dashboard-shell customer-shell">
      <aside className={`dash-sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <Link href={`/store/${storeSlug}`} className="brand dash-brand">
          <span className="brand-mark"><ShoppingBag size={18} /></span>
          kontorol
        </Link>
        <div className="workspace-switch ca-store-switch">
          <span className="workspace-avatar">{storeName.charAt(0).toUpperCase()}</span>
          <span><b>{storeName}</b><small>Shopper account</small></span>
        </div>
        <div className="demo-workspace-note">Customer dashboard</div>
        <nav className="dash-nav" aria-label="Account navigation">
          {navGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              <span className="nav-group-title">{group.label}</span>
              {group.items.map((item) => {
                const Icon = item.icon
                const count = item.label === 'orders' && openOrders.length ? String(openOrders.length)
                  : item.label === 'wishlist' && wishlist.length ? String(wishlist.length) : undefined
                return (
                  <button
                    key={item.label}
                    type="button"
                    className={`dash-nav-item ${section === item.label ? 'active' : ''}`}
                    onClick={() => { setSection(item.label as Section); setSidebarOpen(false) }}
                  >
                    <Icon size={17} />
                    <span>{SECTION_TITLES[item.label as Section]}</span>
                    {count && <small>{count}</small>}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <Link href={`/store/${storeSlug}`} className="sidebar-security-link"><ShoppingBag size={14} /> Back to the store</Link>
          <div className="sidebar-profile">
            <div className="user-avatar">{initials(account.name)}</div>
            <div><b>{account.name}</b><small>{account.email}</small></div>
            <button type="button" aria-label="Sign out" title="Sign out" onClick={signOutNow}><LogOut size={18} /></button>
          </div>
        </div>
      </aside>
      {sidebarOpen && <button className="sidebar-scrim" type="button" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />}

      <section className="dash-main">
        <header className="dash-header">
          <button className="mobile-menu" type="button" aria-label="Open menu" onClick={() => setSidebarOpen(true)}>
            <Menu size={18} />
          </button>
          <div className="breadcrumb">
            <span>{storeName}</span><span>/</span><span>Your account</span><span>/</span><b>{SECTION_TITLES[section]}</b>
          </div>
          <div className="header-actions">
            <Link href={`/store/${storeSlug}`} className="ca-header-shop">Continue shopping <ArrowRight size={14} /></Link>
            <div className="header-divider" />
            <span className="header-avatar" aria-hidden>{initials(account.name)}</span>
          </div>
        </header>

        <div className="dash-content">
          {section === 'overview' && (
            <>
              <div className="dash-page-heading">
                <div>
                  <div className="eyebrow">{new Date().toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).toUpperCase()}</div>
                  <h1>Hello, {account.name.split(/\s+/)[0] || 'there'}</h1>
                  <p>Your orders, saved items, and account at {storeName}</p>
                </div>
                <div className="heading-actions">
                  <Link href={`/store/${storeSlug}`} className="primary-button">Shop again <ShoppingBag size={15} /></Link>
                </div>
              </div>

              <div className="kpi-grid">
                <article className="kpi-card">
                  <div className="kpi-top"><span>Total orders</span><span className="kpi-icon lilac"><Package size={17} /></span></div>
                  <b>{orders.length}</b>
                  <div className="kpi-bottom">{openOrders.length ? `${openOrders.length} still open` : 'All orders completed'}</div>
                </article>
                <article className="kpi-card">
                  <div className="kpi-top"><span>Amount spent</span><span className="kpi-icon green"><Wallet size={17} /></span></div>
                  <b>{money(totalSpent)}</b>
                  <div className="kpi-bottom">Across {orders.length} {orders.length === 1 ? 'order' : 'orders'}</div>
                </article>
                <article className="kpi-card">
                  <div className="kpi-top"><span>Saved items</span><span className="kpi-icon amber"><Heart size={17} /></span></div>
                  <b>{wishlist.length}</b>
                  <div className="kpi-bottom"><button type="button" className="text-link" onClick={() => setSection('wishlist')}>Open wishlist <ArrowRight size={12} /></button></div>
                </article>
                <article className="kpi-card">
                  <div className="kpi-top"><span>Member since</span><span className="kpi-icon blue"><Sparkles size={17} /></span></div>
                  <b>{new Date(account.createdAt).toLocaleDateString('en', { month: 'short', year: 'numeric' })}</b>
                  <div className="kpi-bottom">{account.notifications.orderUpdates ? 'Order updates on' : 'Order updates off'}</div>
                </article>
              </div>

              <section className="panel orders-panel">
                <div className="panel-heading">
                  <div><h2>Recent orders</h2><p>Your latest purchases at {storeName}</p></div>
                  <button type="button" className="panel-link" onClick={() => setSection('orders')}>All orders <ArrowRight size={13} /></button>
                </div>
                                  {ordersError && <p className="empty-state">{ordersError}</p>}
                  <div className="table-scroll">
                  <table className="orders-table">
                    <thead><tr><th>ORDER</th><th>ITEMS</th><th>DATE</th><th>AMOUNT</th><th>STATUS</th></tr></thead>
                    <tbody>
                      {orders.slice(0, 5).map((order) => (
                        <tr key={order.id}>
                          <td data-label="Order"><b className="order-id">{order.orderNumber || order.id.slice(0, 8)}</b></td>
                          <td data-label="Items">{order.items.map((item) => `${item.quantity} × ${item.productName}`).join(', ') || '—'}</td>
                          <td className="date-cell" data-label="Date">{new Date(order.createdAt).toLocaleDateString()}</td>
                          <td className="amount-cell" data-label="Amount">{money(Number(order.total || 0))}</td>
                          <td data-label="Status"><span className="status-pill"><i />{statusLabel(order.status)}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!orders.length && (
                    <p className="empty-state">You have not placed an order yet. <Link href={`/store/${storeSlug}`}>Start shopping</Link></p>
                  )}
                </div>
              </section>
            </>
          )}

          {section === 'orders' && (
            <>
              <div className="dash-page-heading">
                <div><h1>My orders</h1><p>Track every order you placed at {storeName}</p></div>
                <label className="ca-search">
                  <Search size={15} />
                  <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search orders" aria-label="Search orders" />
                </label>
              </div>
              {visibleOrders.length ? (
                <div className="ca-order-list">
                  {visibleOrders.map((order) => {
                    const cancelled = ['cancelled', 'refunded'].includes(String(order.status))
                    const stage = stageIndex(order.status)
                    return (
                      <article className="panel ca-order" key={order.id}>
                        <div className="ca-order-head">
                          <div>
                            <b>Order {order.orderNumber || order.id.slice(0, 8)}</b>
                            <small>{new Date(order.createdAt).toLocaleString()}</small>
                          </div>
                          <span className={`ca-status ${cancelled ? 'is-bad' : stage === 3 ? 'is-done' : ''}`}>{statusLabel(order.status)}</span>
                        </div>
                        {!cancelled && (
                          <ol className="ca-steps">
                            {['Placed', 'Confirmed', 'On the way', 'Completed'].map((label, index) => (
                              <li key={label} className={index < stage ? 'done' : index === stage ? 'now' : ''}>
                                {index < stage ? <Check size={12} /> : index === 2 ? <Truck size={12} /> : index === 3 ? <PackageCheck size={12} /> : <span className="ca-step-dot" />}
                                <span>{label}</span>
                              </li>
                            ))}
                          </ol>
                        )}
                        <div className="ca-order-items">
                          {order.items.map((item) => (
                            <span key={item.productName}>{item.quantity} × {item.productName}</span>
                          ))}
                        </div>
                        <div className="ca-order-foot">
                          <b>{money(Number(order.total || 0))}</b>
                          <button type="button" className="outline-button" onClick={() => setTrackingId(order.id)}>
                            Track order <ArrowRight size={14} />
                          </button>
                        </div>
                      </article>
                    )
                  })}
                </div>
              ) : (
                <div className="panel ca-empty">
                  <Package size={26} />
                  <h2>{orders.length ? 'No order matches your search' : 'No orders yet'}</h2>
                  <p>{orders.length ? 'Try another order number or product name.' : 'Your orders will appear here after checkout.'}</p>
                  <Link href={`/store/${storeSlug}`} className="primary-button">Go to the store <ArrowRight size={15} /></Link>
                </div>
              )}
            </>
          )}

          {section === 'wishlist' && (
            <>
              <div className="dash-page-heading">
                <div><h1>Saved items</h1><p>Products you kept for later at {storeName}</p></div>
                <div className="heading-actions">
                  <Link href={`/store/${storeSlug}`} className="outline-button">Find more <ArrowRight size={14} /></Link>
                </div>
              </div>
              {savedProducts.length ? (
                <div className="ca-wish-grid">
                  {savedProducts.map((product) => {
                    const image = images(product)[0]
                    return (
                      <article className="ca-wish-card" key={pid(product)}>
                        <div className="ca-wish-media">
                          {image ? <img src={image} alt="" loading="lazy" /> : <Package size={26} />}
                        </div>
                        <div className="ca-wish-copy">
                          {product.category && <small>{product.category}</small>}
                          <b>{pname(product)}</b>
                          <span>{money(pprice(product))}</span>
                        </div>
                        <div className="ca-wish-actions">
                          <Link href={`/store/${storeSlug}`} className="outline-button">View</Link>
                          <button type="button" className="ca-icon-button" aria-label={`Remove ${pname(product)}`} onClick={() => removeSaved(pid(product))}>
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </article>
                    )
                  })}
                </div>
              ) : (
                <div className="panel ca-empty">
                  <Heart size={26} />
                  <h2>{wishlist.length ? 'Saved products are no longer listed' : 'Nothing saved yet'}</h2>
                  <p>Tap the heart on a product in the store to save it here.</p>
                  <Link href={`/store/${storeSlug}`} className="primary-button">Browse products <ArrowRight size={15} /></Link>
                </div>
              )}
            </>
          )}

          {section === 'settings' && (
            <SettingsSection storeSlug={storeSlug} account={account} onSessionChange={onSessionChange} />
          )}

          <footer className="dash-footer">
            <span>Kontorol · {storeName}</span>
            <span>Shopper account</span>
            <Link href={`/store/${storeSlug}`}>Back to store</Link>
          </footer>
        </div>
      </section>

      {trackingId && (
        <OrderTracker
          tenantSlug={storeSlug}
          orderId={trackingId}
          money={money}
          onClose={() => setTrackingId(null)}
        />
      )}
    </main>
  )
}

function SettingsSection({ storeSlug, account, onSessionChange }: {
  storeSlug: string
  account: CustomerAccount
  onSessionChange: () => void
}) {
  const [profile, setProfile] = useState({
    name: account.name,
    phone: account.phone,
    address: account.address,
    city: account.city,
  })
  const [notifications, setNotifications] = useState(account.notifications)
  const [passwords, setPasswords] = useState({ current: '', next: '' })
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault()
    if (!profile.name.trim()) { setError('Enter your name'); return }
    setBusy('profile'); setError(''); setMessage('')
    try {
      const updated = await shopperService.updateProfile(storeSlug, {
        name: profile.name.trim(),
        phone: profile.phone.trim(),
        address: profile.address.trim(),
        city: profile.city.trim(),
        notifications,
      })
      cacheAccount(storeSlug, updated)
      setMessage('Your details were saved')
      onSessionChange()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save your details')
    } finally {
      setBusy('')
    }
  }

  async function savePassword(event: React.FormEvent) {
    event.preventDefault()
    setError(''); setMessage('')
    setBusy('password')
    try {
      await shopperService.changePassword(storeSlug, { currentPassword: passwords.current, newPassword: passwords.next })
      setPasswords({ current: '', next: '' })
      setMessage('Your password was updated')
    } catch (changeError) {
      setError(changeError instanceof Error ? changeError.message : 'Could not change your password')
    } finally {
      setBusy('')
    }
  }

  async function deleteAccount() {
    setBusy('delete')
    try {
      await shopperService.removeMe(storeSlug)
    } catch { /* continue to sign out */ }
    signOut(storeSlug)
    onSessionChange()
  }

  return (
    <>
      <div className="dash-page-heading">
        <div><h1>Settings</h1><p>Manage your details, security, and notifications</p></div>
      </div>
      {message && <div className="panel ca-banner"><Check size={15} /> {message}</div>}
      {error && <div className="panel ca-banner is-error" role="alert"><X size={15} /> {error}</div>}

      <div className="ca-settings-grid">
        <form className="panel ca-settings-card" onSubmit={saveProfile}>
          <div className="panel-heading"><div><h2>Your details</h2><p>Used for delivery and order updates</p></div><UserRound size={17} /></div>
          <label className="ca-field"><span>Full name</span><input value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} /></label>
          <label className="ca-field"><span>Email</span><input value={account.email} readOnly /></label>
          <label className="ca-field"><span>Phone</span><input value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} /></label>
          <label className="ca-field"><span>Delivery address</span><input value={profile.address} onChange={(event) => setProfile({ ...profile, address: event.target.value })} placeholder="Street, area, landmark" /></label>
          <label className="ca-field"><span>City</span><input value={profile.city} onChange={(event) => setProfile({ ...profile, city: event.target.value })} /></label>
          <button type="submit" className="primary-button">Save changes</button>
        </form>

        <div className="ca-settings-side">
          <section className="panel ca-settings-card">
            <div className="panel-heading"><div><h2>Notifications</h2><p>Choose what you hear about</p></div><Bell size={17} /></div>
            <label className="ca-toggle">
              <span><b>Order updates</b><small>Payment and delivery messages</small></span>
              <input type="checkbox" checked={notifications.orderUpdates} onChange={(event) => setNotifications({ ...notifications, orderUpdates: event.target.checked })} />
            </label>
            <label className="ca-toggle">
              <span><b>Offers and news</b><small>Sales and new arrivals from the store</small></span>
              <input type="checkbox" checked={notifications.offers} onChange={(event) => setNotifications({ ...notifications, offers: event.target.checked })} />
            </label>
            <button type="button" className="outline-button" onClick={async () => {
              setBusy('notifications'); setError(''); setMessage('')
              try {
                const updated = await shopperService.updateProfile(storeSlug, { notifications })
                cacheAccount(storeSlug, updated)
                setMessage('Notification settings saved')
                onSessionChange()
              } catch (saveError) {
                setError(saveError instanceof Error ? saveError.message : 'Could not save notifications')
              } finally {
                setBusy('')
              }
            }}>Save notifications</button>
          </section>

          <form className="panel ca-settings-card" onSubmit={savePassword}>
            <div className="panel-heading"><div><h2>Password</h2><p>Keep your account safe</p></div><Settings size={17} /></div>
            <label className="ca-field"><span>Current password</span><input type="password" value={passwords.current} onChange={(event) => setPasswords({ ...passwords, current: event.target.value })} autoComplete="current-password" /></label>
            <label className="ca-field"><span>New password</span><input type="password" value={passwords.next} onChange={(event) => setPasswords({ ...passwords, next: event.target.value })} autoComplete="new-password" placeholder="At least 8 characters" /></label>
            <button type="submit" className="outline-button">Update password</button>
          </form>

          <section className="panel ca-settings-card ca-danger">
            <div className="panel-heading"><div><h2>Account</h2><p>Sign out or close this account</p></div></div>
            <button type="button" className="outline-button" onClick={() => { signOut(storeSlug); onSessionChange() }}><LogOut size={15} /> Sign out</button>
            {confirmDelete ? (
              <div className="ca-confirm">
                <p>Delete this account and its saved orders?</p>
                <div>
                  <button type="button" className="ca-icon-button danger" onClick={deleteAccount}><Trash2 size={15} /> Delete</button>
                  <button type="button" className="outline-button" onClick={() => setConfirmDelete(false)}>Cancel</button>
                </div>
              </div>
            ) : (
              <button type="button" className="text-link ca-danger-link" onClick={() => setConfirmDelete(true)}>Delete my account</button>
            )}
          </section>
        </div>
      </div>
    </>
  )
}


// ─── Order tracking modal ─────────────────────────────────────────────

const TRACK_STAGES = [
  { key: 'placed', label: 'Order placed', icon: Clock },
  { key: 'confirmed', label: 'Confirmed', icon: CheckCircle2 },
  { key: 'fulfilled', label: 'Ready / on the way', icon: Truck },
  { key: 'delivered', label: 'Completed', icon: PackageCheck },
]

function trackStageIndex(status?: string) {
  const s = String(status || '').toLowerCase()
  if (['delivered', 'completed'].includes(s)) return 3
  if (['fulfilled', 'shipped', 'ready', 'out_for_delivery', 'dispatched'].includes(s)) return 2
  if (['confirmed', 'processing', 'paid'].includes(s)) return 1
  return 0
}

function OrderTracker({ tenantSlug, orderId, money, onClose }: {
  tenantSlug: string
  orderId: string
  money: (v: number) => string
  onClose: () => void
}) {
  const [order, setOrder] = useState<any>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function run() {
      try {
        await onlineStoreService.verifyPublicOrderPayment(tenantSlug, orderId).catch(() => null)
        const data = await onlineStoreService.publicOrderStatus(tenantSlug, orderId)
        if (active) setOrder(data)
      } catch (e: any) {
        if (active) setError(e?.response?.data?.message || e?.message || 'We could not find this order')
      }
    }
    void run()
    const timer = window.setInterval(() => {
      onlineStoreService.publicOrderStatus(tenantSlug, orderId).then((d) => { if (active) setOrder(d) }).catch(() => undefined)
    }, 20000)
    return () => { active = false; window.clearInterval(timer) }
  }, [tenantSlug, orderId])

  const cancelled = ['cancelled', 'refunded'].includes(String(order?.status || '').toLowerCase())
  const idx = order ? trackStageIndex(order.status) : 0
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
              <h2>{cancelled ? 'Order cancelled' : awaitingPayment ? 'Awaiting payment' : idx === 0 ? 'Thank you! Order received' : TRACK_STAGES[idx].label}</h2>
              <p>Order <b>{order.orderNumber || order.id.slice(0, 8)}</b> · {new Date(order.createdAt).toLocaleString()}</p>
            </div>
            {!cancelled && (
              <ol className="sf-timeline">
                {TRACK_STAGES.map((s, i) => {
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
