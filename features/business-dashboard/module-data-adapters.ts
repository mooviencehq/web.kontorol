import { businessRoleLabels, type BusinessRole } from './roles'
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
  settingsService,
  supplierService,
  teamService,
  platformAdminService,
} from '@/services'
import * as QRCode from 'qrcode'

export type ModuleRowData = Record<string, string> & { _backendId: string }

export type ModuleQueryContext = {
  tenantId?: string
  branchId?: string
}

function asArray(result: any): any[] {
  if (Array.isArray(result)) return result
  if (result && Array.isArray(result.items)) return result.items
  if (result && Array.isArray(result.products)) return result.products
  if (result && Array.isArray(result.categories)) return result.categories
  if (result && Array.isArray(result.data)) return result.data
  throw new Error('The API returned an unexpected list response.')
}

function idOf(record: any): string | undefined {
  const id = record?.id ?? record?._id
  return id === undefined || id === null ? undefined : String(id)
}

function text(value: any): string {
  if (value === undefined || value === null) return ''
  if (Array.isArray(value)) {
    return value.map((item) => typeof item === 'object'
      ? [item.productName, item.name, item.quantity && `${item.quantity} ×`].filter(Boolean).join(' ')
      : String(item)).join(', ')
  }
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function money(value: any): string {
  if (value === undefined || value === null || value === '') return ''
  const amount = Number(value)
  return Number.isFinite(amount) ? `₦${amount.toLocaleString('en-NG')}` : String(value)
}

function stringId(record: any): string | undefined {
  return idOf(record)
}

const IMAGE_KEYS = ['images', 'image', 'imageUrl', 'photoUrl', 'avatarUrl', 'logoUrl', 'coverImageUrl', 'receiptUrl', 'attachmentUrl', 'attachments', 'proofUrl', 'documentUrl']

/** Every image URL on a record (and its nested product), for the View dialog. */
function collectImages(record: any, depth = 0): string[] {
  if (!record || typeof record !== 'object' || depth > 1) return []
  const out: string[] = []
  const push = (value: any) => {
    if (!value) return
    if (Array.isArray(value)) return value.forEach(push)
    const url = typeof value === 'string' ? value : value.url || value.secureUrl || value.src
    if (typeof url === 'string' && /^(https?:|data:image|\/)/.test(url.trim())) out.push(url.trim())
  }
  for (const key of IMAGE_KEYS) push(record[key])
  for (const nested of ['product', 'customer', 'supplier']) out.push(...collectImages(record[nested], depth + 1))
  return [...new Set(out)]
}

function rowsWithIds(records: any[], map: (record: any) => Record<string, string>): ModuleRowData[] {
  return records.map((record) => ({
    ...map(record),
    _images: collectImages(record).join('\n'),
    _backendId: stringId(record) ?? '',
  }))
}

const listParams = { limit: 100 }

const adapters: Record<string, (context?: ModuleQueryContext) => Promise<ModuleRowData[]>> = {
  pos: async (context) => rowsWithIds(asArray(await posService.list({
    ...listParams,
    ...(context?.branchId ? { branchId: context.branchId } : {}),
  })), (r) => ({
    receipt: text(r.receiptNumber ?? r.receipt ?? r.reference),
    createdAt: text(r.createdAt ?? r.date),
    branch: text(r.branchName ?? r.branch?.name ?? r.outletName ?? r.outlet?.name),
    cashier: text(r.cashierName ?? r.cashier?.name ?? r.cashier?.email),
    customer: text(r.customerName ?? r.customer?.name),
    items: text(r.items ?? r.products),
    discount: money(r.discount),
    tax: money(r.tax ?? r.taxAmount),
    total: money(r.total ?? r.amount),
    payment: text(r.paymentMethod ?? r.payment),
    paymentStatus: text(r.paymentStatus),
    status: text(r.status),
  })),
  orders: async () => rowsWithIds(asArray(await orderService.list(listParams)), (r) => ({
    order: text(r.orderNumber ?? r.order ?? r.reference),
    customer: text(r.customerName ?? r.customer?.name),
    channel: text(r.channel),
    items: text(r.items),
    total: money(r.total ?? r.amount),
    status: text(r.status),
  })),
  products: async (context) => {
    let categories: any[] = []
    try { categories = asArray(await productService.categories()) } catch { categories = [] }
    const categoryNameById = new Map(categories.map((c: any) => [String(c.id), text(c.name)]))
    return rowsWithIds(asArray(await productService.list({
      ...listParams,
      ...(context?.tenantId ? { tenantId: context.tenantId } : {}),
      ...(context?.branchId ? { branchId: context.branchId } : {}),
    })), (r) => ({
      name: text(r.name ?? r.productName),
      sku: text(r.sku ?? r.barcode),
      category: categoryNameById.get(String(r.categoryId)) ?? text(r.categoryName ?? r.categoryId) ?? 'Uncategorised',
      categoryId: text(r.categoryId),
      price: money(r.sellingPrice ?? r.price),
      stock: text(r.stockQty ?? r.quantity ?? r.stock),
      activity: r.isActive === false ? 'Inactive' : 'Active',
      visibility: r.isPrescriptionRequired
        ? 'Prescription required'
        : r.isFeatured
          ? 'Featured'
          : r.isOnlineVisible === false
            ? 'Hidden'
            : r.isOnlineVisible === true
              ? 'Visible'
              : text(r.visibility),
    }))
  },
  inventory: async (context) => {
    let categories: any[] = []
    try { categories = asArray(await productService.categories()) } catch { categories = [] }
    const categoryNameById = new Map(categories.map((c: any) => [String(c.id), text(c.name)]))
    return rowsWithIds(asArray(await productService.list({
      ...listParams,
      ...(context?.tenantId ? { tenantId: context.tenantId } : {}),
      ...(context?.branchId ? { branchId: context.branchId } : {}),
    })), (r) => {
      const stock = r.stockQty ?? r.quantity ?? r.stock
      const reorder = r.reorderPoint ?? r.reorderLevel
      const value = Number(stock ?? 0) * Number(r.costPrice ?? 0)
      return {
        product: text(r.name ?? r.productName),
        sku: text(r.sku ?? r.barcode),
        category: categoryNameById.get(String(r.categoryId)) ?? text(r.categoryName ?? r.categoryId) ?? 'Uncategorised',
        outlet: text(r.branchName ?? (context?.branchId ? 'Selected outlet' : 'All outlets')),
        onHand: text(stock),
        reorder: text(reorder),
        value: money(value),
        condition: Number(stock ?? 0) <= 0
          ? 'Out of stock'
          : r.lowStock === true || (stock != null && reorder != null && Number(stock) <= Number(reorder))
            ? 'Low stock'
            : 'In stock',
      }
    })
  },
  customers: async (context) => rowsWithIds(asArray(await customerService.list({
    ...listParams,
    ...(context?.branchId ? { branchId: context.branchId } : {}),
  })), (r) => ({
    name: text(r.name ?? [r.firstName, r.lastName].filter(Boolean).join(' ')),
    email: text(r.email),
    phone: text(r.phone),
    group: text(r.group),
    points: text(r.loyaltyPoints ?? r.points),
    balance: money(r.balance ?? r.outstandingBalance),
  })),
  suppliers: async () => rowsWithIds(asArray(await supplierService.list(listParams)), (r) => ({
    name: text(r.name),
    contact: text(r.contactPerson ?? r.contact),
    email: text(r.email),
    lastSupply: text(r.lastSupply ?? r.updatedAt),
  })),
  purchases: async () => rowsWithIds(asArray(await purchasesService.list(listParams)), (r) => ({
    reference: text(r.poNumber ?? r.reference),
    supplier: text(r.supplierName ?? r.supplier?.name),
    outlet: text(r.branchName ?? r.branchId),
    items: text(r.items),
    total: money(r.total ?? r.amount),
    status: text(r.status),
  })),
  finance: async () => rowsWithIds(asArray(await financeService.list(listParams)), (r) => ({
    type: text(r.type),
    reference: text(r.category ?? r.source),
    description: text(r.description),
    date: text(r.date ?? r.createdAt),
    account: text(r.paymentMethod),
    amount: money(r.amount),
  })),
  'cash-register': async () => rowsWithIds(asArray(await cashRegisterService.list(listParams)), (r) => ({
    register: text(r.name ?? r.registerName),
    outlet: text(r.branchName ?? r.branchId),
    cashier: text(r.openedByName ?? r.cashierName),
    opening: money(r.openingBalance ?? r.opening),
    sales: money(r.cashSales ?? r.sales),
    status: text(r.status),
  })),
  'online-store': async () => rowsWithIds(asArray(await onlineStoreService.list(listParams)), (r) => ({
    name: text(r.productName ?? r.name),
    price: money(r.onlinePrice ?? r.sellingPrice ?? r.price),
    visibility: r.isVisible === undefined && r.isOnlineVisible === undefined
      ? ''
      : (r.isVisible ?? r.isOnlineVisible) ? 'Yes' : 'No',
    purchasable: r.isPurchasable === undefined && r.isOnlinePurchasable === undefined
      ? ''
      : (r.isPurchasable ?? r.isOnlinePurchasable) ? 'Yes' : 'No',
    status: text(r.status),
  })),
  marketplace: async () => rowsWithIds(asArray(await marketplaceService.list(listParams)), (r) => ({
    provider: text(r.platform ?? r.provider),
    outlet: text(r.settings?.storeName ?? r.branchName ?? r.branchId),
    merchant: text(r.settings?.merchantId ?? r.merchantReference ?? r.reference),
    markup: text(r.settings?.defaultMarkup ?? r.markupPercent ?? r.markup),
    sync: text(r.status ?? r.syncStatus),
    lastSync: text(r.lastSyncAt ?? r.lastSync),
  })),
  'missed-sales': async () => rowsWithIds(asArray(await missedSalesService.list(listParams)), (r) => ({
    term: text(r.productName ?? r.term ?? r.searchTerm),
    missType: text(r.reason ?? r.missType ?? r.type),
    occurrences: text(r.quantity ?? r.occurrences ?? r.count),
    lastSearched: text(r.lastSearched ?? r.createdAt),
    match: text(r.matchedOrderId ?? r.matchedProductName),
    outlet: text(r.branchName ?? r.branchId),
  })),
  reports: async () => rowsWithIds(asArray(await reportsService.list(listParams)), (r) => ({
    name: text(r.name ?? r.type),
    period: text(r.params?.period),
    metric: text(r.params?.metric ?? r.result?.metric),
    updated: text(r.updatedAt ?? r.createdAt),
    owner: text(r.owner ?? r.preparedBy),
  })),
  team: async () => rowsWithIds(asArray(await teamService.list(listParams)), (r) => ({
    name: text([r.firstName, r.lastName].filter(Boolean).join(' ') || r.userName || r.name),
    email: text(r.email),
    // The API returns a `roles` array rather than a single `role`.
    role: text(Array.isArray(r.roles) && r.roles.length
      ? r.roles.map((role: string) => businessRoleLabels[role as BusinessRole] ?? role).join(', ')
      : r.role),
    outlet: text(r.branchNames ?? r.branchName ?? r.outletNames ?? r.outlets ?? r.branchIds) || 'All outlets',
    // There is no `status` column; access state comes from these flags.
    status: r.suspended ? 'Suspended' : r.emailVerified === false ? 'Invite pending' : 'Active',
    lastActive: text(r.lastLoginAt ?? r.lastActive ?? r.updatedAt),
  })),
  settings: async () => {
    const settings = await settingsService.get()
    if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
      throw new Error('The settings API returned an unexpected response.')
    }
    const editableKeys = ['currency', 'taxRate', 'receiptTemplate', 'logoUrl', 'timezone', 'language', 'receiptFooter']
    return editableKeys.map((key) => ({
      _backendId: '',
      setting: key,
      value: text((settings as Record<string, unknown>)[key]),
      category: '',
      updated: '',
      owner: '',
    }))
  },
  users: async () => rowsWithIds(asArray(await platformAdminService.users()), (r) => ({
    name: text([r.firstName, r.lastName].filter(Boolean).join(' ') || r.name),
    email: text(r.email),
    role: text(Array.isArray(r.roles) ? r.roles.join(', ') : r.role),
    business: text(r.tenant?.name ?? r.business),
    status: r.suspended ? 'Suspended' : r.emailVerified ? 'Active' : 'Invite pending',
    lastActive: text(r.lastLoginAt ?? r.updatedAt),
  })),
  tenants: async () => rowsWithIds(asArray(await platformAdminService.tenants()), (r) => ({
    business: text(r.business ?? r.name ?? r.tenantName),
    slug: text(r.slug ?? r.tenantSlug),
    owner: text(r.owner ?? r.ownerName),
    plan: text(r.plan),
    status: text(r.status),
    branches: text(r.branches ?? r.branchCount),
  })),
  subscriptions: async () => rowsWithIds(asArray(await platformAdminService.tenants()), (r) => ({
    business: text(r.business ?? r.name ?? r.tenantName),
    plan: text(r.plan),
    billing: text(r.billingPeriod),
    renewal: text(r.trialEndsAt ?? r.renewalAt),
    amount: money(r.amount),
    status: text(r.status),
  })),
  support: async () => rowsWithIds(asArray(await platformAdminService.supportTickets()), (r) => ({
    ticket: text(r.ticket ?? r.reference ?? r.id),
    business: text(r.business ?? r.tenantName),
    requester: text(r.requester ?? r.requesterName),
    subject: text(r.subject),
    priority: text(r.priority),
    status: text(r.status),
  })),
  'system-products': async () => rowsWithIds(asArray(await platformAdminService.categories()), (r) => ({
    business: text(r.tenantName ?? r.business),
    name: text(r.name),
    slug: text(r.slug),
    products: text(r.productCount),
    updated: text(r.updatedAt),
    tenantId: text(r.tenantId),
  })),
  analytics: async () => {
    const data = await platformAdminService.analytics()
    if (!Array.isArray(data?.reports)) throw new Error('The analytics API returned an unexpected response.')
    return rowsWithIds(data.reports, (r) => ({
      report: text(r.report ?? r.name),
      period: text(r.period),
      metric: text(r.metric),
      change: text(r.change),
      generated: text(r.generated ?? r.generatedAt),
      owner: text(r.owner),
    }))
  },
}

