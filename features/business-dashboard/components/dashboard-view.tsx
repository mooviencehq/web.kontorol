'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, ArrowDownRight, ArrowRight, ArrowUpRight, Bell, Boxes, BriefcaseBusiness, CalendarDays, Check, ChevronDown, CircleDollarSign, CircleHelp, Command, CreditCard, Ellipsis, FileBarChart, LayoutDashboard, LogOut, Menu, Package, Plus, Search, Settings, ShoppingCart, SlidersHorizontal, Store, Users, X } from 'lucide-react'
import {
  businessRoleLabels,
  canAccessSection,
  defaultSectionByRole,
  sectionLabels,
  type BusinessRole,
} from '../roles'
import { DashboardActionDialog, type DashboardOrder, type SearchRecord } from './dashboard-action-dialog'
import { WorkspaceSidebar } from './workspace-sidebar'
import WorkspaceModuleView from './workspace-module-view'
const weeklySalesData = [{day:'Mon', sales:390, prev:310},{day:'Tue', sales:520, prev:390},{day:'Wed', sales:440, prev:360},{day:'Thu', sales:610, prev:420},{day:'Fri', sales:560, prev:460},{day:'Sat', sales:730, prev:520},{day:'Sun', sales:650, prev:490}]
const initialOrders: DashboardOrder[] = [
 {id:'#KT-2048', customer:'Amina Yusuf', initials:'AY', product:'Everyday essentials · 4 items', date:'Today, 10:42 AM', amount:'₦84,500', status:'Completed', tone:'green'},
 {id:'#KT-2047', customer:'Daniel Okoro', initials:'DO', product:'Pantry staples · 2 items', date:'Today, 10:18 AM', amount:'₦32,000', status:'Processing', tone:'violet'},
 {id:'#KT-2046', customer:'Ngozi Eze', initials:'NE', product:'Home & living · 3 items', date:'Today, 9:56 AM', amount:'₦112,800', status:'Completed', tone:'green'},
 {id:'#KT-2045', customer:'Tunde Bakare', initials:'TB', product:'Fresh produce · 6 items', date:'Today, 9:31 AM', amount:'₦46,250', status:'Pending', tone:'amber'},
 {id:'#KT-2044', customer:'Bisi Adeyemi', initials:'BA', product:'Personal care · 2 items', date:'Today, 9:12 AM', amount:'₦18,900', status:'Completed', tone:'green'},
]
const stock = [{name:'Golden Penny Pasta 500g',sku:'SKU-0248 · Pantry',qty:'4 units',state:'Low stock'},{name:'Peak Milk Sachet 12g',sku:'SKU-0132 · Dairy',qty:'8 units',state:'Low stock'},{name:'Power Oil 1L',sku:'SKU-0421 · Cooking oil',qty:'0 units',state:'Out of stock'}]

