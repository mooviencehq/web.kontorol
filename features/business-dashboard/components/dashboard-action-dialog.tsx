'use client'

import { useMemo, useState, type FormEvent } from 'react'
import { ArrowRight, Check, Command, Search, X } from 'lucide-react'
import { businessRoleLabels, type BusinessRole } from '../roles'
import { useAuthStore } from '@/store/auth.store'

export type DashboardOrder = {
  id: string
  customer: string
  initials: string
  product: string
  date: string
  amount: string
  status: string
  tone: string
}

export type SearchRecord = {
  title: string
  detail: string
  section: string
}

type DashboardActionDialogProps = {
  branch: string
  dialog: string | null
  onClose: () => void
  onCreateSale: (sale: { customer: string; product: string; amount: string }) => void
  onCreatePurchaseOrder: (purchase: { supplier: string; item: string; quantity: string }) => void
  onCancelOrder: (orderId: string) => void
  onNavigate: (section: string) => void
  onReceipt: (orderId: string) => void
  onSetPeriod: (period: string) => void
  orders: DashboardOrder[]
  records: SearchRecord[]
  role: BusinessRole
  tenantName: string
}

export function DashboardActionDialog({
  branch,
  dialog,
  onClose,
  onCreateSale,
  onCreatePurchaseOrder,
  onCancelOrder,
  onNavigate,
  onReceipt,
  onSetPeriod,
  orders,
  records,
  role,
  tenantName,
}: DashboardActionDialogProps) {
  const [query, setQuery] = useState('')
  const authUser = useAuthStore((s) => s.user)
  const displayName = authUser ? [authUser.firstName, authUser.lastName].filter(Boolean).join(' ') || authUser.email || 'Account' : 'Account'
  const [customer, setCustomer] = useState('')
  const [product, setProduct] = useState('')
  const [amount, setAmount] = useState('')
  const [supplier, setSupplier] = useState('')
  const [purchaseItem, setPurchaseItem] = useState('')
  const [quantity, setQuantity] = useState('')
  const [period, setPeriod] = useState('This week')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const searchResults = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    if (!normalizedQuery) return records.slice(0, 5)
    return records.filter((record) =>
      `${record.title} ${record.detail}`.toLocaleLowerCase().includes(normalizedQuery),
    ).slice(0, 8)
  }, [query, records])

  if (!dialog) return null

  const cancelOrderId = dialog.match(/^Cancel (.+)\?$/)?.[1]
  const viewedOrderId = dialog.match(/^Order (.+)$/)?.[1]
  const viewedOrder = orders.find((order) => order.id === viewedOrderId)
  const isSaleForm = dialog === 'New sale' || dialog === 'Create order'
  const isPurchaseForm = dialog === 'Create purchase order'
  const isSearch = dialog === 'Search'
  const isProfile = dialog === 'Your profile' || dialog === 'Account settings'
  const title = viewedOrder ? `Order ${viewedOrder.id}` : dialog

  function submitSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onCreateSale({ customer: customer.trim(), product: product.trim(), amount })
  }

  function submitPurchase(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onCreatePurchaseOrder({ supplier: supplier.trim(), item: purchaseItem.trim(), quantity })
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="action-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <button className="dialog-close" aria-label="Close dialog" onClick={onClose}><X size={18}/></button>
        <div className="dialog-icon"><Command size={19}/></div>
        <h2 id="dialog-title">{title}</h2>

        {isSearch ? (
          <>
            <p>Search demo orders, products, customers, and workspace sections.</p>
            <label className="dialog-search">
              <Search size={16}/>
              <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try “orders” or “milk”" aria-label="Search the workspace"/>
            </label>
            <div className="search-results" role="listbox" aria-label="Search results">
              {searchResults.length ? searchResults.map((record) => (
                <button key={`${record.section}-${record.title}`} role="option" aria-selected="false" onClick={() => onNavigate(record.section)}>
                  <span><b>{record.title}</b><small>{record.detail}</small></span><ArrowRight size={14}/>
                </button>
              )) : <p className="search-empty">No matches. Try a customer, product, or section name.</p>}
            </div>
          </>
        ) : isProfile ? (
          <>
            <p>Your profile and workspace context.</p>
            <div className="profile-summary"><span className="profile-avatar">{displayName.split(/\s+/).slice(0,2).map((p) => p[0]?.toUpperCase() ?? '').join('') || 'U'}</span><span><b>{displayName}</b><small>{businessRoleLabels[role]}</small></span></div>
            <dl className="profile-details">
              <div><dt>Email</dt><dd>{authUser?.email || '—'}</dd></div>
              <div><dt>Business</dt><dd>{tenantName}</dd></div>
              <div><dt>Active branch</dt><dd>{branch}</dd></div>
              <div><dt>Preview role</dt><dd>{businessRoleLabels[role]}</dd></div>
            </dl>
            <p className="dialog-footnote">Profile changes and sign-in are not connected in this frontend preview.</p>
          </>
        ) : viewedOrder ? (
          <>
            <p>Review this order in the local demo workspace.</p>
            <dl className="profile-details">
              <div><dt>Customer</dt><dd>{viewedOrder.customer}</dd></div>
              <div><dt>Items</dt><dd>{viewedOrder.product}</dd></div>
              <div><dt>Amount</dt><dd>{viewedOrder.amount}</dd></div>
              <div><dt>Status</dt><dd>{viewedOrder.status}</dd></div>
              <div><dt>Placed</dt><dd>{viewedOrder.date}</dd></div>
            </dl>
            <div className="dialog-actions">
              <button className="outline-button" onClick={() => onReceipt(viewedOrder.id)}>Prepare receipt</button>
              <button className="primary-button" onClick={onClose}>Done</button>
            </div>
          </>
        ) : cancelOrderId ? (
          <>
            <p>Cancel order {cancelOrderId}? This updates only the local demo order list.</p>
            <div className="dialog-note"><span className="online-dot"/> This action can be undone by changing the order status in the demo.</div>
            <div className="dialog-actions">
              <button className="outline-button" onClick={onClose}>Keep order</button>
              <button className="primary-button destructive-button" onClick={() => onCancelOrder(cancelOrderId)}>Cancel order <ArrowRight size={14}/></button>
            </div>
          </>
        ) : isSaleForm ? (
          <>
            <p>Record a sale in this local demo. No payment will be processed.</p>
            <form className="dialog-form" onSubmit={submitSale}>
              <label>Customer name<input required value={customer} onChange={(event) => setCustomer(event.target.value)} placeholder="Customer name"/></label>
              <label>Items or description<input required value={product} onChange={(event) => setProduct(event.target.value)} placeholder="e.g. Pantry staples · 2 items"/></label>
              <label>Amount (₦)<input required type="number" min="1" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0"/></label>
              <div className="dialog-actions"><button type="button" className="outline-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button">Save sale <ArrowRight size={14}/></button></div>
            </form>
          </>
        ) : isPurchaseForm ? (
          <>
            <p>Draft a purchase order for your selected branch. This stays in local demo state.</p>
            <form className="dialog-form" onSubmit={submitPurchase}>
              <label>Supplier<input required value={supplier} onChange={(event) => setSupplier(event.target.value)} placeholder="Supplier name"/></label>
              <label>Item<input required value={purchaseItem} onChange={(event) => setPurchaseItem(event.target.value)} placeholder="Item to reorder"/></label>
              <label>Quantity<input required type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} placeholder="0"/></label>
              <div className="dialog-actions"><button type="button" className="outline-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button">Create draft <ArrowRight size={14}/></button></div>
            </form>
          </>
        ) : dialog === 'Date range' ? (
          <>
            <p>Choose the reporting period for your dashboard charts.</p>
            <div className="dialog-form">
              <label>Quick range<select value={period} onChange={(event) => setPeriod(event.target.value)}><option>This week</option><option>This month</option><option>Last 30 days</option><option>Year to date</option><option>Custom range</option></select></label>
              {period === 'Custom range' && <div className="date-range-fields"><label>From<input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)}/></label><label>To<input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)}/></label></div>}
              <div className="dialog-actions"><button className="outline-button" onClick={onClose}>Cancel</button><button className="primary-button" onClick={() => { onSetPeriod(period); onClose() }}>Apply range <ArrowRight size={14}/></button></div>
            </div>
          </>
        ) : dialog === 'Sales channels' ? (
          <>
            <p>Order mix for {branch} in this demo period.</p>
            <div className="channel-detail-list"><div><span>In-store</span><b>873 orders · 68%</b></div><div><span>Online store</span><b>308 orders · 24%</b></div><div><span>Marketplace</span><b>103 orders · 8%</b></div></div>
            <div className="dialog-actions"><button className="outline-button" onClick={onClose}>Close</button><button className="primary-button" onClick={() => onNavigate('orders')}>View orders <ArrowRight size={14}/></button></div>
          </>
        ) : (
          <>
            <p>{dialog} is available as an interactive frontend preview for {tenantName}.</p>
            <div className="dialog-note"><span className="online-dot"/> Changes in this preview are not sent to a backend.</div>
            <div className="dialog-actions"><button className="outline-button" onClick={onClose}>Close</button><button className="primary-button" onClick={onClose}>Done <Check size={14}/></button></div>
          </>
        )}
      </section>
    </div>
  )
}
