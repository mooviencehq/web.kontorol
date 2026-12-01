import {
  Activity,
  BriefcaseBusiness,
  Boxes,
  CircleDollarSign,
  FileBarChart,
  Globe,
  LayoutDashboard,
  Package,
  Receipt,
  Settings,
  ShoppingCart,
  Store,
  Users,
  type LucideIcon,
} from 'lucide-react'

export const businessRoles = [
  'business_owner',
  'branch_manager',
  'cashier',
  'inventory_officer',
  'accountant',
  'procurement_officer',
  'sales_representative',
  'auditor',
] as const

export type BusinessRole = (typeof businessRoles)[number]

export const demoWorkspaces = [
  {
    slug: 'freshmart',
    name: 'FreshMart Stores',
    branches: ['Ikeja Main', 'Lekki Outlet', 'Surulere Market'],
  },
  {
    slug: 'corner-shop',
    name: 'Corner Shop',
    branches: ['Main Street'],
  },
  {
    slug: 'northstar-pharmacy',
    name: 'Northstar Pharmacy',
    branches: ['Ikeja Pharmacy', 'Lekki Pharmacy'],
  },
] as const

export function getWorkspaceBranches(tenantSlug: string): string[] {
  const workspace = demoWorkspaces.find((item) => item.slug === tenantSlug)
  return workspace ? [...workspace.branches] : ['Main outlet']
}

export const businessRoleLabels: Record<BusinessRole, string> = {
  business_owner: 'Business owner',
  branch_manager: 'Branch manager',
  cashier: 'Cashier / POS operator',
  inventory_officer: 'Inventory officer',
  accountant: 'Accountant',
  procurement_officer: 'Procurement officer',
  sales_representative: 'Sales representative',
  auditor: 'Auditor',
}

export type WorkspaceNavigationItem = {
  label: string
  section: string
  icon: LucideIcon
  roles: readonly BusinessRole[]
  count?: string
}

export type WorkspaceNavigationGroup = {
  label: string
  items: readonly WorkspaceNavigationItem[]
}

const allBusinessRoles: readonly BusinessRole[] = businessRoles
const ownersAndManagers: readonly BusinessRole[] = ['business_owner', 'branch_manager']

export const workspaceNavigation: readonly WorkspaceNavigationGroup[] = [
  {
    label: 'WORKSPACE',
    items: [
      { label: 'Overview', section: 'overview', icon: LayoutDashboard, roles: allBusinessRoles },
      { label: 'Point of sale', section: 'pos', icon: ShoppingCart, roles: ['business_owner', 'branch_manager', 'cashier'] },
      { label: 'Orders', section: 'orders', icon: BriefcaseBusiness, roles: ['business_owner', 'branch_manager', 'cashier', 'sales_representative'], count: '8' },
    ],
  },
  {
    label: 'MANAGE',
    items: [
      { label: 'Products', section: 'products', icon: Package, roles: ['business_owner', 'branch_manager', 'inventory_officer', 'procurement_officer'] },
      { label: 'Inventory', section: 'inventory', icon: Boxes, roles: ['business_owner', 'branch_manager', 'inventory_officer'] },
      { label: 'Customers', section: 'customers', icon: Users, roles: ['business_owner', 'branch_manager', 'cashier', 'sales_representative'] },
      { label: 'Suppliers', section: 'suppliers', icon: Store, roles: ['business_owner', 'branch_manager', 'procurement_officer'] },
      { label: 'Purchasing', section: 'purchases', icon: Receipt, roles: ['business_owner', 'branch_manager', 'procurement_officer'] },
    ],
  },
  {
    label: 'FINANCE',
    items: [
      { label: 'Expenses & income', section: 'finance', icon: CircleDollarSign, roles: ['business_owner', 'accountant'] },
      { label: 'Cash register', section: 'cash-register', icon: Activity, roles: ['business_owner', 'branch_manager', 'cashier'] },
    ],
  },
  {
    label: 'CHANNELS',
    items: [
      { label: 'Online store', section: 'online-store', icon: Globe, roles: ownersAndManagers },
      { label: 'Marketplace', section: 'marketplace', icon: Store, roles: ownersAndManagers },
      { label: 'Missed sales', section: 'missed-sales', icon: Activity, roles: ['business_owner', 'branch_manager', 'cashier'] },
    ],
  },
  {
    label: 'INSIGHTS',
    items: [
      { label: 'Reports', section: 'reports', icon: FileBarChart, roles: ['business_owner', 'branch_manager', 'accountant', 'sales_representative', 'auditor'] },
      { label: 'Team & access', section: 'team', icon: Users, roles: ['business_owner', 'branch_manager', 'auditor'] },
    ],
  },
  {
    label: 'BUSINESS',
    items: [
      { label: 'Settings', section: 'settings', icon: Settings, roles: ['business_owner'] },
    ],
  },
]

export const sectionLabels = Object.fromEntries(
  workspaceNavigation.flatMap((group) => group.items.map((item) => [item.section, item.label])),
) as Record<string, string>

export const defaultSectionByRole: Record<BusinessRole, string> = {
  business_owner: 'overview',
  branch_manager: 'overview',
  cashier: 'pos',
  inventory_officer: 'inventory',
  accountant: 'finance',
  procurement_officer: 'purchases',
  sales_representative: 'orders',
  auditor: 'reports',
}

export function isBusinessRole(value: string): value is BusinessRole {
  return businessRoles.some((role) => role === value)
}

export function getWorkspaceNavigation(role: BusinessRole) {
  return workspaceNavigation
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.roles.includes(role)),
    }))
    .filter((group) => group.items.length > 0)
}

export function canAccessSection(role: BusinessRole, section: string) {
  return workspaceNavigation.some((group) =>
    group.items.some((item) => item.section === section && item.roles.includes(role)),
  )
}
