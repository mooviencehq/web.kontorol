'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { platformAdminService } from '@/services/platform-admin.service'
import {
  Activity,
  ArrowRight,
  Building2,
  CreditCard,
  Eye,
  Package,
  FileBarChart,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react'
import WorkspaceModuleView from '@/features/business-dashboard/components/workspace-module-view'
import { ActionSheet, DetailsDialog, RowActionsButton } from '@/components/ui/app-dialog'
import { MobileBottomNav } from '@/components/ui/mobile-bottom-nav'
import type { ModuleConfig } from '@/features/business-dashboard/mock-module-data'
import { platformAdminModules } from './mock-platform-data'
import { AuditLogPanel, PlatformSettingsPanel, TenantDirectoryPanel, WithdrawalsPanel } from './platform-admin-panels'
import { isPlatformUser, workspaceHome } from '@/features/auth/redirect'
import { useAuthStore } from '@/store/auth.store'

const USER_PAGE_SIZE = 10
const unsupportedSections = new Set<string>()

function requestErrorMessage(error: unknown): string {
  const requestError = error as { response?: { data?: { message?: string } }; message?: string }
  const message = requestError?.response?.data?.message ?? requestError?.message
  return typeof message === 'string' ? message : 'The request could not be completed.'
}

function formattedDate(value?: string | null): string {
  if (!value) return 'Never'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString()
}

const navigation = [
  { id: 'overview', label: 'Platform overview', icon: LayoutDashboard },
  { id: 'tenants', label: 'Business directory', icon: Building2 },
  { id: 'users', label: 'Platform users', icon: Users },
  { id: 'subscriptions', label: 'Subscriptions', icon: CreditCard },
  { id: 'payouts', label: 'Payouts', icon: Wallet },
  { id: 'analytics', label: 'Platform analytics', icon: FileBarChart },
  { id: 'settings', label: 'Global settings', icon: Settings },
  { id: 'support', label: 'Customer support', icon: LifeBuoy },
  { id: 'system-products', label: 'System products', icon: Package },
  { id: 'audit', label: 'Activity & audit', icon: Activity },
]

type PlatformAdminDashboardProps = { section?: string }

export default function PlatformAdminDashboard({ section }: PlatformAdminDashboardProps) {
  const router = useRouter()
  const user = useAuthStore((state) => state.user)
  const initialized = useAuthStore((state) => state.initialized)
  const logout = useAuthStore((state) => state.logout)
  const [signingOut, setSigningOut] = useState(false)
  const [activeSection, setActiveSection] = useState(section || 'overview')
  const [menuOpen, setMenuOpen] = useState(false)
  const [stats, setStats] = useState<any>(null)
  const [statsError, setStatsError] = useState('')
  const [statsLoading, setStatsLoading] = useState(false)
  const [users, setUsers] = useState<any[]>([])
  const [usersTotal, setUsersTotal] = useState(0)
  const [usersTotalPages, setUsersTotalPages] = useState(1)
  const [usersPage, setUsersPage] = useState(1)
  const [usersSearch, setUsersSearch] = useState('')
  const [usersLoading, setUsersLoading] = useState(false)
  const [usersError, setUsersError] = useState('')
  const [usersReload, setUsersReload] = useState(0)
  const [userActing, setUserActing] = useState<any | null>(null)
  const [userViewing, setUserViewing] = useState<any | null>(null)
  const [analytics, setAnalytics] = useState<any>(null)
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  const [analyticsError, setAnalyticsError] = useState('')
  const [analyticsReload, setAnalyticsReload] = useState(0)

  useEffect(() => {
    setActiveSection(section || 'overview')
  }, [section])

  useEffect(() => {
    if (initialized && user && !isPlatformUser(user)) router.replace(workspaceHome(user))
  }, [initialized, router, user])

  const loadStats = useCallback(async () => {
    setStatsLoading(true)
    setStatsError('')
    try {
      setStats(await platformAdminService.stats())
    } catch (error) {
      setStats(null)
      setStatsError(requestErrorMessage(error))
    } finally {
      setStatsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!initialized || !isPlatformUser(user)) return
    void loadStats()
  }, [initialized, loadStats, user])

  useEffect(() => {
    if (activeSection !== 'users' || !isPlatformUser(user)) return
    let cancelled = false
    setUsersLoading(true)
    setUsersError('')
    platformAdminService.users({
      page: usersPage,
      limit: USER_PAGE_SIZE,
      search: usersSearch.trim() || undefined,
    }).then((result) => {
      if (cancelled) return
      setUsers(Array.isArray(result?.items) ? result.items : [])
      setUsersTotal(Number(result?.total) || 0)
      setUsersTotalPages(Math.max(1, Number(result?.totalPages) || 1))
    }).catch((error) => {
      if (cancelled) return
      setUsers([])
      setUsersTotal(0)
      setUsersTotalPages(1)
      setUsersError(requestErrorMessage(error))
    }).finally(() => {
      if (!cancelled) setUsersLoading(false)
    })
    return () => { cancelled = true }
  }, [activeSection, usersPage, usersReload, usersSearch, user])

  useEffect(() => {
    if (activeSection !== 'analytics' || !isPlatformUser(user)) return
    let cancelled = false
    setAnalyticsLoading(true)
    setAnalyticsError('')
    platformAdminService.analytics().then((result) => {
      if (!cancelled) setAnalytics(result)
    }).catch((error) => {
      if (cancelled) return
      setAnalytics(null)
      setAnalyticsError(requestErrorMessage(error))
    }).finally(() => {
      if (!cancelled) setAnalyticsLoading(false)
    })
    return () => { cancelled = true }
  }, [activeSection, analyticsReload, user])

  const config: ModuleConfig | undefined = platformAdminModules[activeSection]

  const platformStats = [
    { label: 'Business tenants', value: statsLoading ? 'Loading…' : stats ? String(stats.tenants?.total ?? 0) : 'Unavailable', detail: stats ? `${stats.tenants?.trial ?? 0} on trial` : 'Live tenant data', icon: Building2 },
    { label: 'Users', value: statsLoading ? 'Loading…' : stats ? String(stats.users?.total ?? 0) : 'Unavailable', detail: 'Across all workspaces', icon: Users },
    { label: 'Support tickets', value: statsLoading ? 'Loading…' : stats ? String(stats.supportTickets?.total ?? 0) : 'Unavailable', detail: stats ? `${stats.supportTickets?.open ?? 0} open` : 'Live ticket data', icon: CreditCard },
    { label: 'Platform health', value: 'Unavailable', detail: 'Uptime monitoring is not configured', icon: Activity },
  ]
  const activeLabel = navigation.find((item) => item.id === activeSection)?.label ?? 'Platform overview'

  if (!initialized || !user) return null
  if (!isPlatformUser(user)) {
    return (
      <main className="dashboard-shell">
        <section className="panel section-panel role-restricted" role="alert">
          <h1>Platform access restricted</h1>
          <p>Your account does not have a platform administration role.</p>
        </section>
      </main>
    )
  }

  return (
    <main className="dashboard-shell">
      <aside className={`dash-sidebar platform-admin-sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <Link href="/" className="brand dash-brand"><span className="brand-mark" />kontorol</Link>
        <div className="workspace-switch">
          <span className="workspace-avatar">K</span>
          <span><b>Kontorol Platform</b><small>Platform administration</small></span>
        </div>
        <div className="demo-workspace-note">{user.roles.map((role) => role.replace(/_/g, ' ')).join(' · ')}</div>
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
          <Link href="/auth/security" className="sidebar-security-link">
            <ShieldCheck size={14} /> Security &amp; sessions
          </Link>
          <div className="sidebar-profile">
            <div className="user-avatar">{([user.firstName, user.lastName].filter(Boolean).map((p) => p![0]?.toUpperCase()).join('') || 'PA').slice(0, 2)}</div>
            <div><b>{[user.firstName, user.lastName].filter(Boolean).join(' ') || user.email}</b><small>{(user.roles[0] || 'platform').replace(/_/g, ' ')}</small></div>
            <button
              type="button"
              aria-label="Log out"
              title="Log out"
              disabled={signingOut}
              onClick={async () => {
                setSigningOut(true)
                try { await logout() } finally { router.replace('/auth/login') }
              }}
            ><LogOut size={18} /></button>
          </div>
        </div>
      </aside>
      {menuOpen && <button className="sidebar-scrim" type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}
      <section className="dash-main">
        <header className="dash-header">
          <button className="mobile-menu" type="button" aria-label="Open menu" onClick={() => setMenuOpen(true)}><Menu size={20} /></button>
          <div className="breadcrumb"><span>Kontorol</span><span>/</span><b>{activeLabel}</b></div>
          <div className="header-actions"><span className="platform-admin-user"><span>PA</span> {[user.firstName, user.lastName].filter(Boolean).join(' ') || 'Platform user'}</span></div>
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
              {statsError && (
                <section className="panel section-panel" role="alert">
                  <b>Platform statistics could not be loaded.</b>
                  <p>{statsError}</p>
                  <button className="outline-button" type="button" onClick={() => void loadStats()}>Retry</button>
                </section>
              )}
              <section className="platform-admin-module">
                <TenantDirectoryPanel />
              </section>
            </>
          ) : activeSection === 'users' ? (
            <section className="panel section-panel">
              <div className="dash-page-heading">
                <div>
                  <div className="eyebrow">PLATFORM DIRECTORY</div>
                  <h1>Platform users</h1>
                  <p>Read-only user directory. Sensitive authentication data is never displayed.</p>
                </div>
              </div>
              <label className="search-field">
                <span className="sr-only">Search users</span>
                <input
                  type="search"
                  placeholder="Search name, email, or business"
                  value={usersSearch}
                  onChange={(event) => { setUsersSearch(event.target.value); setUsersPage(1) }}
                />
              </label>
              {usersError && (
                <p className="module-error" role="alert">
                  Could not load users: {usersError}{' '}
                  <button className="outline-button" type="button" onClick={() => setUsersReload((count) => count + 1)}>Retry</button>
                </p>
              )}
              {usersLoading ? <p role="status">Loading users…</p> : users.length ? (
                <div className="table-responsive">
                  <table className="data-table">
                    <thead>
                      <tr><th>User</th><th>Role</th><th>Business</th><th>Account</th><th>Last login</th><th><span className="sr-only">Actions</span></th></tr>
                    </thead>
                    <tbody>
                      {users.map((record) => (
                        <tr key={record.id}>
                          <td><b>{[record.firstName, record.lastName].filter(Boolean).join(' ') || 'Unnamed user'}</b><br /><span>{record.email}</span></td>
                          <td>{Array.isArray(record.roles) ? record.roles.map((role: string) => role.replace(/_/g, ' ')).join(', ') : '—'}</td>
                          <td>{record.tenantName || 'No tenant'}</td>
                          <td>{record.suspended ? 'Suspended' : record.emailVerified ? 'Verified' : 'Unverified'}</td>
                          <td>{formattedDate(record.lastLoginAt)}</td>
                          <td className="admin-actions"><RowActionsButton label={record.email} onClick={() => setUserActing(record)} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : !usersError ? <p>No users found.</p> : null}
              <div className="table-pagination">
                <span>{usersTotal} user{usersTotal === 1 ? '' : 's'}</span>
                <button className="outline-button" type="button" disabled={usersPage <= 1 || usersLoading} onClick={() => setUsersPage((page) => page - 1)}>Previous</button>
                <span>Page {usersPage} of {usersTotalPages}</span>
                <button className="outline-button" type="button" disabled={usersPage >= usersTotalPages || usersLoading} onClick={() => setUsersPage((page) => page + 1)}>Next</button>
              </div>
            </section>
          ) : activeSection === 'analytics' ? (
            <section className="panel section-panel">
              <div className="dash-page-heading">
                <div>
                  <div className="eyebrow">PLATFORM OPERATIONS</div>
                  <h1>Platform analytics</h1>
                  <p>Live totals and 30-day account creation counts from tenant, user, and support-ticket records.</p>
                </div>
              </div>
              {analyticsError && (
                <p className="module-error" role="alert">
                  Could not load analytics: {analyticsError}{' '}
                  <button className="outline-button" type="button" onClick={() => setAnalyticsReload((count) => count + 1)}>Retry</button>
                </p>
              )}
              {analyticsLoading ? <p role="status">Loading platform analytics…</p> : analytics ? (
                <>
                  <div className="kpi-grid platform-admin-stats">
                    {[
                      ['Tenants', analytics.tenants?.total],
                      ['Active tenants', analytics.tenants?.active],
                      ['Users', analytics.users?.total],
                      ['Active users', analytics.users?.active],
                      ['New tenants · 30 days', analytics.tenants?.createdLast30Days],
                      ['New users · 30 days', analytics.users?.createdLast30Days],
                      ['Open tickets', analytics.supportTickets?.open],
                      ['All tickets', analytics.supportTickets?.total],
                    ].map(([label, value]) => (
                      <article className="kpi-card" key={String(label)}>
                        <div className="kpi-top"><span>{label}</span></div>
                        <b>{Number(value) || 0}</b>
                      </article>
                    ))}
                  </div>
                  <p>Generated {formattedDate(analytics.generatedAt)}</p>
                  <h2>Support tickets by status</h2>
                  {Object.keys(analytics.supportTickets?.byStatus ?? {}).length ? (
                    <ul>
                      {Object.entries(analytics.supportTickets.byStatus).map(([status, count]) => (
                        <li key={status}>{status.replace(/_/g, ' ')}: {String(count)}</li>
                      ))}
                    </ul>
                  ) : <p>No support tickets recorded.</p>}
                </>
              ) : !analyticsError ? <p>Analytics are unavailable.</p> : null}
            </section>
          ) : activeSection === 'tenants' ? (
            <TenantDirectoryPanel />
          ) : activeSection === 'payouts' ? (
            <WithdrawalsPanel />
          ) : activeSection === 'settings' ? (
            <PlatformSettingsPanel />
          ) : activeSection === 'audit' ? (
            <AuditLogPanel />
          ) : unsupportedSections.has(activeSection) ? (
            <section className="panel section-panel role-restricted">
              <h1>{activeLabel}</h1>
              <p>This section is not available yet. Check back soon.</p>
            </section>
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
      <MobileBottomNav
        primary={[
          { id: 'overview', label: 'Home' }, { id: 'tenants', label: 'Businesses' }, { id: 'payouts', label: 'Payouts' }, { id: 'support', label: 'Support' },
        ].map(({ id, label }) => {
          const item = navigation.find((n) => n.id === id)!
          return { label, icon: item.icon, href: id === 'overview' ? '/platform-admin' : `/platform-admin/${id}`, active: activeSection === id }
        })}
        groups={[{
          label: 'PLATFORM',
          items: navigation.map(({ id, label, icon }) => ({ label, icon, href: id === 'overview' ? '/platform-admin' : `/platform-admin/${id}`, active: activeSection === id })),
        }]}
        menuHeader={(
          <div className="mobile-menu-identity">
            <span className="workspace-avatar">K</span>
            <div><h2>Kontorol Platform</h2><small>Platform administration</small></div>
          </div>
        )}
        menuFooter={(
          <>
            <Link href="/auth/security" className="mobile-menu-row"><ShieldCheck size={18} /> <span>Security & sessions</span></Link>
            <button
              type="button"
              className="mobile-menu-row danger"
              disabled={signingOut}
              onClick={async () => { setSigningOut(true); try { await logout() } finally { router.replace('/auth/login') } }}
            ><LogOut size={18} /> <span>{signingOut ? 'Signing out…' : 'Sign out'}</span></button>
          </>
        )}
      />
      {userActing && (
        <ActionSheet
          title={[userActing.firstName, userActing.lastName].filter(Boolean).join(' ') || userActing.email}
          subtitle={`${userActing.email} · ${userActing.tenantName || 'No tenant'}`}
          onClose={() => setUserActing(null)}
          actions={[{ label: 'View details', description: 'Roles, business, account state and last login', icon: Eye, onSelect: () => setUserViewing(userActing) }]}
        />
      )}
      {userViewing && (
        <DetailsDialog
          title={[userViewing.firstName, userViewing.lastName].filter(Boolean).join(' ') || 'User'}
          subtitle={userViewing.email}
          onClose={() => setUserViewing(null)}
          items={[
            ['Email', userViewing.email],
            ['Phone', userViewing.phone],
            ['Roles', Array.isArray(userViewing.roles) ? userViewing.roles.map((r: string) => r.replace(/_/g, ' ')).join(', ') : null],
            ['Business', userViewing.tenantName || 'No tenant'],
            ['Account', userViewing.suspended ? 'Suspended' : userViewing.emailVerified ? 'Verified' : 'Unverified'],
            ['Two-factor', userViewing.mfaEnabled ? 'On' : 'Off'],
            ['Last login', formattedDate(userViewing.lastLoginAt)],
            ['Joined', formattedDate(userViewing.createdAt)],
          ]}
        />
      )}
    </main>
  )
}