export async function fetchModuleRows(
  section: string,
  context?: ModuleQueryContext,
): Promise<ModuleRowData[]> {
  const adapter = adapters[section]
  if (!adapter) throw new Error(`No live data adapter is configured for "${section}".`)
  return adapter(context)
}

export type ModuleCrud = {
  create?: (values: Record<string, string>) => Promise<any>
  update?: (id: string, values: Record<string, string>) => Promise<any>
  remove?: (id: string) => Promise<void>
}

function numericValue(value?: string): number | undefined {
  if (!value) return undefined
  const parsed = Number(value.replace(/[^\d.-]/g, ''))
  return Number.isFinite(parsed) ? parsed : undefined
}

function parseManualOrderItems(value?: string) {
  const entries = (value ?? '').split(/\n|,/).map((entry) => entry.trim()).filter(Boolean)
  if (!entries.length) throw new Error('Add at least one order item using SKU:quantity, one per line.')

  return entries.map((entry) => {
    const match = entry.match(/^(.+?)\s*:\s*(\d+)$/)
    if (!match || Number(match[2]) < 1) {
      throw new Error(`Invalid order item "${entry}". Use SKU:quantity, for example E2ETW-001:2.`)
    }
    return { sku: match[1].trim(), quantity: Number(match[2]) }
  })
}

