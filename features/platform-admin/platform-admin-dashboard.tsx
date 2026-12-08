'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { platformAdminService } from '@/services/platform-admin.service'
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

type PlatformAdminDashboardProps = { section?: string }

export default function PlatformAdminDashboard({ section }: PlatformAdminDashboardProps) {
  const [activeSection, setActiveSection] = useState(section || 'overview')
  const [menuOpen, setMenuOpen] = useState(false)
  const [stats, setStats] = useState<any>(null)

  useEffect(() => {
    setActiveSection(section || 'overview')
  }, [section])
  const config: MockModuleConfig | undefined = platformAdminModules[activeSection]

  useEffect(() => {
    let cancelled = false
    platformAdminService.stats().then((data) => {
      if (!cancelled) setStats(data)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [])

  const platformStats = [
    { label: 'Business tenants', value: String(stats?.tenants?.total ?? 0), detail: `${stats?.tenants?.trial ?? 0} on trial`, icon: Building2 },
    { label: 'Active users', value: String(stats?.users?.total ?? 0), detail: 'Across all workspaces', icon: Users },
    { label: 'Support tickets', value: String(stats?.supportTickets?.total ?? 0), detail: `${stats?.supportTickets?.open ?? 0} open`, icon: CreditCard },
    { label: 'Platform health', value: stats ? '99.98%' : '—', detail: 'All systems operational', icon: Activity },
  ]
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
              <Link
                className={`dash-nav-item platform-nav-button ${activeSection === id ? 'active' : ''}`}
                key={id}
                href={id === 'overview' ? '/platform-admin' : `/platform-admin/${id}`}
                aria-current={activeSection === id ? 'page' : undefined}
                onClick={() => setMenuOpen(false)}
              >
                <Icon size={17} /><span>{label}</span>
              </Link>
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
                <Link className="primary-button" href="/platform-admin/tenants">
                  Manage businesses <ArrowRight size={14} />
                </Link>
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
