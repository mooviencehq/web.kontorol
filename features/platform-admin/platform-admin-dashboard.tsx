'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { platformAdminService } from '@/services/platform-admin.service'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  Activity,
  ArrowRight,
  Building2,
  CreditCard,
  FileBarChart,
  LayoutDashboard,
  LifeBuoy,
  Menu,
  Settings,
  Users,
} from 'lucide-react'
import WorkspaceModuleView from '@/features/business-dashboard/components/workspace-module-view'
import type { MockModuleConfig } from '@/features/business-dashboard/mock-module-data'
import { platformAdminModules } from './mock-platform-data'

const navigation = [
  { id: 'overview', label: 'Platform overview', icon: LayoutDashboard },
  { id: 'tenants', label: 'Business directory', icon: Building2 },
  { id: 'users', label: 'Platform users', icon: Users },
  { id: 'subscriptions', label: 'Subscriptions', icon: CreditCard },
  { id: 'analytics', label: 'Platform analytics', icon: FileBarChart },
  { id: 'settings', label: 'Global settings', icon: Settings },
  { id: 'support', label: 'Customer support', icon: LifeBuoy },
  { id: 'audit', label: 'Activity & audit', icon: Activity },
]

const platformStatsFallback = [
  { label: 'Business tenants', value: '1,284', detail: '3 require review', icon: Building2 },
  { label: 'Active users', value: '8,492', detail: 'Across all workspaces', icon: Users },
  { label: 'Subscriptions', value: '1,106', detail: '91% active', icon: CreditCard },
  { label: 'Platform health', value: '99.98%', detail: 'All systems operational', icon: Activity },
]

const platformTrend = [
  { day: 'Mon', tenants: 12, users: 54 },
  { day: 'Tue', tenants: 17, users: 72 },
  { day: 'Wed', tenants: 14, users: 63 },
  { day: 'Thu', tenants: 22, users: 88 },
  { day: 'Fri', tenants: 19, users: 81 },
  { day: 'Sat', tenants: 27, users: 106 },
  { day: 'Sun', tenants: 24, users: 94 },
]