function mapTeamRole(value: string): string {
  const roleByLabel: Record<string, string> = {
    'Business owner': 'business_owner',
    'Branch manager': 'branch_manager',
    'Cashier / POS operator': 'cashier',
    'Inventory officer': 'inventory_officer',
    'Accountant': 'accountant',
    'Procurement officer': 'procurement_officer',
    'Sales representative': 'sales_representative',
    'Auditor': 'auditor',
  }
  return roleByLabel[value] ?? value.trim().toLowerCase().replace(/[\s/-]+/g, '_')
}

export function getModuleCrud(section: string, context?: ModuleQueryContext): ModuleCrud | null {
  switch (section) {
    case 'products':
      const imageList = (v: Record<string, string>) => (v.images ?? '').split(/[\n,]/).map((s) => s.trim()).filter(Boolean)
      const parseVariants = (value: string) => {
        if (!value?.trim()) return undefined
        return value.split(/\n|;/).map((line) => line.trim()).filter(Boolean).map((line) => {
          const [name, sku, costPrice, sellingPrice, stockQty] = line.split('|').map((part) => part.trim())
          if (!name) throw new Error('Each variant line must start with a variant name.')
          return {
            name,
            sku: sku || undefined,
            costPrice: Number(costPrice || 0),
            sellingPrice: Number(sellingPrice || 0),
            stockQty: Number(stockQty || 0),
            attributes: {},
          }
        })
      }
      const parseBundles = async (value: string) => {
        if (!value?.trim()) return undefined
        const result = await productService.list({ limit: 100 })
        const products = Array.isArray(result) ? result : Array.isArray((result as any)?.items) ? (result as any).items : []
        return value.split(/\n|;/).map((line) => line.trim()).filter(Boolean).map((line) => {
          const [reference, quantity, discount] = line.split(':').map((part) => part.trim())
          const product = products.find((candidate: any) =>
            candidate.name === reference || candidate.sku === reference,
          )
          if (!product?.id) throw new Error(`Bundle product "${reference}" was not found.`)
          return {
            bundleProductId: product.id,
            quantity: Number(quantity || 1),
            discount: Number(discount || 0),
          }
        })
      }
      return {
        create: async (v) => productService.create({
          tenantId: context?.tenantId,
          branchId: context?.branchId,
          name: v.name,
          sku: v.sku,
          barcode: v.barcode,
          description: v.description,
          categoryId: v.categoryId,
          brandId: v.brandId,
          unitId: v.unitId,
          costPrice: numericValue(v.costPrice),
          sellingPrice: numericValue(v.price),
          quantity: numericValue(v.stockQty),
          stockQty: numericValue(v.stockQty),
          reorderPoint: numericValue(v.reorderPoint),
          maxStockQty: numericValue(v.maxStockQty),
          batchNumber: v.batchNumber,
          expiryDate: v.expiryDate,
          serialNumber: v.serialNumber,
          isActive: v.activity !== 'Inactive',
          images: imageList(v),
          attributes: v.color ? { color: v.color } : {},
          isOnlineVisible: v.isOnlineVisible !== 'No',
          isFeatured: v.isFeatured === 'Yes',
          isPrescriptionRequired: v.isPrescriptionRequired === 'Yes',
          isOnlinePurchasable: v.isOnlinePurchasable !== 'No',
          variants: parseVariants(v.variants),
          bundles: await parseBundles(v.bundles),
        }),
        update: async (id, v) => productService.update(id, {
          tenantId: context?.tenantId,
          branchId: context?.branchId,
          name: v.name,
          sku: v.sku,
          barcode: v.barcode,
          description: v.description,
          categoryId: v.categoryId,
          brandId: v.brandId,
          unitId: v.unitId,
          costPrice: numericValue(v.costPrice),
          sellingPrice: numericValue(v.price),
          stockQty: numericValue(v.stockQty),
          reorderPoint: numericValue(v.reorderPoint),
          maxStockQty: numericValue(v.maxStockQty),
          batchNumber: v.batchNumber,
          expiryDate: v.expiryDate,
          serialNumber: v.serialNumber,
          isActive: v.activity !== 'Inactive',
          images: imageList(v),
          attributes: v.color ? { color: v.color } : {},
          isOnlineVisible: v.isOnlineVisible !== 'No',
          isFeatured: v.isFeatured === 'Yes',
          isPrescriptionRequired: v.isPrescriptionRequired === 'Yes',
          isOnlinePurchasable: v.isOnlinePurchasable !== 'No',
          variants: parseVariants(v.variants),
          bundles: await parseBundles(v.bundles),
        }),
        remove: (id) => productService.remove(id, context?.tenantId),
      }
    case 'customers':
      return {
        create: (v) => customerService.create({
          name: v.name,
          email: v.email,
          phone: v.phone,
          group: v.group,
        }),
        update: (id, v) => customerService.update(id, {
          name: v.name,
          email: v.email,
          phone: v.phone,
          group: v.group,
        }),
        remove: (id) => customerService.remove(id),
      }
    case 'suppliers':
      return {
        create: (v) => supplierService.create({
          name: v.name,
          contactPerson: v.contact,
          email: v.email,
          phone: v.phone,
        }),
        update: (id, v) => supplierService.update(id, {
          name: v.name,
          contactPerson: v.contact,
          email: v.email,
          phone: v.phone,
        }),
        remove: (id) => supplierService.remove(id),
      }
    case 'orders':
      return {
        create: (v) => orderService.create({
          customerName: v.customer,
          channel: v.channel,
          branchId: context?.branchId,
          items: parseManualOrderItems(v.items),
        }),
        update: (id, v) => orderService.update(id, {
          customerName: v.customer,
          channel: v.channel,
          total: numericValue(v.total),
        }),
        remove: (id) => orderService.remove(id),
      }
    case 'team':
      return {
        create: (v) => teamService.invite({
          userName: v.name,
          email: v.email,
          role: mapTeamRole(v.role),
          status: v.status,
        }),
        update: (id, v) => teamService.update(id, {
          userName: v.name,
          email: v.email,
          role: mapTeamRole(v.role),
          status: v.status,
        }),
        remove: (id) => teamService.remove(id),
      }
    case 'purchases':
      return {
        create: async (v) => {
          const supplierId = v.supplierId || v.supplier
          const result = await productService.list({ limit: 100 })
          const products = Array.isArray(result) ? result : Array.isArray((result as any)?.items) ? (result as any).items : []
          const entries = String(v.items || '').split(/\n|;/).map((entry) => entry.trim()).filter(Boolean)
          const items = await Promise.all(entries.map(async (entry) => {
            const match = entry.match(/^(.+?)\s*:\s*(\d+)$/)
            if (!match) throw new Error(`Invalid purchase line "${entry}". Use Product name:quantity.`)
            const product = products.find((candidate: any) =>
              candidate.name === match[1].trim() ||
              candidate.sku === match[1].trim(),
            )
            if (!product?.id) throw new Error(`Product "${match[1].trim}" was not found.`)
            return { productId: product.id, quantity: Number(match[2]), unitCost: Number(product.costPrice ?? 0) }
          }))
          return purchasesService.create({
            poNumber: v.reference,
            supplierId: supplierId || undefined,
            supplierName: v.supplier,
            items,
            status: v.status || 'draft',
          })
        },
        update: (id, v) => purchasesService.update(id, {
          poNumber: v.reference,
          supplierName: v.supplier,
          total: numericValue(v.total),
        }),
        remove: (id) => purchasesService.remove(id),
      }
    case 'finance':
      return {
        create: (v) => financeService.create({
          type: v.type?.toLowerCase(),
          category: v.reference,
          description: v.description,
          date: v.date,
          paymentMethod: v.account,
          amount: numericValue(v.amount),
        }),
        update: (id, v) => financeService.update(id, {
          category: v.reference,
          description: v.description,
          date: v.date,
          paymentMethod: v.account,
          amount: numericValue(v.amount),
        }),
        remove: (id) => financeService.remove(id),
      }
    case 'cash-register':
      return {
        create: (v) => cashRegisterService.open({
          openingBalance: numericValue(v.opening),
          openedByName: v.cashier,
        }),
        update: (id, v) => cashRegisterService.update(id, {
          openingBalance: numericValue(v.opening),
          openedByName: v.cashier,
        }),
        remove: (id) => cashRegisterService.remove(id),
      }
    case 'online-store':
      return {
        update: (id, v) => onlineStoreService.update(id, {
          sellingPrice: numericValue(v.price),
          isOnlineVisible: v.visibility === 'Yes',
          isOnlinePurchasable: v.purchasable === 'Yes',
        }),
        remove: (id) => onlineStoreService.remove(id),
      }
    case 'marketplace':
      return {
        create: (v) => marketplaceService.connect({
          platform: String(v.provider || '').trim().toLowerCase().replace(/\s+/g, '_'),
          apiKey: v.apiKey,
          apiSecret: v.apiSecret || undefined,
          settings: {
            storeName: v.outlet,
            merchantId: v.merchant,
            defaultMarkup: numericValue(v.markup),
          },
        }).then((result: any) => {
          // The signing secret is only returned once: hand it to the webhook panel.
          if (typeof window !== 'undefined' && result?.record) {
            window.dispatchEvent(new CustomEvent('kontorol:marketplace-connected', { detail: result.record }))
          }
          return result
        }),
        update: (id, v) => marketplaceService.update(id, {
          settings: {
            ...(v.outlet ? { storeName: v.outlet } : {}),
            ...(v.merchant ? { merchantId: v.merchant } : {}),
            defaultMarkup: numericValue(v.markup),
          },
        }),
        remove: (id) => marketplaceService.remove(id),
      }
    case 'missed-sales':
      return {
        create: (v) => missedSalesService.create({
          productName: v.term,
          reason: v.missType,
          quantity: numericValue(v.occurrences),
        }),
        update: (id, v) => missedSalesService.update(id, {
          productName: v.term,
          reason: v.missType,
          quantity: numericValue(v.occurrences),
        }),
        remove: (id) => missedSalesService.remove(id),
      }
    case 'reports':
      return {
        create: (v) => reportsService.create({
          name: v.name,
          type: v.name,
          params: { period: v.period, metric: v.metric },
        }),
        update: (id, v) => reportsService.update(id, {
          name: v.name,
          type: v.name,
          params: { period: v.period, metric: v.metric },
        }),
        remove: (id) => reportsService.remove(id),
      }
    case 'system-products':
      return {
        create: (v) => platformAdminService.createCategory({
          tenantId: v.tenantId,
          name: v.name,
          slug: v.slug,
          description: v.description,
          imageUrl: v.imageUrl,
          sortOrder: numericValue(v.sortOrder),
        }),
        update: (id, v) => platformAdminService.updateCategory(id, {
          tenantId: v.tenantId,
          name: v.name,
          slug: v.slug,
          description: v.description,
          imageUrl: v.imageUrl,
          sortOrder: numericValue(v.sortOrder),
        }),
        remove: (id) => platformAdminService.deleteCategory(id),
      }
    case 'support':
      return {
        create: (v) => platformAdminService.createSupportTicket({
          subject: v.subject,
          description: v.subject,
          priority: v.priority,
          status: v.status,
        }),
        update: (id, v) => platformAdminService.updateSupportTicket(id, {
          subject: v.subject,
          priority: v.priority,
          status: v.status,
        }),
        remove: (id) => platformAdminService.remove(id),
      }
    case 'subscriptions':
      return {
        create: (v) => platformAdminService.updateSettings({
          [`tenant_${v.business}_plan`]: v.plan,
          [`tenant_${v.business}_billing`]: v.billing,
          [`tenant_${v.business}_renewal`]: v.renewal,
        }),
        update: (id, v) => platformAdminService.updateSettings({
          [`tenant_${id}_plan`]: v.plan,
          [`tenant_${id}_billing`]: v.billing,
          [`tenant_${id}_renewal`]: v.renewal,
        }),
        remove: (id) => platformAdminService.updateSettings({
          [`tenant_${id}_plan`]: null,
          [`tenant_${id}_billing`]: null,
          [`tenant_${id}_renewal`]: null,
        }),
      }
    case 'analytics':
      return {
        create: async () => {
          await platformAdminService.stats()
          return { refreshed: true }
        },
      }
    case 'settings':
      return {
        create: (v) => platformAdminService.createConfig({
          key: v.setting,
          category: v.category,
          value: v.value,
          environment: v.environment,
          status: v.status,
        }),
        update: (id, v) => platformAdminService.updateConfig(id, {
          key: v.setting,
          category: v.category,
          value: v.value,
          environment: v.environment,
          status: v.status,
        }),
        remove: (id) => platformAdminService.deleteConfig(id),
      }
    case 'tenants':
      return {
        update: (id, v) => platformAdminService.updateTenant(id, {
          name: v.business,
          slug: v.slug,
          email: v.email,
          plan: v.plan,
          status: v.status,
        }),
        remove: (id) => platformAdminService.deleteTenant(id),
      }
    case 'users':
      return {
        create: (v) => platformAdminService.updateSettings({
          [`user_${v.email}_role`]: v.role,
        }),
        update: (id, v) => platformAdminService.updateUser(id, {
          roles: v.role ? [v.role.toLowerCase().replace(/\s+/g, '_')] : undefined,
          suspended: v.status === 'Suspended',
        }),
        remove: (id) => platformAdminService.deleteUser(id),
      }
    case 'audit':
      return {
        create: (v) => platformAdminService.createAuditLog({
          action: v.activity,
          description: v.notes || v.activity,
          entityType: v.scope || 'platform',
          success: v.outcome === 'Completed' || v.outcome === 'Pending review',
        }),
      }
    default:
      return null
  }
}

