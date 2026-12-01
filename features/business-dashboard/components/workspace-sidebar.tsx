import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { ArrowRight, Boxes, ChevronDown, CircleHelp, Ellipsis } from 'lucide-react'
import {
  businessRoleLabels,
  demoWorkspaces,
  getWorkspaceBranches,
  getWorkspaceNavigation,
  type BusinessRole,
} from '../roles'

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
  const navigation = getWorkspaceNavigation(role)
  const contextQuery = `?role=${role}&branch=${encodeURIComponent(selectedBranch)}`
  const branches = getWorkspaceBranches(tenantSlug)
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
            {demoWorkspaces.map((workspace) => (
              <Link
                href={`/workspace/${workspace.slug}/dashboard/overview?role=${role}&branch=${encodeURIComponent(workspace.branches[0])}`}
                key={workspace.slug}
                aria-current={workspace.slug === tenantSlug ? 'page' : undefined}
                onClick={closeMenus}
              >
                <b>{workspace.name}</b>
                <small>{workspace.slug === tenantSlug ? 'Current business' : 'Switch business'}</small>
              </Link>
            ))}
          </div>
        </details>
        <details className="branch-menu" ref={branchMenuRef}>
          <summary className="branch-select"><span className="online-dot" /> {selectedBranch} <ChevronDown size={14} /></summary>
          <div className="branch-menu-items" aria-label="Switch branch">
            {branches.map((branch) => (
              <Link
                href={`${basePath}/${section}?role=${role}&branch=${encodeURIComponent(branch)}`}
                key={branch}
                aria-current={branch === selectedBranch ? 'page' : undefined}
                onClick={closeMenus}
              >
                {branch}
              </Link>
            ))}
          </div>
        </details>
        <div className="demo-workspace-note">Preview only · {businessRoleLabels[role]}</div>
        <nav className="dash-nav" aria-label="Workspace navigation">
          {navigation.map((group) => (
            <div className="nav-group" key={group.label}>
              <span className="nav-group-title">{group.label}</span>
              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <Link
                    href={`${basePath}/${item.section}${contextQuery}`}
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
          <div className="help-card">
            <div className="help-icon"><CircleHelp size={15} /></div>
            <b>Need a hand?</b>
            <p>We&apos;re here to help you get moving.</p>
            <a href="mailto:hello@kontorol.com">Visit help center <ArrowRight size={12} /></a>
          </div>
          <div className="sidebar-profile">
            <div className="user-avatar">AO</div>
            <div><b>Amara Okafor</b><small>{businessRoleLabels[role]}</small></div>
            <button aria-label="Open profile" onClick={() => onOpenDialog('Your profile')}><Ellipsis size={19} /></button>
          </div>
        </div>
      </aside>
      {isOpen && <button className="sidebar-scrim" onClick={onClose} aria-label="Close menu" />}
    </>
  )
}
