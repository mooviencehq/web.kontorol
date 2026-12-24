'use client'

import notificationService from '@/services/notification.service'

import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Bell, Check, Command, Search, X } from 'lucide-react'
import { businessRoleLabels, type BusinessRole } from '../roles'
import { useAuthStore } from '@/store/auth.store'
import { useRouter } from 'next/navigation'
import { businessService } from '@/services/business.service'
import { tenantService } from '@/services/tenant.service'

export type DashboardOrder = {
  id: string
  backendId?: string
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
  onCreateSale?: (sale: { customer: string; product: string; amount: string }) => void
  onCreatePurchaseOrder?: (purchase: { supplier: string; item: string; quantity: string }) => void
  onCancelOrder?: (orderId: string) => void
  onNavigate: (section: string) => void
  onReceipt?: (orderId: string) => void
  onSetPeriod?: (period: string) => void
  orders?: DashboardOrder[]
  records: SearchRecord[]
  isLoadingSearch?: boolean
  searchError?: string
  role: BusinessRole
  tenantName: string
}

function timeAgo(value?: string) {
  if (!value) return ''
  const seconds = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  return new Date(value).toLocaleDateString()
}

export function DashboardActionDialog({
  branch,
  dialog,
  onClose,
  onCancelOrder,
  onNavigate,
  onReceipt,
  onSetPeriod,
  orders = [],
  records,
  isLoadingSearch = false,
  searchError = '',
  role,
  tenantName,
}: DashboardActionDialogProps) {
  const [query, setQuery] = useState('')
  const authUser = useAuthStore((s) => s.user)
  const displayName = authUser ? [authUser.firstName, authUser.lastName].filter(Boolean).join(' ') || authUser.email || 'Account' : 'Account'
  const [period, setPeriod] = useState('This week')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const router = useRouter()
  const logout = useAuthStore((s) => s.logout)
  const [businessLogo, setBusinessLogo] = useState('')
  const [business, setBusiness] = useState<any>(null)
  const [storeUrl, setStoreUrl] = useState('')
  const [notifications, setNotifications] = useState<any[]>([])
  const [notificationsLoading, setNotificationsLoading] = useState(false)

  useEffect(() => {
    if (!authUser?.tenantId) return
    let active = true
    businessService.get(authUser.tenantId).then((tenant) => {
      if (!active) return
      setBusiness(tenant)
      setBusinessLogo(tenant.logoUrl || '')
      setStoreUrl(`/store/${tenant.slug || authUser.tenantSlug || ''}`)
    }).catch(() => {
      setBusinessLogo('')
      setStoreUrl(`/store/${authUser.tenantSlug || ''}`)
    })
    return () => { active = false }
  }, [authUser?.tenantId, authUser?.tenantSlug])

  useEffect(() => {
    if (dialog !== 'Notifications' || !authUser?.tenantId) return
    let active = true
    setNotificationsLoading(true)
    notificationService.list({ limit: 30 })
      .then((data) => {
        if (active) setNotifications(Array.isArray(data?.items) ? data.items : [])
      })
      .catch(() => {
        if (active) setNotifications([])
      })
      .finally(() => {
        if (active) setNotificationsLoading(false)
      })
    return () => { active = false }
  }, [dialog, authUser?.tenantId])

  useEffect(() => setQuery(''), [dialog])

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
  const viewedOrder = orders.find((order) => order.id === viewedOrderId || order.backendId === viewedOrderId)
  const isSaleForm = dialog === 'New sale' || dialog === 'Create order'
  const isPurchaseForm = dialog === 'Create purchase order'
  const isSearch = dialog === 'Search'
  const isProfile = dialog === 'Your profile'
  const isAccountSettings = dialog === 'Account settings'
  const isNotifications = dialog === 'Notifications'
  const title = viewedOrder ? `Order ${viewedOrder.id}` : dialog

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
            <p>Search active products, customers, recent orders, and workspace sections.</p>
            <label className="dialog-search">
              <Search size={16}/>
              <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try “orders” or “milk”" aria-label="Search the workspace"/>
            </label>
            {isLoadingSearch && <p className="dialog-footnote" role="status">Searching your workspace…</p>}
            {searchError && <p className="dialog-footnote" role="alert">{searchError}</p>}
            <div className="search-results" role="listbox" aria-label="Search results">
              {searchResults.length ? searchResults.map((record) => (
                <button key={`${record.section}-${record.title}`} role="option" aria-selected="false" onClick={() => { onNavigate(record.section); onClose() }}>
                  <span><b>{record.title}</b><small>{record.detail}</small></span><ArrowRight size={14}/>
                </button>
              )) : isLoadingSearch
                ? null
                : <p className="search-empty">No matches. Try a customer, product, or section name.</p>}
            </div>
          </>
        ) : isProfile ? (
          <>
            <p>Your profile and workspace context.</p>
            <div className="profile-summary profile-summary-rich">
              {businessLogo
                ? <img className="profile-business-logo" src={businessLogo} alt={`${tenantName} logo`} />
                : <span className="profile-avatar">{displayName.split(/\s+/).slice(0,2).map((p) => p[0]?.toUpperCase() ?? '').join('') || 'U'}</span>}
              <div className="profile-summary-text">
                <b>{displayName}</b>
                <small>{authUser?.email || '—'}</small>
                <span className="profile-role-badge">{businessRoleLabels[role]}</span>
              </div>
            </div>
            <dl className="profile-details">
              <div><dt>Full name</dt><dd>{displayName}</dd></div>
              <div><dt>Email</dt><dd>{authUser?.email || '—'}</dd></div>
              <div><dt>Role</dt><dd>{businessRoleLabels[role]}</dd></div>
              <div><dt>Business</dt><dd>{tenantName}</dd></div>
              <div><dt>Active branch</dt><dd>{branch || 'All outlets'}</dd></div>
              <div><dt>Plan</dt><dd>{business?.plan || '—'}</dd></div>
              <div><dt>Business email</dt><dd>{business?.email || '—'}</dd></div>
              <div><dt>Business phone</dt><dd>{business?.phone || '—'}</dd></div>
              <div><dt>Security</dt><dd>{authUser?.mfaEnabled ? 'MFA enabled' : 'MFA not enabled'}</dd></div>
              <div><dt>Permissions</dt><dd>{Array.isArray(authUser?.permissions) ? authUser.permissions.length : 0}</dd></div>
            </dl>
          </>
        ) : isAccountSettings ? (
          <>
            <p>Account and storefront actions.</p>
            {businessLogo && <img className="account-business-logo" src={businessLogo} alt={`${tenantName} logo`} />}
            <dl className="profile-details">
              <div><dt>Signed in as</dt><dd>{displayName}</dd></div>
              <div><dt>Business</dt><dd>{tenantName}</dd></div>
              <div><dt>Storefront URL</dt><dd>{storeUrl || `/store/${authUser?.tenantSlug || ''}`}</dd></div>
            </dl>
            <div className="dialog-actions">
              {storeUrl && <button type="button" className="outline-button" onClick={() => window.open(storeUrl, '_blank')}>Open storefront</button>}
              <button type="button" className="primary-button destructive-button" onClick={async () => {
                await logout()
                router.replace('/auth/login')
              }}>Logout</button>
            </div>
          </>
        ) : isNotifications ? (
          <>
            <p>Updates for {tenantName} and {branch}.</p>
            {notificationsLoading ? (
              <div className="notification-empty-state"><b>Loading notifications…</b></div>
            ) : notifications.length ? (
              <div className="notification-list">
                {notifications.slice(0, 8).map((item: any) => (
                  <button
                    type="button"
                    className={`notification-list-item ${item.read ? '' : 'unread'}`}
                    key={item.id}
                    onClick={async () => {
                      if (item.read) return
                      await notificationService.markRead([item.id]).catch(() => undefined)
                      setNotifications((current) => current.map((record) =>
                        record.id === item.id ? { ...record, read: true } : record,
                      ))
                      window.dispatchEvent(new Event('kontorol:notifications-changed'))
                    }}
                  >
                    <span><b>{item.title}</b><small>{item.message}</small><small className="notification-time">{timeAgo(item.createdAt)}</small></span>
                    {!item.read && <i />}
                  </button>
                ))}
              </div>
            ) : (
              <div className="notification-empty-state">
                <span className="notification-empty-icon"><Bell size={19}/></span>
                <b>You&apos;re all caught up</b>
                <small>New order, inventory, and team updates will appear here.</small>
              </div>
            )}
            <div className="dialog-actions">
              {notifications.some((item: any) => !item.read) && (
                <button className="outline-button" onClick={async () => {
                  await notificationService.markAllRead().catch(() => undefined)
                  setNotifications((current) => current.map((record) => ({ ...record, read: true })))
                  window.dispatchEvent(new Event('kontorol:notifications-changed'))
                }}>Mark all read</button>
              )}
              <button className="primary-button" onClick={onClose}>Done <Check size={14}/></button>
            </div>
          </>
        ) : viewedOrder ? (
          <>
            <p>Review the order recorded in your business workspace.</p>
            <dl className="profile-details">
              <div><dt>Customer</dt><dd>{viewedOrder.customer}</dd></div>
              <div><dt>Items</dt><dd>{viewedOrder.product}</dd></div>
              <div><dt>Amount</dt><dd>{viewedOrder.amount}</dd></div>
              <div><dt>Status</dt><dd>{viewedOrder.status}</dd></div>
              <div><dt>Placed</dt><dd>{viewedOrder.date}</dd></div>
            </dl>
            <div className="dialog-actions">
              <button className="outline-button" onClick={() => onReceipt?.(viewedOrder.backendId || viewedOrder.id)}>Prepare receipt</button>
              <button className="primary-button" onClick={onClose}>Done</button>
            </div>
          </>
        ) : cancelOrderId ? (
          <>
            <p>Cancel order {cancelOrderId}? This will update the saved order.</p>
            <div className="dialog-actions">
              <button className="outline-button" onClick={onClose}>Keep order</button>
              <button className="primary-button destructive-button" onClick={() => onCancelOrder?.(cancelOrderId)}>Cancel order <ArrowRight size={14}/></button>
            </div>
          </>
        ) : isSaleForm ? (
          <>
            <p>Open the point of sale to select products, calculate totals, and record a real transaction.</p>
            <div className="dialog-actions"><button type="button" className="outline-button" onClick={onClose}>Cancel</button><button type="button" className="primary-button" onClick={() => onNavigate('pos')}>Open checkout <ArrowRight size={14}/></button></div>
          </>
        ) : isPurchaseForm ? (
          <>
            <p>Open purchasing to choose a supplier and create a saved purchase order.</p>
            <div className="dialog-actions"><button type="button" className="outline-button" onClick={onClose}>Cancel</button><button type="button" className="primary-button" onClick={() => onNavigate('purchases')}>Open purchasing <ArrowRight size={14}/></button></div>
          </>
        ) : dialog === 'Date range' ? (
          <>
            <p>Choose the reporting period for your dashboard charts.</p>
            <div className="dialog-form">
              <label>Quick range<select value={period} onChange={(event) => setPeriod(event.target.value)}><option>This week</option><option>This month</option><option>Last 30 days</option><option>Year to date</option><option>Custom range</option></select></label>
              {period === 'Custom range' && <div className="date-range-fields"><label>From<input type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)}/></label><label>To<input type="date" value={toDate} onChange={(event) => setToDate(event.target.value)}/></label></div>}
              <div className="dialog-actions"><button className="outline-button" onClick={onClose}>Cancel</button><button className="primary-button" onClick={() => { onSetPeriod?.(period); onClose() }}>Apply range <ArrowRight size={14}/></button></div>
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
            <p>{dialog} for {tenantName}.</p>
            <div className="dialog-actions"><button className="outline-button" onClick={onClose}>Close</button><button className="primary-button" onClick={onClose}>Done <Check size={14}/></button></div>
          </>
        )}
      </section>
    </div>
  )
}