const actionSupport: Record<string, readonly string[]> = {
  tenants: ['Suspend / reactivate tenant'],
  pos: ['Hold sale', 'Resume held sale', 'Process refund', 'Process return', 'View receipt'],
  finance: [],
  orders: ['Update order status', 'Refund order', 'Cancel order / return', 'Mark ready for pickup', 'View receipt'],
  products: ['Adjust availability', 'Generate barcode', 'Generate QR code', 'Import CSV', 'Create brand'],
  inventory: ['Receive stock', 'Transfer stock', 'Adjust stock', 'Record damaged goods', 'Record expired goods'],
  customers: ['Record customer payment'],
  suppliers: ['Record supplier payment'],
  purchases: ['Approve purchase order', 'Receive remaining goods', 'Return received goods'],
  'cash-register': ['Close shift', 'Reconcile shift'],
  'online-store': ['Configure storefront', 'Add delivery zone', 'Update visibility'],
  marketplace: ['Sync this outlet', 'Review marketplace orders', 'Disconnect marketplace'],
  reports: ['Run report'],
  'missed-sales': ['Match to order'],
  team: ['Change role', 'Suspend / reactivate access'],
  settings: ['Edit setting', 'Save settings'],
}

export function isModuleActionSupported(section: string, action: string): boolean {
  return Boolean(actionSupport[section]?.includes(action))
}

