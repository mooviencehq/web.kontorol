import {
  cashRegisterService,
  customerService,
  financeService,
  marketplaceService,
  missedSalesService,
  onlineStoreService,
  orderService,
  posService,
  productService,
  purchasesService,
  reportsService,
  supplierService,
  teamService,
  platformAdminService,
  tenantService,
} from '@/services'

type Row = Record<string, string>

function asArray(result: any): any[] {
  if (Array.isArray(result)) return result
  if (result && Array.isArray(result.items)) return result.items
  if (result && Array.isArray(result.data)) return result.data
  return []
}

const TEAM_ROLE_BY_LABEL: Record<string, string> = {
  'Business owner': 'business_owner',
  'Branch manager': 'branch_manager',
  'Cashier / POS operator': 'cashier',
  'Inventory officer': 'inventory_officer',
  'Accountant': 'accountant',
  'Procurement officer': 'procurement_officer',
  'Sales representative': 'sales_representative',
  'Auditor': 'auditor',
}

function mapTeamRole(value: string): string {
  if (!value) return 'cashier'
  if (TEAM_ROLE_BY_LABEL[value]) return TEAM_ROLE_BY_LABEL[value]
  return value.trim().toLowerCase().replace(/[\s/-]+/g, '_')
}

function money(value: any): string {
  const n = Number(value)
  if (Number.isNaN(n)) return String(value ?? '')
  return `₦${n.toLocaleString('en-NG')}`
}