function downloadDashboardReceipt(order: DashboardOrder) {
  const receipt = [
    'KONTOROL DEMO RECEIPT',
    `Order: ${order.id}`,
    `Customer: ${order.customer}`,
    `Items: ${order.product}`,
    `Amount: ${order.amount}`,
    `Status: ${order.status}`,
    `Date: ${order.date}`,
    '',
    'Demo receipt only · no payment was processed.',
  ].join('\n')
  const url = URL.createObjectURL(new Blob([receipt], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${order.id.replace(/^#/, '')}-receipt.txt`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function isPlaceholderSection(section: string) {
  return section !== 'overview'
}

export type DashboardViewProps = {
  basePath: string
  role: BusinessRole
  section: string
  selectedBranch: string
  tenantSlug: string
  tenantName: string
}

export default function DashboardView({basePath,role,section,selectedBranch,tenantSlug,tenantName}:DashboardViewProps) {
  const router = useRouter()
  const [menuOpen,setMenuOpen] = useState(false)
  const [noticeOpen,setNoticeOpen] = useState(false)
  const [actionRow,setActionRow] = useState<string|null>(null)
  const [dialog,setDialog] = useState<string|null>(null)
  const [toast,setToast] = useState('')
  const [period,setPeriod] = useState('This week')
  const [orders,setOrders] = useState(initialOrders)
  const active = sectionLabels[section] ?? 'Overview'
  const isOverview = section === 'overview'
  const isOrders = section === 'orders'
  const branchMultiplier = selectedBranch === 'Lekki Outlet' || selectedBranch === 'Lekki Pharmacy'
    ? 1.08
    : selectedBranch === 'Surulere Market' || selectedBranch === 'Main Street'
      ? 0.84
      : 1
  const data = weeklySalesData.map((point) => ({
    ...point,
    sales: Math.round(point.sales * branchMultiplier),
    prev: Math.round(point.prev * branchMultiplier),
  }))
  const showToast = (message:string) => {
    const receiptId = message.match(/^(#KT-\d+) receipt (?:is ready|prepared)$/)?.[1]
    if (receiptId) {
      const order = orders.find((item) => item.id === receiptId)
      if (order) {
        downloadDashboardReceipt(order)
        message = `${receiptId} receipt downloaded`
      }
    }
    setToast(message)
    window.setTimeout(()=>setToast(''),2600)
  }
  const linkTo = (path:string) => `${basePath}/${path}?role=${role}&branch=${encodeURIComponent(selectedBranch)}`
  const searchRecords = useMemo<SearchRecord[]>(() => [
    ...orders.map((order) => ({ title: order.id, detail: `${order.customer} · ${order.product}`, section: 'orders' })),
    ...stock.map((item) => ({ title: item.name, detail: `${item.sku} · ${item.state}`, section: 'inventory' })),
    { title: 'Customers', detail: 'Customer directory and account details', section: 'customers' },
    { title: 'Products', detail: 'Catalog, prices, and stock levels', section: 'products' },
    { title: 'Reports', detail: 'Sales and business performance', section: 'reports' },
  ].filter((record) => canAccessSection(role, record.section)), [orders, role])
  const navigateTo = (path:string) => {
    setDialog(null)
    router.push(linkTo(path))
  }
  const createSale = (sale:{customer:string;product:string;amount:string}) => {
    const initials = sale.customer.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')
    const newOrder: DashboardOrder = {
      id: `#KT-${2049 + orders.length}`,
      customer: sale.customer,
      initials,
      product: sale.product,
      date: 'Just now',
      amount: `₦${Number(sale.amount).toLocaleString('en-NG')}`,
      status: 'Completed',
      tone: 'green',
    }
    setOrders((current) => [newOrder, ...current])
    setDialog(null)
    showToast(`Sale ${newOrder.id} added to this demo`)
  }
  const cancelOrder = (orderId:string) => {
    setOrders((current) => current.map((order) =>
      order.id === orderId ? { ...order, status: 'Cancelled', tone: 'amber' } : order,
    ))
    setDialog(null)
    showToast(`${orderId} cancelled in this demo`)
  }

  useEffect(() => {
    const onKeyDown = (event:KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setDialog('Search')
      } else if (event.key === 'Escape') {
        setDialog(null)
        setNoticeOpen(false)
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  if (!canAccessSection(role, section)) {
    const defaultSection = defaultSectionByRole[role]
    return (
      <main className="dashboard-shell">
        <WorkspaceSidebar basePath={basePath} isOpen={menuOpen} onClose={() => setMenuOpen(false)} onOpenDialog={setDialog} role={role} selectedBranch={selectedBranch} section={section} tenantSlug={tenantSlug} tenantName={tenantName}/>
        <section className="dash-main">
          <div className="dash-content">
            <section className="panel section-panel role-restricted">
              <span className="eyebrow">ROLE-RESTRICTED PREVIEW</span>
              <h1>This section isn&apos;t available for {businessRoleLabels[role]}.</h1>
              <p>Navigation is filtered for this preview role. Real access control must be enforced by the authenticated backend.</p>
              <Link className="primary-button" href={linkTo(defaultSection)}>Go to {sectionLabels[defaultSection]}</Link>
            </section>
          </div>
        </section>
        <DashboardActionDialog branch={selectedBranch} dialog={dialog} onClose={() => setDialog(null)} onCreateSale={createSale} onCreatePurchaseOrder={(purchase) => { setDialog(null); showToast(`Draft order for ${purchase.quantity} ${purchase.item} from ${purchase.supplier} created`) }} onCancelOrder={cancelOrder} onNavigate={navigateTo} onReceipt={(orderId) => showToast(`${orderId} receipt prepared`)} onSetPeriod={setPeriod} orders={orders} records={searchRecords} role={role} tenantName={tenantName}/>
      </main>
    )
  }

  if (isPlaceholderSection(section)) {
    return (
      <main className="dashboard-shell">
        <WorkspaceSidebar basePath={basePath} isOpen={menuOpen} onClose={() => setMenuOpen(false)} onOpenDialog={setDialog} role={role} selectedBranch={selectedBranch} section={section} tenantSlug={tenantSlug} tenantName={tenantName}/>
        <section className="dash-main">
          <header className="dash-header">
            <button className="mobile-menu" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu size={20}/></button>
            <div className="breadcrumb"><span>{tenantName}</span><span>/</span><span>{selectedBranch}</span><span>/</span><b>{active}</b></div>
            <div className="header-actions"><span className="demo-workspace-note">Preview only · {businessRoleLabels[role]}</span></div>
          </header>
          <div className="dash-content">
            <div className="demo-mode-banner" role="note">Showing demo data for {tenantName} · {selectedBranch}. CRUD changes use local demo data only; authentication, permissions, payment processing, and tenant data isolation require backend services.</div>
            <WorkspaceModuleView key={`${tenantName}-${selectedBranch}-${section}`} section={section} role={role} branch={selectedBranch}/>
          </div>
        </section>
        <DashboardActionDialog branch={selectedBranch} dialog={dialog} onClose={() => setDialog(null)} onCreateSale={createSale} onCreatePurchaseOrder={(purchase) => { setDialog(null); showToast(`Draft order for ${purchase.quantity} ${purchase.item} from ${purchase.supplier} created`) }} onCancelOrder={cancelOrder} onNavigate={navigateTo} onReceipt={(orderId) => showToast(`${orderId} receipt prepared`)} onSetPeriod={setPeriod} orders={orders} records={searchRecords} role={role} tenantName={tenantName}/>
        {toast&&<div className="toast-message" role="status"><span><Check size={14}/></span>{toast}<button aria-label="Dismiss notification" onClick={()=>setToast('')}><X size={14}/></button></div>}
      </main>
    )
  }

  return <main className={`dashboard-shell ${role === 'auditor' ? 'auditor-dashboard' : ''}`}>
    <WorkspaceSidebar basePath={basePath} isOpen={menuOpen} onClose={() => setMenuOpen(false)} onOpenDialog={setDialog} role={role} selectedBranch={selectedBranch} section={section} tenantSlug={tenantSlug} tenantName={tenantName}/>
    <section className="dash-main"><header className="dash-header"><button className="mobile-menu" aria-label="Open menu" onClick={()=>setMenuOpen(true)}><Menu size={20}/></button><div className="breadcrumb"><span>{tenantName}</span><span>/</span><span>{selectedBranch}</span><span>/</span><b>{active}</b></div><div className="header-actions"><button className="search-trigger" aria-label="Search workspace (Ctrl+K)" onClick={()=>setDialog('Search')}><Search size={16}/><span>Search anything...</span><kbd>Ctrl K</kbd></button><div className="header-divider"/><button className={`icon-button notification-trigger ${noticeOpen?'selected':''}`} aria-label="Notifications" onClick={()=>setNoticeOpen(!noticeOpen)}><Bell size={18}/><i/></button><div className="header-divider"/><button className="header-avatar" aria-label="Open profile" onClick={()=>setDialog('Your profile')}>AO</button></div>{noticeOpen&&<div className="notification-panel"><div><b>Notifications</b><button onClick={()=>setNoticeOpen(false)} aria-label="Close notifications"><X size={15}/></button></div><article><span className="notification-symbol amber"><Package size={15}/></span><p><b>3 items are running low</b><small>Check your stock levels · 12 min ago</small></p></article><article><span className="notification-symbol lilac"><ShoppingCart size={15}/></span><p><b>New order received</b><small>Order #KT-2048 · 24 min ago</small></p></article><article><span className="notification-symbol mint"><Check size={15}/></span><p><b>Daily summary is ready</b><small>Your report is available to view · 1 hr ago</small></p></article><button className="all-notifications" onClick={()=>{setNoticeOpen(false);showToast('You are all caught up')}}>View all notifications <ArrowRight size={13}/></button></div>}</header>
      <div className="dash-content"><div className="demo-mode-banner" role="note">Demo preview only. Showing {tenantName} · {selectedBranch}; sign-in, permissions, and tenant data isolation must come from the backend.</div><div className="dash-page-heading"><div><div className="eyebrow">MONDAY, 24 JUNE 2024 · {selectedBranch.toUpperCase()}</div><h1>{isOverview?'Good morning, Amara':active}<span className="heading-spark">{isOverview?'✳':''}</span></h1><p>{isOverview?'Here’s what’s happening with your business today.':`Stay on top of your ${active.toLowerCase()} across every outlet.`}</p></div><div className="heading-actions"><button className="outline-button" onClick={()=>setDialog('Date range')}><CalendarDays size={15}/>{period}<ChevronDown size={13}/></button><button className="primary-button" onClick={()=>setDialog(isOrders?'Create order':section==='products'?'Add product':'New sale')}><Plus size={16}/>{isOrders?'Create order':section==='products'?'Add product':'New sale'}</button></div></div>
      {isOverview?<><div className="kpi-grid"><article className="kpi-card"><div className="kpi-top"><span>Total sales</span><span className="kpi-icon lilac"><CircleDollarSign size={17}/></span></div><b>₦2,458,000</b><div className="kpi-bottom"><span className="trend-up"><ArrowUpRight size={13}/>12.8%</span><span>vs last week</span><span className="mini-spark spark-purple">▁▂▃▂▄▃▅▄▆</span></div></article><article className="kpi-card"><div className="kpi-top"><span>Total orders</span><span className="kpi-icon blue"><ShoppingCart size={17}/></span></div><b>1,284</b><div className="kpi-bottom"><span className="trend-up"><ArrowUpRight size={13}/>8.2%</span><span>vs last week</span><span className="mini-spark spark-blue">▁▂▃▂▄▃▅▄▆</span></div></article><article className="kpi-card"><div className="kpi-top"><span>Average order value</span><span className="kpi-icon green"><CreditCard size={17}/></span></div><b>₦1,914</b><div className="kpi-bottom"><span className="trend-up"><ArrowUpRight size={13}/>4.6%</span><span>vs last week</span><span className="mini-spark spark-green">▁▂▃▂▄▃▅▄▆</span></div></article><article className="kpi-card"><div className="kpi-top"><span>Low stock items</span><span className="kpi-icon amber"><Package size={17}/></span></div><b>08 <small className="kpi-unit">items</small></b><div className="kpi-bottom"><span className="trend-down"><ArrowDownRight size={13}/>2 new</span><span>need attention</span><button className="text-link" onClick={()=>location.assign(linkTo('inventory'))}>View <ArrowRight size={12}/></button></div></article></div>
        <div className="analytics-grid"><section className="panel sales-panel"><div className="panel-heading"><div><h2>Sales overview</h2><p>Track how your business is performing</p></div><button className="select-small" onClick={()=>setPeriod(period==='This week'?'This month':'This week')}>{period}<ChevronDown size={13}/></button></div><div className="chart-legend"><span><i className="legend-current"/> This week</span><span><i className="legend-previous"/> Last week</span></div><div className="dashboard-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{top:8,right:4,left:-12,bottom:0}}><defs><linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8053d4" stopOpacity={0.17}/><stop offset="92%" stopColor="#8053d4" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#f0edf4" strokeDasharray="3 4" vertical={false}/><XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fill:'#9b97a4',fontSize:11}} dy={10}/><YAxis axisLine={false} tickLine={false} tick={{fill:'#9b97a4',fontSize:10}} tickFormatter={(v)=>`₦${v}k`} domain={[0,800]} ticks={[0,200,400,600,800]}/><Tooltip formatter={(v)=>[`₦${v},000`,'Sales']} contentStyle={{border:'1px solid #eeeaf4',borderRadius:12,fontSize:12}}/><Area type="monotone" dataKey="prev" stroke="#d8d4de" strokeDasharray="4 5" strokeWidth={2} fill="transparent"/><Area type="monotone" dataKey="sales" stroke="#8053d4" strokeWidth={2.5} fill="url(#salesFill)"/></AreaChart></ResponsiveContainer></div></section><section className="panel channel-panel"><div className="panel-heading"><div><h2>Sales by channel</h2><p>Where your orders come from</p></div><button className="more-button" aria-label="More channel actions" onClick={()=>setDialog('Sales channels')}><Ellipsis size={19}/></button></div><div className="donut-wrap"><div className="donut-chart"><div className="donut-hole"><b>1,284</b><small>Total orders</small></div></div><div className="donut-center"><Store size={17}/></div></div><div className="channel-legend"><div><span><i className="channel-dot purple-dot"/>In-store</span><b>68% <small>873 orders</small></b></div><div><span><i className="channel-dot blue-dot"/>Online store</span><b>24% <small>308 orders</small></b></div><div><span><i className="channel-dot orange-dot"/>Marketplace</span><b>8% <small>103 orders</small></b></div></div></section></div>
        <div className="lower-grid"><section className="panel orders-panel"><div className="panel-heading"><div><h2>Recent orders</h2><p>Your latest sales across every channel</p></div><Link href={linkTo('orders')} className="panel-link">View all <ArrowRight size={13}/></Link></div><div className="table-scroll"><table className="orders-table"><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>DATE</th><th>AMOUNT</th><th>STATUS</th><th/></tr></thead><tbody>{orders.map(order=><tr key={order.id}><td data-label="Order"><b className="order-id">{order.id}</b></td><td data-label="Customer"><div className="customer-cell"><span className="customer-avatar">{order.initials}</span><span><b>{order.customer}</b><small>{order.product}</small></span></div></td><td className="date-cell" data-label="Date">{order.date}</td><td className="amount-cell" data-label="Amount">{order.amount}</td><td data-label="Status"><span className={`status-pill ${order.tone}`}><i/>{order.status}</span></td><td className="action-cell" data-label="Actions"><button className="more-button row-more" aria-label={`Actions for ${order.id}`} onClick={()=>setActionRow(actionRow===order.id?null:order.id)}><Ellipsis size={18}/></button>{actionRow===order.id&&<div className="row-menu"><button onClick={()=>{setActionRow(null);setDialog(`Order ${order.id}`)}}>View details</button><button onClick={()=>{setActionRow(null);showToast(`${order.id} receipt is ready`)}}>Download receipt</button><button className="danger-option" onClick={()=>{setActionRow(null);setDialog(`Cancel ${order.id}?`)}}>Cancel order</button></div>}</td></tr>)}</tbody></table></div><div className="table-footer"><span>Showing <b>5</b> of <b>1,284</b> orders</span><div><button disabled>Previous</button><button onClick={()=>showToast('Showing the next page')}>Next <ArrowRight size={12}/></button></div></div></section><div className="right-panels"><section className="panel stock-panel"><div className="panel-heading"><div><h2>Stock to watch</h2><p>Keep your best sellers moving</p></div><Link href={linkTo('inventory')} className="panel-link">See all <ArrowRight size={13}/></Link></div><div className="stock-list">{stock.map(item=><div className="stock-item" key={item.sku}><span className="stock-product-icon"><Package size={16}/></span><div><b>{item.name}</b><small>{item.sku}</small></div><span className={`stock-pill ${item.state==='Out of stock'?'out':''}`}>{item.state}</span></div>)}</div><button className="reorder-button" onClick={()=>setDialog('Create purchase order')}><Plus size={14}/> Create purchase order</button></section><section className="marketplace-card"><div className="marketplace-icon"><Activity size={17}/></div><div><span>MARKETPLACE SALES</span><b>₦184,500</b><small><ArrowUpRight size={12}/> 16.4% this week</small></div><ArrowRight className="marketplace-arrow" size={16}/></section></div></div>
      </>:<section className="panel section-panel"><div className="panel-heading"><div><h2>{isOrders?'All orders':active}</h2><p>Manage your {active.toLowerCase()} and keep your business moving.</p></div><button className="outline-button" onClick={()=>setDialog('Filter')}><SlidersHorizontal size={15}/> Filters</button></div><div className="section-tools"><div className="table-search"><Search size={15}/><input placeholder={`Search ${active.toLowerCase()}...`} aria-label={`Search ${active.toLowerCase()}`}/></div><button className="outline-button" onClick={()=>showToast(`${active} export is being prepared`)}>Export <ArrowRight size={13}/></button></div><div className="table-scroll"><table className="orders-table"><thead><tr><th>ORDER</th><th>CUSTOMER</th><th>DATE</th><th>AMOUNT</th><th>STATUS</th><th/></tr></thead><tbody>{orders.concat(orders.slice(0,2)).map((order,i)=><tr key={`${order.id}-${i}`}><td><b className="order-id">{order.id}</b></td><td><div className="customer-cell"><span className="customer-avatar">{order.initials}</span><span><b>{order.customer}</b><small>{order.product}</small></span></div></td><td className="date-cell">{order.date}</td><td className="amount-cell">{order.amount}</td><td><span className={`status-pill ${order.tone}`}><i/>{order.status}</span></td><td className="action-cell"><button className="more-button" aria-label={`Actions for ${order.id}`} onClick={()=>setActionRow(actionRow===order.id?null:order.id)}><Ellipsis size={18}/></button>{actionRow===order.id&&<div className="row-menu"><button onClick={()=>setDialog(`Order ${order.id}`)}>View details</button><button onClick={()=>showToast('Receipt is ready')}>Download receipt</button></div>}</td></tr>)}</tbody></table></div><div className="table-footer"><span>Showing <b>1–7</b> of <b>1,284</b> {active.toLowerCase()}</span><div><button disabled>Previous</button><button onClick={()=>showToast('Showing the next page')}>Next <ArrowRight size={12}/></button></div></div></section>}
      <footer className="dash-footer"><span>© 2024 Kontorol Technologies</span><span><i/> All systems operational</span><a href="mailto:hello@kontorol.com">Need help?</a></footer></div></section>
    <DashboardActionDialog branch={selectedBranch} dialog={dialog} onClose={() => setDialog(null)} onCreateSale={createSale} onCreatePurchaseOrder={(purchase) => { setDialog(null); showToast(`Draft order for ${purchase.quantity} ${purchase.item} from ${purchase.supplier} created`) }} onCancelOrder={cancelOrder} onNavigate={navigateTo} onReceipt={(orderId) => showToast(`${orderId} receipt prepared`)} onSetPeriod={setPeriod} orders={orders} records={searchRecords} role={role} tenantName={tenantName}/>
    {toast&&<div className="toast-message" role="status"><span><Check size={14}/></span>{toast}<button aria-label="Dismiss notification" onClick={()=>setToast('')}><X size={14}/></button></div>}
  </main>
}