export default function PlatformAdminDashboard() {
  const [activeSection, setActiveSection] = useState('overview')
  const [menuOpen, setMenuOpen] = useState(false)
  const [stats, setStats] = useState<any>(null)
  const config: MockModuleConfig | undefined = platformAdminModules[activeSection]

  useEffect(() => {
    let cancelled = false
    platformAdminService.stats().then((data) => {
      if (!cancelled) setStats(data)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  const platformStats = stats
    ? [
        { label: 'Business tenants', value: String(stats.tenants?.total ?? 1284), detail: `${stats.tenants?.trial ?? 0} on trial`, icon: Building2 },
        { label: 'Active users', value: String(stats.users?.total ?? 8492), detail: 'Across all workspaces', icon: Users },
        { label: 'Support tickets', value: String(stats.supportTickets?.total ?? 0), detail: `${stats.supportTickets?.open ?? 0} open`, icon: CreditCard },
        { label: 'Platform health', value: '99.98%', detail: 'All systems operational', icon: Activity },
      ]
    : platformStatsFallback
  const activeLabel = navigation.find((item) => item.id === activeSection)?.label ?? 'Platform overview'

  return (
    <main className="dashboard-shell">
      <aside className={`dash-sidebar platform-admin-sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <Link href="/" className="brand dash-brand"><span className="brand-mark" />kontorol</Link>
        <div className="workspace-switch">
          <span className="workspace-avatar">K</span>
          <span><b>Kontorol Platform</b><small>Platform administration</small></span>
        </div>
        <div className="demo-workspace-note">Super admin · Full platform control</div>
        <nav className="dash-nav" aria-label="Platform administration">
          <div className="nav-group">
            <span className="nav-group-title">PLATFORM</span>
            {navigation.map(({ id, label, icon: Icon }) => (
              <button
                className={`dash-nav-item platform-nav-button ${activeSection === id ? 'active' : ''}`}
                key={id}
                type="button"
                aria-current={activeSection === id ? 'page' : undefined}
                onClick={() => {
                  setActiveSection(id)
                  setMenuOpen(false)
                }}
              >
                <Icon size={17} /><span>{label}</span>
              </button>
            ))}
          </div>
        </nav>
        <div className="sidebar-bottom">
          <Link className="dash-nav-item" href="/auth/login">Return to sign in</Link>
        </div>
      </aside>
      {menuOpen && <button className="sidebar-scrim" type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}
      <section className="dash-main">
        <header className="dash-header">
          <button className="mobile-menu" type="button" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu size={20} /></button>
          <div className="breadcrumb"><span>Kontorol</span><span>/</span><b>{activeLabel}</b></div>
          <div className="header-actions"><span className="platform-admin-user"><span>PA</span> Platform Admin</span></div>
        </header>
        <div className="dash-content">
          {activeSection === 'overview' ? (
            <>
              <div className="dash-page-heading">
                <div>
                  <div className="eyebrow">PLATFORM OPERATIONS</div>
                  <h1>Platform overview</h1>
                  <p>Manage tenant accounts, subscriptions, users, and platform services from one place.</p>
                </div>
                <button className="primary-button" type="button" onClick={() => setActiveSection('tenants')}>
                  Manage businesses <ArrowRight size={14} />
                </button>
              </div>
              <div className="kpi-grid platform-admin-stats">
                {platformStats.map(({ label, value, detail, icon: Icon }) => (
                  <article className="kpi-card" key={label}>
                    <div className="kpi-top"><span>{label}</span><span className="kpi-icon lilac"><Icon size={17} /></span></div>
                    <b>{value}</b>
                    <div className="kpi-bottom">{detail}</div>
                  </article>
                ))}
              </div>
              <section className="panel platform-growth-panel">
                <div className="panel-heading">
                  <div><h2>Platform growth</h2><p>New business tenants and users this week · demo data</p></div>
                  <div className="chart-legend"><span><i className="legend-current"/> New tenants</span><span><i className="legend-previous"/> New users</span></div>
                </div>
                <div className="platform-growth-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={platformTrend} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                      <defs>
                        <linearGradient id="platformTenantFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8053d4" stopOpacity={0.17}/><stop offset="95%" stopColor="#8053d4" stopOpacity={0}/></linearGradient>
                        <linearGradient id="platformUserFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#69a3d8" stopOpacity={0.13}/><stop offset="95%" stopColor="#69a3d8" stopOpacity={0}/></linearGradient>
                      </defs>
                      <CartesianGrid stroke="#f0edf4" strokeDasharray="3 4" vertical={false}/>
                      <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#9b97a4', fontSize: 10 }} dy={8}/>
                      <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#9b97a4', fontSize: 10 }}/>
                      <Tooltip contentStyle={{ border: '1px solid #eeeaf4', borderRadius: 10, fontSize: 11 }}/>
                      <Area type="monotone" dataKey="users" name="New users" stroke="#69a3d8" strokeWidth={2} fill="url(#platformUserFill)"/>
                      <Area type="monotone" dataKey="tenants" name="New tenants" stroke="#8053d4" strokeWidth={2.5} fill="url(#platformTenantFill)"/>
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </section>
              <section className="platform-admin-module">
                <WorkspaceModuleView key="overview-tenants" section="tenants" config={platformAdminModules.tenants} />
              </section>
            </>
          ) : config ? (
            <WorkspaceModuleView key={activeSection} section={activeSection} config={config} />
          ) : (
            <section className="panel section-panel role-restricted">
              <h1>{activeLabel}</h1>
              <p>This platform section is not available in the current demo.</p>
            </section>
          )}
        </div>
      </section>
    </main>
  )
}