const adapters: Record<string, () => Promise<Row[]>> = {
  pos: async () => {
    const rows = asArray(await posService.list())
    return rows.map((r: any, i: number) => ({
      receipt: r.receipt || r.reference || r.id || `POS-${2080 + i}`,
      customer: r.customer || r.customerName || 'Walk-in customer',
      items: r.items || (Array.isArray(r.items) ? r.items.length + ' items' : '1 item'),
      total: money(r.total ?? r.amount ?? 0),
      payment: r.payment || r.paymentMethod || 'Cash',
      status: r.status || 'Completed',
    }))
  },
  orders: async () => {
    const rows = asArray(await orderService.list())
    return rows.map((r: any, i: number) => ({
      _backendId: r.id || r._id || '',
      order: r.order || r.reference || r.id || `KT-${2040 + i}`,
      customer: r.customer || r.customerName || 'Customer',
      channel: r.channel || 'In-store',
      items: r.items || (Array.isArray(r.items) ? r.items.map((x: any) => x.productName).join(', ') : 'Items'),
      total: money(r.total ?? r.amount ?? 0),
      status: r.status || 'Completed',
    }))
  },
  products: async () => {
    const rows = asArray(await productService.list())
    return rows.map((r: any) => ({
      _backendId: r.id || r._id || '',
      name: r.name || r.productName || 'Product',
      sku: r.sku || r.barcode || r.id || '',
      category: r.category || 'General',
      price: money(r.sellingPrice ?? r.price ?? 0),
      stock: `${r.quantity ?? r.stock ?? 0} units`,
      visibility: r.visibility || (r.active === false ? 'Hidden' : 'Visible'),
    }))
  },
  inventory: async () => {
    const rows = asArray(await productService.list())
    return rows.map((r: any) => ({
      product: r.name || r.productName || 'Product',
      sku: r.sku || r.barcode || r.id || '',
      outlet: 'Main outlet',
      onHand: `${r.quantity ?? r.stock ?? 0} units`,
      reorder: `${r.reorderLevel ?? 0} units`,
      condition: (r.quantity ?? 0) <= (r.reorderLevel ?? 0) ? 'Low stock' : 'Available',
    }))
  },
  customers: async () => {
    const rows = asArray(await customerService.list())
    return rows.map((r: any) => ({
      _backendId: r.id || r._id || '',
      name: r.name || [r.firstName, r.lastName].filter(Boolean).join(' ') || 'Customer',
      email: r.email || '',
      phone: r.phone || '',
      group: r.group || 'Retail',
      points: String(r.points ?? r.loyaltyPoints ?? 0),
      balance: money(r.balance ?? r.outstandingBalance ?? 0),
    }))
  },
  suppliers: async () => {
    const rows = asArray(await supplierService.list())
    return rows.map((r: any) => ({
      _backendId: r.id || r._id || '',
      name: r.name || 'Supplier',
      contact: r.contactPerson || r.contact || '',
      email: r.email || '',
      balance: money(r.balance ?? 0),
      lastSupply: r.lastSupply || r.updatedAt || '',
    }))
  },
  purchases: async () => {
    const rows = asArray(await purchasesService.list())
    return rows.map((r: any, i: number) => ({
      reference: r.reference || r.id || `PO-${1040 + i}`,
      supplier: r.supplier || r.supplierName || 'Supplier',
      outlet: r.outlet || r.branch || 'Main outlet',
      items: r.items || 'Items',
      total: money(r.total ?? r.amount ?? 0),
      status: r.status || 'Draft',
    }))
  },
  finance: async () => {
    const rows = asArray(await financeService.list())
    return rows.map((r: any, i: number) => ({
      type: r.type || 'Expense',
      reference: r.reference || r.id || `TX-${1000 + i}`,
      description: r.description || '',
      date: r.date || r.createdAt || '',
      account: r.account || r.accountName || 'General',
      amount: money(r.amount ?? 0),
    }))
  },
  'cash-register': async () => {
    const rows = asArray(await cashRegisterService.list())
    return rows.map((r: any, i: number) => ({
      register: r.register || r.name || `Till ${i + 1}`,
      outlet: r.outlet || r.branch || 'Main outlet',
      cashier: r.cashier || r.cashierName || 'Cashier',
      opening: money(r.opening ?? r.openingCash ?? 0),
      sales: money(r.sales ?? r.cashSales ?? 0),
      status: r.status || 'Open',
    }))
  },
  'online-store': async () => {
    const rows = asArray(await onlineStoreService.list())
    return rows.map((r: any) => ({
      _backendId: r.id || r._id || '',
      name: r.productName || r.name || 'Product',
      price: money(r.onlinePrice ?? r.price ?? 0),
      visibility: r.isVisible ? 'Yes' : 'No',
      purchasable: r.isPurchasable ? 'Yes' : 'No',
      status: r.status || 'active',
    }))
  },
  marketplace: async () => {
    const rows = asArray(await marketplaceService.list())
    return rows.map((r: any, i: number) => ({
      provider: r.provider || 'Chowdeck',
      outlet: r.outlet || r.branch || 'Main outlet',
      merchant: r.merchant || r.merchantReference || r.reference || '',
      markup: r.markup || '8%',
      sync: r.sync || r.syncStatus || 'Connected',
      lastSync: r.lastSync || r.updatedAt || '',
    }))
  },
  'missed-sales': async () => {
    const rows = asArray(await missedSalesService.list())
    return rows.map((r: any) => ({
      term: r.term || r.searchTerm || '',
      missType: r.missType || r.type || 'Not stocked',
      occurrences: String(r.occurrences ?? r.count ?? 0),
      lastSearched: r.lastSearched || r.createdAt || '',
      match: r.match || r.productMatch || 'Unmatched',
      outlet: r.outlet || r.branch || 'Main outlet',
    }))
  },
  reports: async () => {
    const rows = asArray(await reportsService.list())
    return rows.map((r: any, i: number) => ({
      name: r.name || r.title || `Report ${i + 1}`,
      period: r.period || 'This week',
      metric: r.metric || '',
      updated: r.updated || r.updatedAt || '',
      owner: r.owner || r.preparedBy || '',
    }))
  },
  team: async () => {
    const rows = asArray(await teamService.list())
    return rows.map((r: any) => ({
      _backendId: r.id || r._id || '',
      name: r.name || [r.firstName, r.lastName].filter(Boolean).join(' ') || 'Employee',
      email: r.email || '',
      role: r.role || 'Cashier / POS operator',
      outlet: r.outlet || r.branch || 'All outlets',
      status: r.status || 'Active',
      lastActive: r.lastActive || r.updatedAt || '—',
    }))
  },
  users: async () => {
    const rows = asArray(await platformAdminService.users())
    return rows.map((r: any, i: number) => ({
      _backendId: r.id || r._id || '',
      name: [r.firstName, r.lastName].filter(Boolean).join(' ') || r.name || `User ${i + 1}`,
      email: r.email || '',
      role: Array.isArray(r.roles) ? r.roles.join(', ') : (r.role || ''),
      business: r.tenant?.name || r.business || '',
      status: r.suspended ? 'Suspended' : (r.emailVerified ? 'Active' : 'Invite pending'),
      lastActive: r.lastLoginAt || r.updatedAt || '',
    }))
  },
  tenants: async () => {
    const rows = asArray(await platformAdminService.tenants())
    return rows.map((r: any, i: number) => ({
      business: r.business || r.name || r.tenantName || `Business ${i + 1}`,
      slug: r.slug || r.tenantSlug || '',
      owner: r.owner || r.ownerName || '',
      plan: r.plan || 'Starter',
      status: r.status || 'Active',
      branches: String(r.branches ?? r.branchCount ?? 0),
    }))
  },
  subscriptions: async () => {
    const rows = asArray(await platformAdminService.tenants())
    return rows.map((r: any, i: number) => ({
      business: r.business || r.name || r.tenantName || `Business ${i + 1}`,
      plan: r.plan || 'Starter',
      billing: 'Monthly',
      renewal: r.trialEndsAt || r.updatedAt || '',
      amount: '',
      status: r.status || (r.active === false ? 'Suspended' : 'Active'),
    }))
  },
  support: async () => {
    const rows = asArray(await platformAdminService.supportTickets())
    return rows.map((r: any, i: number) => ({
      ticket: r.ticket || r.reference || r.id || `SUP-${4800 + i}`,
      business: r.business || r.tenantName || '',
      requester: r.requester || r.requesterName || '',
      subject: r.subject || '',
      priority: r.priority || 'Normal',
      status: r.status || 'Open',
    }))
  },
  analytics: async () => {
    try {
      const data = await platformAdminService.analytics()
      const rows = Array.isArray(data?.reports) ? data.reports : []
      return rows.map((r: any, i: number) => ({
        _backendId: r.id || '',
        report: r.report || r.name || `Report ${i + 1}`,
        period: r.period || 'All time',
        metric: r.metric || '',
        change: r.change || '',
        generated: r.generated || r.generatedAt || '',
        owner: r.owner || 'Platform',
      }))
    } catch {
      return []
    }
  },
  settings: async () => {
    try {
      const result = await platformAdminService.configs()
      const rows = asArray(result)
      return rows.map((r: any) => ({
        _backendId: r.id || r._id || '',
        setting: r.key || r.setting || '',
        category: r.category || 'Platform',
        value: r.isSecret ? '••••••' : (r.value ?? ''),
        environment: r.isActive === false ? 'Disabled' : 'All environments',
        status: r.isActive === false ? 'Disabled' : 'Enabled',
      }))
    } catch {
      return []
    }
  },

}

