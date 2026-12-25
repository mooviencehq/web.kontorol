'use client'

import notificationService from '@/services/notification.service'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ArrowRight,
  Bell,
  Boxes,
  Building2,
  CalendarDays,
  CircleDollarSign,
  CreditCard,
  Menu,
  Package,
  Search,
  ShoppingCart,
} from 'lucide-react'
import {
  businessRoleLabels,
  canAccessSection,
  defaultSectionByRole,
  getWorkspaceNavigation,
  isBusinessRole,
  sectionLabels,
} from '../roles'
import { WorkspaceSidebar } from './workspace-sidebar'
import WorkspaceModuleView from './workspace-module-view'
import { BusinessMobileNav } from './business-mobile-nav'
import AiAssistantView from './ai-assistant-view'
import { StorefrontAccountsView } from '@/features/customer-account/storefront-accounts'
import { DashboardShellSkeleton, OverviewSkeleton } from './dashboard-skeleton'
import { DashboardActionDialog, type SearchRecord } from './dashboard-action-dialog'
import { dashboardService } from '@/services/dashboard.service'
import { businessService } from '@/services/business.service'
import { orderService } from '@/services/order.service'
import { customerService, productService } from '@/services'
import { tenantService } from '@/services/tenant.service'
import { useAuthStore } from '@/store/auth.store'
import { workspaceHome } from '@/features/auth/redirect'
import type { Branch } from '@/types'

type DashboardViewProps = {
  basePath: string
  section: string
  selectedBranch: string
  tenantSlug: string
  tenantName: string
}

type RecentOrder = {
  id: string
  customer: string
  initials: string
  product: string
  date: string
  amount: number
  status: string
}

function listFrom(result: any): any[] {
  if (Array.isArray(result)) return result
  if (Array.isArray(result?.items)) return result.items
  if (Array.isArray(result?.products)) return result.products
  if (Array.isArray(result?.customers)) return result.customers
  if (Array.isArray(result?.data)) return result.data
  return []
}

function money(value: number, currency = 'NGN') {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value)
}

function initials(value: string) {
  return value.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')
}

function DashboardHeader({
  tenantName,
  selectedBranchName,
  activeSection,
  userInitials,
  onOpenMenu,
  onOpenDialog,
  businessLogo,
}: {
  tenantName: string
  selectedBranchName: string
  activeSection: string
  userInitials: string
  onOpenMenu: () => void
  onOpenDialog: (dialog: string) => void
  businessLogo?: string
}) {
  return (
    <header className="dash-header">
      <button className="mobile-menu" type="button" aria-label="Open menu" onClick={onOpenMenu}><Menu size={20} /></button>
      <div className="breadcrumb"><span>{tenantName}</span><span>/</span><span>{selectedBranchName}</span><span>/</span><b>{activeSection}</b></div>
      <div className="header-actions">
        <button className="search-trigger" type="button" aria-haspopup="dialog" onClick={() => onOpenDialog('Search')}><Search size={16} /><span>Search</span></button>
        <div className="header-divider" />
        <NotificationBell onOpen={() => onOpenDialog('Notifications')} />
        <div className="header-divider" />
        <button className="header-avatar" type="button" aria-label="Open profile" aria-haspopup="dialog" onClick={() => onOpenDialog('Your profile')}>
          {businessLogo
            ? <img src={businessLogo} alt={`${tenantName} logo`} />
            : userInitials || 'U'}
        </button>
      </div>
    </header>
  )
}

/** Bell with an unread badge, refreshed every minute and after reading. */
function NotificationBell({ onOpen }: { onOpen: () => void }) {
  const [unread, setUnread] = useState(0)
  useEffect(() => {
    let active = true
    const refresh = () => notificationService.unreadCount()
      .then((count) => { if (active) setUnread(count) })
      .catch(() => undefined)
    void refresh()
    const timer = window.setInterval(refresh, 60_000)
    window.addEventListener('kontorol:notifications-changed', refresh)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener('kontorol:notifications-changed', refresh)
    }
  }, [])
  return (
    <button className="icon-button notification-bell" type="button" aria-label={unread ? `Open notifications, ${unread} unread` : 'Open notifications'} aria-haspopup="dialog" onClick={onOpen}>
      <Bell size={18} />
      {unread > 0 && <span className="notification-badge">{unread > 99 ? '99+' : unread}</span>}
    </button>
  )
}

