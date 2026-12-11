import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Boxes, ChevronDown, Ellipsis, LogOut, ShieldCheck, User } from 'lucide-react'
import {
  businessRoleLabels,
  getWorkspaceNavigation,
  type BusinessRole,
} from '../roles'
import { useAuthStore } from '@/store/auth.store'
import { tenantService } from '@/services/tenant.service'
import { handleError } from '@/lib/error-handler'
import type { Branch } from '@/types'

type WorkspaceSidebarProps = {
  basePath: string
  isOpen: boolean
  onClose: () => void
  onOpenDialog: (dialog: string) => void
  role: BusinessRole
  selectedBranch: string
  section: string
  tenantSlug: string
  tenantName: string
}

export function WorkspaceSidebar({
  basePath,
  isOpen,
  onClose,
  onOpenDialog,
  role,
  selectedBranch,
  section,
  tenantSlug,
  tenantName,
}: WorkspaceSidebarProps) {
  const router = useRouter()
  const navigation = getWorkspaceNavigation(role)
  const authUser = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const displayName = authUser ? [authUser.firstName, authUser.lastName].filter(Boolean).join(' ') || authUser.email || 'Account' : 'Account'
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const contextQuery = selectedBranch ? `?branch=${encodeURIComponent(selectedBranch)}` : ''
  const [branches, setBranches] = useState<Branch[]>([])
  const activeBranchName = branches.find((branch) => branch.id === selectedBranch || branch.name === selectedBranch)?.name
  const profileMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const tenantId = authUser?.tenantId
    if (!tenantId) return
    let cancelled = false
    tenantService
      .branches(tenantId)
      .then((items) => {
        if (cancelled) return
        setBranches(items.filter((branch) => branch.active !== false))
      })
      .catch((error) => handleError(error, 'Could not load your outlets'))
    return () => { cancelled = true }
  }, [authUser?.tenantId])

  useEffect(() => {
    if (selectedBranch || branches.length === 0) return
    const primary = branches.find((branch) => branch.isPrimary) || branches[0]
    router.replace(`${basePath}/${section}?branch=${encodeURIComponent(primary.id)}`)
  }, [basePath, branches, router, section, selectedBranch])
  const workspaceMenuRef = useRef<HTMLDetailsElement>(null)
  const branchMenuRef = useRef<HTMLDetailsElement>(null)
  const closeMenus = () => {
    if (workspaceMenuRef.current) workspaceMenuRef.current.open = false
    if (branchMenuRef.current) branchMenuRef.current.open = false
    onClose()
  }

  useEffect(() => {
    const closeMenusOnOutsideClick = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (workspaceMenuRef.current && !workspaceMenuRef.current.contains(target)) {
        workspaceMenuRef.current.open = false
      }
      if (branchMenuRef.current && !branchMenuRef.current.contains(target)) {
        branchMenuRef.current.open = false
      }
      if (profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setProfileMenuOpen(false)
      }
    }

    document.addEventListener('click', closeMenusOnOutsideClick)
    return () => document.removeEventListener('click', closeMenusOnOutsideClick)
  }, [])

  return (
    <>
      <aside className={`dash-sidebar ${isOpen ? 'sidebar-open' : ''}`}>
        <Link href="/" className="brand dash-brand">
          <span className="brand-mark"><Boxes size={19} /></span>
          kontorol
        </Link>
        <details className="workspace-menu" ref={workspaceMenuRef}>
          <summary className="workspace-switch">
            <span className="workspace-avatar">{tenantName.charAt(0).toUpperCase()}</span>
            <span><b>{tenantName}</b><small>Business workspace</small></span>
            <ChevronDown size={15} />
          </summary>
          <div className="workspace-menu-items" aria-label="Switch business">
            <Link
              href={`/workspace/${tenantSlug}/dashboard/overview${contextQuery}`}
              aria-current="page"
              onClick={closeMenus}
            >
              <b>{tenantName}</b>
              <small>Current business</small>
            </Link>
          </div>
        </details>
        <details className="branch-menu" ref={branchMenuRef}>
          <summary className="branch-select"><span className="online-dot" /> {activeBranchName || 'All outlets'} <ChevronDown size={14} /></summary>
          <div className="branch-menu-items" aria-label="Switch branch">
            {branches.map((branch) => (
              <Link
                href={`${basePath}/${section}?branch=${encodeURIComponent(branch.id)}`}
                key={branch.id}
                aria-current={branch.id === selectedBranch ? 'page' : undefined}
                onClick={closeMenus}
              >
                {branch.name}
              </Link>
            ))}
          </div>
        </details>
        <div className="demo-workspace-note">{businessRoleLabels[role]}</div>
        <nav className="dash-nav" aria-label="Workspace navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.label}>
              <span className="nav-group-title">{group.label}</span>
              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <Link
                    href={item.href ?? `${basePath}/${item.section}${contextQuery}`}
                    key={item.section}
                    className={`dash-nav-item ${section === item.section ? 'active' : ''}`}
                    onClick={closeMenus}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                    {item.count && <small>{item.count}</small>}
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {/* <div className="help-card">
            <div className="help-icon"><CircleHelp size={15} /></div>
            <b>Need a hand?</b>
            <p>We&apos;re here to help you get moving.</p>
            <a href="mailto:hello@kontorol.com">Visit help center <ArrowRight size={12} /></a>
          </div> */}
          <Link href="/auth/security" className="sidebar-security-link">
            <ShieldCheck size={14} /> Security &amp; sessions
          </Link>
          <div className="sidebar-profile" ref={profileMenuRef}>
            <div className="user-avatar">{displayName.split(/\s+/).slice(0,2).map((p) => p[0]?.toUpperCase() ?? '').join('') || 'U'}</div>
            <div><b>{displayName}</b><small>{businessRoleLabels[role]}</small></div>
            <button type="button" aria-label="Open profile menu" aria-expanded={profileMenuOpen} onClick={() => setProfileMenuOpen((open) => !open)}><Ellipsis size={19} /></button>
            {profileMenuOpen && (
              <div className="row-menu sidebar-profile-menu">
                <button type="button" onClick={() => { setProfileMenuOpen(false); onOpenDialog('Your profile') }}><User size={13} /> Profile</button>
                <div style={{ fontSize: 11, color: '#6b7280', padding: '6px 8px', wordBreak: 'break-all' }}>
                  Store URL: /store/{tenantSlug}
                </div>
                <button type="button" onClick={() => { window.open(`/store/${tenantSlug}`, '_blank'); setProfileMenuOpen(false) }}>Open storefront</button>
                <button type="button" className="danger-option" onClick={async () => { setProfileMenuOpen(false); await logout(); router.replace('/auth/login') }}><LogOut size={13} /> Logout</button>
              </div>
            )}
          </div>
        </div>
      </aside>
      {isOpen && <button className="sidebar-scrim" onClick={onClose} aria-label="Close menu" />}
    </>
  )
}
