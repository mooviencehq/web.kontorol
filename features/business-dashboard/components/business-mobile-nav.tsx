'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { LogOut, MapPin, ShieldCheck, UserRound } from 'lucide-react'
import { MobileBottomNav, type MobileNavGroup } from '@/components/ui/mobile-bottom-nav'
import { useAuthStore } from '@/store/auth.store'
import { businessRoleLabels, getWorkspaceNavigation, type BusinessRole } from '../roles'

/** Most-used pages first; the first four a role can open become bottom tabs. */
const TAB_PRIORITY = ['overview', 'pos', 'orders', 'products', 'inventory', 'customers', 'finance', 'reports', 'ai', 'cash-register', 'purchases', 'suppliers', 'team']
const SHORT_LABELS: Record<string, string> = {
  overview: 'Home',
  pos: 'POS',
  'cash-register': 'Register',
  finance: 'Finance',
  'online-store': 'Store',
  'missed-sales': 'Missed',
  ai: 'AI',
  team: 'Team',
  settings: 'Settings',
}

export function BusinessMobileNav({
  basePath,
  role,
  section,
  selectedBranch,
  branchName,
  tenantName,
  onOpenSidebar,
  onOpenDialog,
}: {
  basePath: string
  role: BusinessRole
  section: string
  selectedBranch: string
  branchName: string
  tenantName: string
  onOpenSidebar: () => void
  onOpenDialog: (dialog: string) => void
}) {
  const router = useRouter()
  const logout = useAuthStore((s) => s.logout)
  const query = selectedBranch ? `?branch=${encodeURIComponent(selectedBranch)}` : ''
  const navigation = getWorkspaceNavigation(role)
  const all = navigation.flatMap((group) => group.items)
  const toItem = (item: (typeof all)[number], short = false) => ({
    label: short ? SHORT_LABELS[item.section] ?? item.label : item.label,
    href: item.href ?? `${basePath}/${item.section}${query}`,
    icon: item.icon,
    active: section === item.section,
  })
  const primary = TAB_PRIORITY
    .map((key) => all.find((item) => item.section === key))
    .filter((item): item is (typeof all)[number] => Boolean(item))
    .slice(0, 4)
    .map((item) => toItem(item, true))
  const groups: MobileNavGroup[] = navigation.map((group) => ({
    label: group.label,
    items: group.items.map((item) => toItem(item)),
  }))

  return (
    <MobileBottomNav
      primary={primary}
      groups={groups}
      menuHeader={(
        <div className="mobile-menu-identity">
          <span className="workspace-avatar">{tenantName.charAt(0).toUpperCase()}</span>
          <div><h2>{tenantName}</h2><small>{businessRoleLabels[role]}</small></div>
        </div>
      )}
      menuFooter={(
        <>
          <button type="button" className="mobile-menu-row" onClick={onOpenSidebar}><MapPin size={18} /> <span>Outlet<small>{branchName || 'All outlets'}</small></span></button>
          <button type="button" className="mobile-menu-row" onClick={() => onOpenDialog('Your profile')}><UserRound size={18} /> <span>Profile & account</span></button>
          <Link href="/auth/security" className="mobile-menu-row"><ShieldCheck size={18} /> <span>Security & sessions</span></Link>
          <button
            type="button"
            className="mobile-menu-row danger"
            onClick={async () => { await logout(); router.replace('/auth/login') }}
          ><LogOut size={18} /> <span>Sign out</span></button>
        </>
      )}
    />
  )
}