export function supportsBranchFilter(section: string): boolean {
  return section === 'products' || section === 'inventory' || section === 'customers'
}

export async function executeModuleAction(
  section: string,
  action: string,
  row: ModuleRowData | undefined,
  values: Record<string, string>,
  context?: ModuleQueryContext,
): Promise<unknown> {
  const recordId = row?._backendId
  const requireRecordId = () => {
    if (!recordId) throw new Error('This API record has no ID; the action cannot be sent.')
    return recordId
  }

  if (section === 'finance' && action === 'View wallet') {
    return financeService.wallet()
  }
  if (section === 'finance' && action === 'Request withdrawal') {
    if (!values.amount || !values.bankName || !values.accountName || !values.accountNumber) {
      throw new Error('Enter amount and complete bank account details.')
    }
    await financeService.requestWithdrawal({
      amount: numericValue(values.amount),
      bankName: values.bankName,
      accountName: values.accountName,
      accountNumber: values.accountNumber,
      note: values.note,
    })
    return
  }

  if (section === 'products' && action === 'Import CSV') {
    if (!values.csv?.trim()) throw new Error('Choose a CSV file to import.')
    const result = await productService.importCsv(values.csv, context?.branchId)
    const errors: Array<{ row: number; field?: string; message: string }> = result?.errors || []
    if (errors.length) {
      const shown = errors.slice(0, 4).map((e) => (e.row > 1 ? `Row ${e.row}: ${e.message}` : e.message)).join(' · ')
      const more = (result?.totalErrors || errors.length) - 4
      throw new Error(`Nothing was imported. ${shown}${more > 0 ? ` · and ${more} more` : ''}`)
    }
    return { imported: Number(result?.imported || 0), created: result?.created }
  }

  if (section === 'products' && action === 'Generate barcode') {
    return productService.generateBarcode(requireRecordId())
  }

  if (section === 'products' && action === 'Generate QR code') {
    const payload = row?.sku || row?.barcode || recordId || ''
    if (!payload) throw new Error('This product has no SKU or barcode for a QR code.')
    const qrDataUrl = await QRCode.toDataURL(payload, { margin: 1, width: 320 })
    return { qrDataUrl, payload }
  }

  if (section === 'products' && action === 'Adjust availability') {
    await productService.update(requireRecordId(), {
      isOnlineVisible: values.isOnlineVisible !== 'No',
      isOnlinePurchasable: values.isOnlinePurchasable !== 'No',
      isPrescriptionRequired: values.isPrescriptionRequired === 'Yes',
      isFeatured: values.isFeatured === 'Yes',
    })
    return
  }

  if (section === 'products' && action === 'Create brand') {
    if (!values.name?.trim()) throw new Error('Enter a brand name.')
    await productService.createBrand({
      name: values.name.trim(),
      // Slug is always generated from the brand name.
      slug: values.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || undefined,
      description: values.description || undefined,
    })
    return
  }

  if (section === 'products' && action === 'Create unit') {
    if (!values.name?.trim() || !values.abbreviation?.trim()) {
      throw new Error('Enter a unit name and abbreviation.')
    }
    await productService.createUnit({
      name: values.name,
      abbreviation: values.abbreviation,
      type: values.type || 'pieces',
    })
    return
  }

  if (section === 'settings' && action === 'Save settings') {
    const allowedKeys = ['currency', 'taxRate', 'receiptTemplate', 'logoUrl', 'timezone', 'language', 'receiptFooter']
    const payload: Record<string, unknown> = {}
    for (const key of allowedKeys) {
      if (values[key] === undefined) continue
      if (key === 'taxRate') {
        const taxRate = numericValue(values[key])
        if (taxRate === undefined) throw new Error('Enter a valid tax rate.')
        payload.taxRate = taxRate
      } else {
        payload[key] = values[key]
      }
    }
    if (payload.currency !== undefined && payload.currency !== 'NGN') {
      throw new Error('Only NGN is supported as the active currency for now.')
    }
    if (payload.language !== undefined && payload.language !== 'en') {
      throw new Error('Only English (en) is supported for now.')
    }
    if (!Object.keys(payload).length) throw new Error('Nothing to save.')
    await settingsService.update(payload)
    return
  }

  if (section === 'settings' && action === 'Edit setting') {
    const key = row?.setting
    const allowedKeys = ['currency', 'taxRate', 'receiptTemplate', 'logoUrl', 'timezone', 'language', 'receiptFooter']
    if (!key || !allowedKeys.includes(key)) throw new Error('This setting cannot be edited by the business settings API.')
    if (!values.value) throw new Error('Enter a value for this setting.')
    const settingValue = key === 'taxRate' ? numericValue(values.value) : values.value
    if (key === 'taxRate' && settingValue === undefined) throw new Error('Enter a valid tax rate.')
    await settingsService.update({ [key]: settingValue })
    return
  }

  if (section === 'pos' && action === 'Hold sale') {
    await posService.hold(requireRecordId(), { notes: values.notes || undefined })
    return
  }
  if (section === 'pos' && action === 'Resume held sale') {
    await posService.resume(requireRecordId())
    return
  }
  if (section === 'pos' && action === 'Process refund') {
    await posService.refund(requireRecordId(), { reason: values.reason })
    return
  }
  if (section === 'pos' && action === 'Process return') {
    await posService.return(requireRecordId(), { reason: values.reason })
    return
  }
  if (section === 'orders') {
    if (action === 'Update order status') {
      if (!values.status) throw new Error('Choose an order status before saving.')
      const normalizedStatus = values.status.toLowerCase().replace(/[\s/-]+/g, '_')
      const status = normalizedStatus === 'ready_for_pickup' ? 'ready' : normalizedStatus
      await orderService.updateStatus(requireRecordId(), status)
      return
    }
    if (action === 'Refund order') {
      await orderService.refund(requireRecordId(), { reason: values.reason })
      return
    }
    if (action === 'Cancel order / return') {
      await orderService.cancel(requireRecordId(), { reason: values.reason })
      return
    }
    if (action === 'Mark ready for pickup') {
      await orderService.markReady(requireRecordId())
      return
    }
  }
  if (section === 'products' && action === 'Adjust availability') {
    const visibility = values.visibility
    if (!visibility) throw new Error('Choose an online visibility value.')
    await productService.update(requireRecordId(), {
      tenantId: context?.tenantId,
      branchId: context?.branchId,
      isOnlineVisible: visibility !== 'Hidden',
      isFeatured: visibility === 'Featured',
      isPrescriptionRequired: visibility === 'Prescription required',
    })
    return
  }
  if (section === 'inventory' && action === 'Receive stock') {
    const quantity = numericValue(values.quantity)
    if (quantity === undefined || quantity <= 0) throw new Error('Enter a quantity greater than zero.')
    await productService.stockIn(requireRecordId(), {
      quantity,
      notes: values.notes,
      branchId: context?.branchId,
      tenantId: context?.tenantId,
    })
    return
  }
  if (section === 'inventory' && action === 'Transfer stock') {
    const quantity = numericValue(values.quantity)
    if (quantity === undefined || quantity <= 0) throw new Error('Enter a quantity greater than zero.')
    await productService.transfer(requireRecordId(), {
      quantity,
      fromBranchId: values.fromBranchId,
      toBranchId: values.toBranchId,
      notes: values.notes,
      tenantId: context?.tenantId,
    })
    return
  }
  if (section === 'inventory' && action === 'Adjust stock') {
    const quantityChange = numericValue(values.quantityChange)
    if (quantityChange === undefined || quantityChange === 0) throw new Error('Enter a non-zero quantity change.')
    if (!values.reason.trim()) throw new Error('Enter a reason for the stock adjustment.')
    await productService.adjustStock(requireRecordId(), { quantityChange, reason: values.reason })
    return
  }
  if (section === 'inventory' && action === 'Record damaged goods') {
    const quantity = numericValue(values.quantity)
    if (quantity === undefined || quantity <= 0) throw new Error('Enter a quantity greater than zero.')
    await productService.recordDamaged(requireRecordId(), {
      quantity,
      reason: values.reason,
      notes: values.notes,
      branchId: context?.branchId,
      tenantId: context?.tenantId,
    })
    return
  }
  if (section === 'inventory' && action === 'Record expired goods') {
    const quantity = numericValue(values.quantity)
    if (quantity === undefined || quantity <= 0) throw new Error('Enter an expired quantity greater than zero.')
    if (!values.expiryDate) throw new Error('Enter the product expiry date.')
    await productService.recordExpired(requireRecordId(), { quantity, expiryDate: values.expiryDate })
    return
  }
  if (section === 'customers' && action === 'Record customer payment') {
    const amount = numericValue(values.amount)
    if (amount === undefined || amount <= 0) throw new Error('Enter a payment amount greater than zero.')
    await customerService.adjustCredit(requireRecordId(), {
      amount: -amount,
      type: 'payment',
      reference: values.reference,
      reason: values.reason,
    })
    return
  }
  if (section === 'customers' && action === 'Download statement') {
    return customerService.statement(requireRecordId())
  }
  if (section === 'suppliers' && action === 'Record supplier payment') {
    const amount = numericValue(values.amount)
    if (amount === undefined || amount <= 0) throw new Error('Enter a payment amount greater than zero.')
    await supplierService.recordPayment(requireRecordId(), {
      amount,
      reference: values.reference,
      method: values.method,
      notes: values.notes,
    })
    return
  }
  if (section === 'suppliers' && action === 'Download statement') {
    return supplierService.statement(requireRecordId())
  }
  if (section === 'purchases' && action === 'Approve purchase order') {
    await purchasesService.approve(requireRecordId())
    return
  }
  if (section === 'purchases' && action === 'Receive remaining goods') {
    await purchasesService.receive(requireRecordId())
    return
  }
  if (section === 'purchases' && action === 'Return received goods') {
    await purchasesService.return(requireRecordId(), { notes: values.notes })
    return
  }
  if (section === 'orders' && (action === 'View receipt' || action === 'Download receipt')) {
    return orderService.get(requireRecordId())
  }
  if (section === 'pos' && action === 'View receipt') {
    return posService.get(requireRecordId())
  }
  if (section === 'cash-register' && action === 'Close shift') {
    const closingBalance = numericValue(values.closingBalance)
    if (closingBalance === undefined) throw new Error('Enter the closing cash amount.')
    await cashRegisterService.close(requireRecordId(), { closingBalance, notes: values.notes })
    return
  }
  if (section === 'cash-register' && action === 'Reconcile shift') {
    const countedCash = numericValue(values.countedCash)
    if (countedCash === undefined) throw new Error('Enter the counted cash amount.')
    await cashRegisterService.reconcile(requireRecordId(), { countedCash, notes: values.notes })
    return
  }
  if (section === 'online-store' && action === 'Update visibility') {
    if (!values.visibility || !values.purchasable) throw new Error('Choose visibility and purchase availability.')
    await onlineStoreService.update(requireRecordId(), {
      isOnlineVisible: values.visibility === 'Yes',
      isOnlinePurchasable: values.purchasable === 'Yes',
    })
    return
  }
  if (section === 'online-store' && action === 'Publish product') {
    await onlineStoreService.publish({
      productId: values.productId,
      onlinePrice: numericValue(values.price),
      isVisible: values.visibility !== 'No',
      isPurchasable: values.purchasable !== 'No',
    })
    return
  }
  if (section === 'online-store' && action === 'Configure storefront') {
    let paymentMethods: unknown = values.paymentMethods ? JSON.parse(values.paymentMethods) : undefined
    let deliveryZones: unknown = values.deliveryZones ? JSON.parse(values.deliveryZones) : undefined
    if (values.paymentMethods) {
      try { paymentMethods = JSON.parse(values.paymentMethods) } catch { throw new Error('Payment methods must be valid JSON.') }
    }
    if (values.deliveryZones) {
      try { deliveryZones = JSON.parse(values.deliveryZones) } catch { throw new Error('Delivery zones must be valid JSON.') }
    }
    await onlineStoreService.updateConfig({
      storeName: values.storeName,
      heroTitle: values.heroTitle,
      description: values.description,
      themeColor: values.themeColor,
      accentColor: values.accentColor,
      fontFamily: values.fontFamily,
      logoUrl: values.logoUrl,
      coverImageUrl: values.coverImageUrl,
      domain: values.domain,
      fulfilmentBranchId: values.fulfilmentBranchId || undefined,
      currency: values.currency,
      paymentMethods,
      deliveryZones,
      cms: {
        eyebrow: values.eyebrow,
        announcement: values.announcement,
        featuredLabel: values.featuredLabel,
        footerText: values.footerText,
        layout: 'editorial',
        sections: ['hero', 'featured', 'catalog', 'newsletter'],
        socialLinks: {
          instagram: values.instagram,
          facebook: values.facebook,
          tiktok: values.tiktok,
        },
      },
      status: values.status,
    })
    return
  }
  if (section === 'online-store' && action === 'Add delivery zone') {
    let zones: unknown
    try {
      zones = JSON.parse(values.zones)
    } catch {
      throw new Error('Delivery zones must be valid JSON.')
    }
    if (!Array.isArray(zones)) throw new Error('Delivery zones must be a JSON array.')
    await onlineStoreService.deliveryZones({ zones })
    return
  }
  if (section === 'marketplace' && action === 'Sync this outlet') {
    await marketplaceService.sync(requireRecordId())
    return
  }
  if (section === 'marketplace' && action === 'Disconnect marketplace') {
    await marketplaceService.disconnect(requireRecordId())
    return
  }
  if (section === 'marketplace' && action === 'Review marketplace orders') {
    return marketplaceService.orders(requireRecordId())
  }
  if (section === 'missed-sales' && action === 'Match to order') {
    await missedSalesService.match(requireRecordId(), {
      orderId: values.orderId,
      restock: values.restock === 'Yes',
      notes: values.notes,
    })
    return
  }
  if (section === 'team' && action === 'Change role') {
    if (!values.role) throw new Error('Choose a role for this team member.')
    await teamService.updateRole(requireRecordId(), { role: mapTeamRole(values.role) })
    return
  }
  if (section === 'team' && action === 'Suspend / reactivate access') {
    if (/suspend/i.test(row?.status ?? '')) await teamService.reactivate(requireRecordId())
    else await teamService.suspend(requireRecordId())
    return
  }
  if (section === 'reports' && action === 'Run report') {
    const params = { from: values.from || undefined, to: values.to || undefined }
    switch (values.name) {
      case 'Sales summary':
        return reportsService.salesSummary(params)
      case 'Product performance':
        return reportsService.topProducts(params)
      case 'Inventory valuation':
        return reportsService.inventoryValuation(params)
      case 'Low stock':
        return reportsService.lowStock(params)
      case 'Profit & loss':
        return reportsService.profitLoss(params)
      case 'Tax report':
        return reportsService.taxReport(params)
      default:
        throw new Error('Choose a report supported by the backend.')
    }
  }

  if (section === 'tenants' && action === 'Suspend / reactivate tenant') {
    const id = requireRecordId()
    const suspended = /suspend/i.test(row?.status ?? '')
    if (suspended) await platformAdminService.activateTenant(id)
    else await platformAdminService.suspendTenant(id, 'Suspended by platform admin')
    return
  }

  if (section === 'system-products' && action === 'Create category') {
    if (!values.tenantId) throw new Error('Choose a business tenant.')
    if (!values.name) throw new Error('Enter a category name.')
    await platformAdminService.createCategory({
      tenantId: values.tenantId,
      name: values.name,
      slug: values.slug,
      description: values.description,
      imageUrl: values.imageUrl,
      sortOrder: numericValue(values.sortOrder),
    })
    return
  }

  if (section === 'subscriptions' && action === 'Apply plan change') {
    if (!values.business) throw new Error('Choose a business tenant.')
    if (!values.plan) throw new Error('Choose a plan.')
    await platformAdminService.updateSettings({
      [`tenant_${values.business}_plan`]: values.plan,
    })
    return
  }

  if (section === 'analytics' && action === 'Export analytics report') {
    const data = await platformAdminService.analytics()
    if (!data) throw new Error('Analytics data could not be loaded.')
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `platform-analytics-${new Date().toISOString().slice(0, 10)}.json`
    anchor.click()
    URL.revokeObjectURL(url)
    return
  }

  if (section === 'settings' && action === 'Add configuration') {
    if (!values.setting) throw new Error('Enter a setting key.')
    await platformAdminService.createConfig({
      key: values.setting,
      category: values.category,
      value: values.value,
      environment: values.environment,
      status: values.status,
    })
    return
  }

  if (section === 'support' && action === 'Create support ticket') {
    if (!values.subject) throw new Error('Enter a subject.')
    await platformAdminService.createSupportTicket({
      subject: values.subject,
      description: values.description || values.subject,
      priority: values.priority || 'Normal',
      status: values.status || 'Open',
    })
    return
  }

  if (section === 'users' && action === 'Invite platform user') {
    if (!values.email) throw new Error('Enter an email address.')
    if (!values.name) throw new Error('Enter a full name.')
    await platformAdminService.updateSettings({
      [`invite_${values.email}_name`]: values.name,
      [`invite_${values.email}_role`]: values.role,
    })
    return
  }

  if (section === 'users' && action === 'Change platform role') {
    if (!values.role) throw new Error('Choose a role.')
    await platformAdminService.updateUser(values.id || '', {
      roles: [values.role.toLowerCase().replace(/\s+/g, '_')],
    })
    return
  }

  if (section === 'users' && action === 'Suspend / reactivate user') {
    await platformAdminService.updateUser(values.id || '', {
      suspended: values.status === 'Suspended',
    })
    return
  }

  if (section === 'users' && action === 'Reset access') {
    await platformAdminService.updateUser(values.id || '', {
      suspended: false,
    })
    return
  }

  if (section === 'audit' && action === 'Add audit note') {
    if (!values.activity) throw new Error('Enter an activity description.')
    await platformAdminService.createAuditLog({
      action: values.activity,
      description: values.notes || values.activity,
      entityType: values.scope || 'platform',
      success: values.outcome === 'Completed' || values.outcome === 'Pending review',
    })
    return
  }

  throw new Error(`No backend action is configured for "${action}" in "${section}".`)
}

export const supportedModuleSections = Object.keys(adapters)