export async function fetchModuleRows(section: string): Promise<Row[] | null> {
  const adapter = adapters[section]
  if (!adapter) return null
  try {
    return await adapter()
  } catch {
    return null
  }
}

export type ModuleCrud = {
  create: (values: Record<string, string>) => Promise<any>
  update: (id: string, values: Record<string, string>) => Promise<any>
  remove: (id: string) => Promise<void>
}

export function getModuleCrud(section: string): ModuleCrud | null {
  switch (section) {
    case 'products':
      return {
        create: async (v) => productService.create({
          name: v.name, sku: v.sku, category: v.category,
          sellingPrice: Number(v.price?.replace(/[^\d.]/g, '') || 0),
          quantity: Number(v.stock?.replace(/[^\d.]/g, '') || 0),
        }),
        update: async (id, v) => productService.update(id, {
          name: v.name, sku: v.sku, category: v.category,
          sellingPrice: Number(v.price?.replace(/[^\d.]/g, '') || 0),
          quantity: Number(v.stock?.replace(/[^\d.]/g, '') || 0),
        }),
        remove: async (id) => { await productService.remove(id) },
      }
    case 'customers':
      return {
        create: async (v) => customerService.create({
          name: v.name, email: v.email, phone: v.phone,
        }),
        update: async (id, v) => customerService.update(id, {
          name: v.name, email: v.email, phone: v.phone,
        }),
        remove: async (id) => { await customerService.remove(id) },
      }
    case 'suppliers':
      return {
        create: async (v) => supplierService.create({
          name: v.name, contactPerson: v.contact, email: v.email,
        }),
        update: async (id, v) => supplierService.update(id, {
          name: v.name, contactPerson: v.contact, email: v.email,
        }),
        remove: async (id) => { await supplierService.remove(id) },
      }
    case 'orders':
      return {
        create: async (v) => orderService.create({
          customerName: v.customer, total: Number(v.total?.replace(/[^\d.]/g, '') || 0),
        }),
        update: async (id, v) => orderService.update(id, {
          customerName: v.customer, total: Number(v.total?.replace(/[^\d.]/g, '') || 0),
        }),
        remove: async (id) => { await orderService.remove(id) },
      }
    case 'team':
      return {
        create: async (v) => teamService.create({
          name: v.name, email: v.email, role: mapTeamRole(v.role),
        }),
        update: async (id, v) => teamService.update(id, {
          name: v.name, email: v.email, role: mapTeamRole(v.role),
        }),
        remove: async (id) => { await teamService.remove(id) },
      }
    case 'settings':
      return {
        create: async (v) => platformAdminService.createConfig({
          key: v.setting, category: v.category, value: v.value,
          isActive: v.status !== 'Disabled',
        }),
        update: async (id, v) => platformAdminService.updateConfig(id, {
          key: v.setting, category: v.category, value: v.value,
          isActive: v.status !== 'Disabled',
        }),
        remove: async (id) => { await platformAdminService.deleteConfig(id) },
      }
    case 'settings':
      return {
        create: async (v) => platformAdminService.createConfig({
          key: v.setting, category: v.category, value: v.value,
          isActive: v.status !== 'Disabled',
        }),
        update: async (id, v) => platformAdminService.updateConfig(id, {
          key: v.setting, category: v.category, value: v.value,
          isActive: v.status !== 'Disabled',
        }),
        remove: async (id) => { await platformAdminService.deleteConfig(id) },
      }
    case 'support':
      return {
        create: async (v) => platformAdminService.createSupportTicket({
          subject: v.subject, description: v.subject, priority: v.priority, status: v.status,
        }),
        update: async (id, v) => platformAdminService.updateSupportTicket(id, {
          subject: v.subject, priority: v.priority, status: v.status,
        }),
        remove: async (id) => { await platformAdminService.remove(id) },
      }
    default:
      return null
  }
}

export const supportedModuleSections = Object.keys(adapters)