export default function DashboardView({
  basePath,
  section,
  selectedBranch,
  tenantSlug,
}: DashboardViewProps) {
  const router = useRouter()
  const user = useAuthStore((state) => state.user)
  const role = user?.roles?.find(isBusinessRole) || null
  const tenantName = user?.businessName || tenantSlug
  const currency = 'NGN'
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [overview, setOverview] = useState<any>(null)
  const [salesChart, setSalesChart] = useState<any[]>([])
  const [lowStock, setLowStock] = useState<any[]>([])
  const [orders, setOrders] = useState<RecentOrder[]>([])
  const [branches, setBranches] = useState<Branch[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [period, setPeriod] = useState('This week')
  const [headerDialog, setHeaderDialog] = useState<string | null>(null)
  const [searchRecords, setSearchRecords] = useState<SearchRecord[]>([])
  const [isLoadingSearch, setIsLoadingSearch] = useState(false)
  const [searchError, setSearchError] = useState('')
  const searchRequestId = useRef(0)
  const [businessLogo, setBusinessLogo] = useState('')

  useEffect(() => {
    if (!user?.tenantId) return
    let active = true
    businessService.get(user.tenantId).then((business) => {
      if (active) setBusinessLogo(business.logoUrl || '')
    }).catch(() => {
      if (active) setBusinessLogo('')
    })
    return () => { active = false }
  }, [user?.tenantId])

  useEffect(() => {
    if (!user) return
    const isPlatformUser = user.roles?.some((value) =>
      ['platform_admin', 'support_agent', 'billing_admin'].includes(value),
    )
    if (isPlatformUser) {
      router.replace('/platform-admin')
      return
    }
    if (!role || !user.tenantSlug || user.tenantSlug !== tenantSlug) {
      router.replace(workspaceHome(user))
      return
    }
    if (!canAccessSection(role, section)) {
      router.replace(`${basePath}/${defaultSectionByRole[role]}`)
    }
  }, [basePath, role, router, section, tenantSlug, user])

  useEffect(() => {
    if (!user?.tenantId) return
    let active = true
    tenantService.branches(user.tenantId).then((result) => {
      if (active) setBranches(result.filter((branch) => branch.active !== false))
    }).catch((requestError) => {
      if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load outlets')
    })
    return () => { active = false }
  }, [user?.tenantId])

  useEffect(() => {
    // Overview widgets are only rendered on the overview page; other sections
    // load their own data, so skip these requests there.
    if (section !== 'overview' || !role || !user?.tenantId) return
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      const branchParams = selectedBranch ? { branchId: selectedBranch } : undefined
      const chartAllowed = ['business_owner', 'branch_manager', 'cashier', 'auditor', 'accountant'].includes(role || '')
      const lowStockAllowed = ['business_owner', 'branch_manager', 'inventory_officer'].includes(role || '')
      const ordersAllowed = ['business_owner', 'branch_manager', 'cashier', 'sales_representative', 'auditor'].includes(role || '')
      const days = period === 'This month' || period === 'Last 30 days' ? 30 : 7
      const results = await Promise.allSettled([
        dashboardService.overview(branchParams),
        chartAllowed ? dashboardService.salesChart({ ...branchParams, days }) : Promise.resolve(null),
        lowStockAllowed ? dashboardService.lowStock(branchParams) : Promise.resolve(null),
        ordersAllowed ? orderService.list({ limit: 5, ...branchParams } as any) : Promise.resolve([]),
      ])
      if (!active) return
      const failures: string[] = []
      const [overviewResult, chartResult, lowStockResult, orderResult] = results
      if (overviewResult.status === 'fulfilled') setOverview(overviewResult.value)
      else failures.push(overviewResult.reason instanceof Error ? overviewResult.reason.message : 'Dashboard overview failed')
      if (chartResult.status === 'fulfilled') setSalesChart(chartResult.value?.data ?? [])
      else failures.push(chartResult.reason instanceof Error ? chartResult.reason.message : 'Sales chart failed')
      if (lowStockResult.status === 'fulfilled') setLowStock(listFrom(lowStockResult.value))
      else failures.push(lowStockResult.reason instanceof Error ? lowStockResult.reason.message : 'Low-stock data failed')
      if (orderResult.status === 'fulfilled') {
        setOrders(listFrom(orderResult.value).map((order: any) => {
          const customer = order.customerName || order.customer?.name || 'Walk-in customer'
          return {
            id: order.orderNumber || order.reference || String(order.id),
            customer,
            initials: initials(customer),
            product: Array.isArray(order.items)
              ? order.items.map((item: any) => item.productName || item.name).filter(Boolean).join(', ')
              : '',
            date: order.createdAt ? new Date(order.createdAt).toLocaleDateString() : '',
            amount: Number(order.total ?? order.amount ?? 0),
            status: String(order.status || 'new'),
          }
        }))
      } else {
        failures.push(orderResult.reason instanceof Error ? orderResult.reason.message : 'Recent orders failed')
      }
      setError(failures.join(' · '))
      setLoading(false)
    }
    void load()
    return () => { active = false }
  }, [period, role, section, selectedBranch, user?.tenantId])

  const chartData = useMemo(() => salesChart.map((point) => ({
    day: point.date ? new Date(point.date).toLocaleDateString('en', { weekday: 'short' }) : '',
    sales: Number(point.total ?? point.sales ?? 0),
  })), [salesChart])
  const selectedBranchName = branches.find((branch) => branch.id === selectedBranch)?.name
    || (selectedBranch ? 'Selected outlet' : 'All outlets')
  const activeSection = sectionLabels[section] || 'Overview'
  const totalSales = Number(overview?.sales?.revenue ?? 0)
  const orderCount = Number(overview?.sales?.count ?? 0)
  const averageOrder = orderCount ? totalSales / orderCount : 0

  function navigateTo(target: string) {
    router.push(`${basePath}/${target}${selectedBranch ? `?branch=${encodeURIComponent(selectedBranch)}` : ''}`)
  }

  function closeHeaderDialog() {
    searchRequestId.current += 1
    setHeaderDialog(null)
    setIsLoadingSearch(false)
  }

  async function openHeaderDialog(dialog: string) {
    setHeaderDialog(dialog)
    if (dialog !== 'Search' || !role || !user?.tenantId) return

    const requestId = ++searchRequestId.current
    const sectionRecords = getWorkspaceNavigation(role).flatMap((group) => group.items.map((item) => ({
      title: item.label,
      detail: `Open ${item.label}`,
      section: item.section,
    })))
    const orderRecords = orders.map((order) => ({
      title: order.id,
      detail: `${order.customer} · ${order.product || 'Recent order'}`,
      section: 'orders',
    }))
    const stockRecords = lowStock.map((product: any) => ({
      title: String(product.name || product.productName || product.sku || 'Product'),
      detail: `${Number(product.stockQty ?? product.quantity ?? 0)} in stock · ${product.sku || product.barcode || ''}`,
      section: 'products',
    }))
    setSearchRecords([...sectionRecords, ...orderRecords, ...stockRecords])
    setSearchError('')
    setIsLoadingSearch(true)

    const [productsResult, customersResult] = await Promise.allSettled([
      productService.list({ limit: 100, tenantId: user.tenantId, branchId: selectedBranch || undefined, onlyActive: true }),
      customerService.list({ limit: 100, branchId: selectedBranch || undefined, status: 'active' }),
    ])
    if (requestId !== searchRequestId.current) return

    const liveRecords = [...sectionRecords, ...orderRecords, ...stockRecords]
    const failures: string[] = []
    if (productsResult.status === 'fulfilled') {
      liveRecords.push(...listFrom(productsResult.value).map((product: any) => ({
        title: String(product.name || product.sku || 'Product'),
        detail: `${product.sku || product.barcode || 'Product'} · ${money(Number(product.sellingPrice ?? 0))}`,
        section: 'products',
      })))
    } else {
      failures.push('Products could not be searched.')
    }
    if (customersResult.status === 'fulfilled') {
      liveRecords.push(...listFrom(customersResult.value).map((customer: any) => ({
        title: String(customer.name || [customer.firstName, customer.lastName].filter(Boolean).join(' ') || customer.email || 'Customer'),
        detail: String(customer.email || customer.phone || 'Active customer'),
        section: 'customers',
      })))
    } else {
      failures.push('Customers could not be searched.')
    }
    setSearchRecords(liveRecords)
    setSearchError(failures.join(' '))
    setIsLoadingSearch(false)
  }

  if (!role || !user?.tenantSlug || user.tenantSlug !== tenantSlug) {
    return <DashboardShellSkeleton variant={section === 'overview' ? 'overview' : 'module'} />
  }

  if (!canAccessSection(role, section)) {
    return <main className="dashboard-shell"><div className="dash-content">Redirecting to your authorized workspace…</div></main>
  }

  if (section !== 'overview') {
    return (
      <>
        <main className="dashboard-shell">
          <WorkspaceSidebar
            basePath={basePath}
            isOpen={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            onOpenDialog={(dialog) => void openHeaderDialog(dialog)}
            role={role}
            selectedBranch={selectedBranch}
            section={section}
            tenantSlug={tenantSlug}
            tenantName={tenantName}
          />
          <BusinessMobileNav
            basePath={basePath}
            role={role}
            section={section}
            selectedBranch={selectedBranch}
            branchName={selectedBranchName}
            tenantName={tenantName}
            onOpenSidebar={() => setSidebarOpen(true)}
            onOpenDialog={(dialog) => void openHeaderDialog(dialog)}
          />
          <section className="dash-main">
            <DashboardHeader
              tenantName={tenantName}
              selectedBranchName={selectedBranchName}
              activeSection={activeSection}
              userInitials={initials(`${user.firstName || ''} ${user.lastName || ''}`)}
              onOpenMenu={() => setSidebarOpen(true)}
              onOpenDialog={(dialog) => void openHeaderDialog(dialog)}
              businessLogo={businessLogo}
            />
            <div className="dash-content">
              {section === 'ai'
                ? <AiAssistantView role={role} />
                : section === 'storefront-accounts'
                  ? <StorefrontAccountsView tenantSlug={tenantSlug} tenantName={tenantName} />
                  : <WorkspaceModuleView key={`${tenantSlug}-${selectedBranch}-${section}`} section={section} role={role} branch={selectedBranchName} branchId={selectedBranch || undefined} />}
            </div>
          </section>
        </main>
        <DashboardActionDialog
          branch={selectedBranchName}
          dialog={headerDialog}
          onClose={closeHeaderDialog}
          onNavigate={navigateTo}
          records={searchRecords}
          isLoadingSearch={isLoadingSearch}
          searchError={searchError}
          role={role}
          tenantName={tenantName}
        />
      </>
    )
  }

  const pageHeading = new Date().toLocaleDateString('en', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).toUpperCase()

  return (
    <>
    <main className={`dashboard-shell ${role === 'auditor' ? 'auditor-dashboard' : ''}`}>
      <WorkspaceSidebar
        basePath={basePath}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onOpenDialog={(dialog) => void openHeaderDialog(dialog)}
        role={role}
        selectedBranch={selectedBranch}
        section={section}
        tenantSlug={tenantSlug}
        tenantName={tenantName}
      />
      <BusinessMobileNav
        basePath={basePath}
        role={role}
        section={section}
        selectedBranch={selectedBranch}
        branchName={selectedBranchName}
        tenantName={tenantName}
        onOpenSidebar={() => setSidebarOpen(true)}
        onOpenDialog={(dialog) => void openHeaderDialog(dialog)}
      />
      <section className="dash-main">
        <DashboardHeader
          tenantName={tenantName}
          selectedBranchName={selectedBranchName}
          activeSection="Overview"
          userInitials={initials(`${user.firstName || ''} ${user.lastName || ''}`)}
          onOpenMenu={() => setSidebarOpen(true)}
          onOpenDialog={(dialog) => void openHeaderDialog(dialog)}
          businessLogo={businessLogo}
        />
        <div className="dash-content">
          <div className="dash-page-heading">
            <div>
              <div className="eyebrow">{pageHeading} · {selectedBranchName.toUpperCase()}</div>
              <h1>Welcome, {user.firstName || tenantName}</h1>
              <p>{businessRoleLabels[role]} workspace overview</p>
            </div>
            <div className="heading-actions">
              <button className="outline-button" onClick={() => setPeriod(period === 'This week' ? 'This month' : 'This week')}>
                <CalendarDays size={15} />{period}
              </button>
              {canAccessSection(role, 'pos') && <button className="primary-button" onClick={() => navigateTo('pos')}><ShoppingCart size={15} />Open point of sale</button>}
            </div>
          </div>

          {error && <div className="panel" role="alert"><b>Some dashboard data could not be loaded.</b><p>{error}</p></div>}
          {loading && !overview && <OverviewSkeleton />}
          {!loading && !overview && <div className="panel" role="alert">Dashboard data is unavailable. Check your connection and try again.</div>}

          {overview && (
            <>
              <div className="kpi-grid">
                <article className="kpi-card"><div className="kpi-top"><span>Sales revenue</span><span className="kpi-icon lilac"><CircleDollarSign size={17} /></span></div><b>{money(totalSales, currency)}</b><div className="kpi-bottom">{period} · {selectedBranchName}</div></article>
                <article className="kpi-card"><div className="kpi-top"><span>Orders</span><span className="kpi-icon blue"><ShoppingCart size={17} /></span></div><b>{orderCount.toLocaleString()}</b><div className="kpi-bottom">Recorded for this period</div></article>
                <article className="kpi-card"><div className="kpi-top"><span>Average order</span><span className="kpi-icon green"><CreditCard size={17} /></span></div><b>{money(averageOrder, currency)}</b><div className="kpi-bottom">Revenue divided by order count</div></article>
                <article className="kpi-card"><div className="kpi-top"><span>Low-stock products</span><span className="kpi-icon amber"><Package size={17} /></span></div><b>{Number(overview?.products?.lowStock ?? lowStock.length).toLocaleString()}</b><div className="kpi-bottom"><button className="text-link" onClick={() => navigateTo('inventory')}>Review inventory <ArrowRight size={12} /></button></div></article>
              </div>

              <div className="analytics-grid">
                <section className="panel sales-panel">
                  <div className="panel-heading"><div><h2>Sales activity</h2><p>Recorded sales over the selected period</p></div><span>{period}</span></div>
                  {chartData.length ? (
                    <div className="dashboard-chart">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={chartData} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
                          <defs><linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8053d4" stopOpacity={0.17} /><stop offset="92%" stopColor="#8053d4" stopOpacity={0} /></linearGradient></defs>
                          <CartesianGrid stroke="#f0edf4" strokeDasharray="3 4" vertical={false} />
                          <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#9b97a4', fontSize: 13.5 }} dy={10} />
                          <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9b97a4', fontSize: 13 }} tickFormatter={(value) => money(Number(value), currency)} />
                          <Tooltip formatter={(value) => [money(Number(value), currency), 'Sales']} />
                          <Area type="monotone" dataKey="sales" stroke="#8053d4" strokeWidth={2.5} fill="url(#salesFill)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  ) : <p className="empty-state">No sales recorded in this period.</p>}
                </section>

                <section className="panel stock-panel">
                  <div className="panel-heading"><div><h2>Stock to watch</h2><p>Products at or below their reorder point</p></div><Link href={`${basePath}/inventory${selectedBranch ? `?branch=${encodeURIComponent(selectedBranch)}` : ''}`} className="panel-link">Inventory <ArrowRight size={13} /></Link></div>
                  <div className="stock-list">
                    {lowStock.slice(0, 6).map((item: any) => (
                      <div className="stock-item" key={item.id || item.productId || item.sku}>
                        <span className="stock-product-icon"><Boxes size={16} /></span>
                        <div><b>{item.name || item.productName}</b><small>{item.sku || item.barcode || ''}</small></div>
                        <span className="stock-pill">{Number(item.stockQty ?? item.quantity ?? 0)} units</span>
                      </div>
                    ))}
                    {!lowStock.length && !loading && <p className="empty-state">No low-stock products found.</p>}
                  </div>
                </section>
              </div>

              <section className="panel orders-panel">
                <div className="panel-heading"><div><h2>Recent orders</h2><p>Latest orders in this workspace</p></div><Link href={`${basePath}/orders${selectedBranch ? `?branch=${encodeURIComponent(selectedBranch)}` : ''}`} className="panel-link">View orders <ArrowRight size={13} /></Link></div>
                <div className="table-scroll">
                  <table className="orders-table">
                    <thead><tr><th>ORDER</th><th>CUSTOMER</th><th>DATE</th><th>AMOUNT</th><th>STATUS</th></tr></thead>
                    <tbody>
                      {orders.map((order) => (
                        <tr key={order.id}>
                          <td data-label="Order"><b className="order-id">{order.id}</b></td>
                          <td data-label="Customer"><div className="customer-cell"><span className="customer-avatar">{order.initials}</span><span><b>{order.customer}</b><small>{order.product}</small></span></div></td>
                          <td className="date-cell" data-label="Date">{order.date}</td>
                          <td className="amount-cell" data-label="Amount">{money(order.amount, currency)}</td>
                          <td data-label="Status"><span className="status-pill"><i />{order.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!orders.length && !loading && <p className="empty-state">No orders have been recorded yet.</p>}
                </div>
              </section>
            </>
          )}
          <footer className="dash-footer"><span>Kontorol · {tenantName}</span><span>{role.replace(/_/g, ' ')}</span><Link href="/auth/security">Security &amp; sessions</Link></footer>
        </div>
      </section>
    </main>
    <DashboardActionDialog
      branch={selectedBranchName}
      dialog={headerDialog}
      onClose={closeHeaderDialog}
      onNavigate={navigateTo}
      records={searchRecords}
      isLoadingSearch={isLoadingSearch}
      searchError={searchError}
      role={role}
      tenantName={tenantName}
    />
    </>
  )
}
