'use client'
import { ActionSheet, RowActionsButton, useConfirm } from '@/components/ui/app-dialog'
import { handleError, handleSuccess } from '@/lib/error-handler'
import { useRouter } from 'next/navigation'

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { AlertTriangle, ArrowDownToLine, ArrowRight, Building2, CheckCircle2, CloudUpload, CreditCard, DollarSign, Ellipsis, Eye, Minus, Palette, Pencil, Plus, Printer, Receipt, RefreshCw, Search, ShoppingCart, Sparkles, Trash2, Upload, Wifi, WifiOff, X } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { workspaceModules, type ModuleConfig, type ModuleField, type ModuleRecord } from '../mock-module-data'
import { Bone, TableRowsSkeleton } from './dashboard-skeleton'
import { useAuthStore } from '@/store/auth.store'
import { offlinePosService, type OfflineCatalog, type OfflineSaleDraft } from '@/services/offline-pos.service'
import { productService } from '@/services/product.service'
import { businessService, customerService, orderService, paymentService, posService, onlineStoreService, supplierService, tenantService } from '@/services'
import {
  executeModuleAction,
  fetchModuleRows,
  getModuleCrud,
  isModuleActionSupported,
  type ModuleRowData,
  type ModuleQueryContext,
} from '../module-data-adapters'
import {
  ReceiptModal,
  ReceiptSheet,
  loadReceiptBrand,
  printReceipt as printReceiptDocument,
  receiptFromOrder,
  receiptFromSale,
  type ReceiptBrand,
  type ReceiptData,
} from './receipt'
import { platformAdminService } from '@/services/platform-admin.service'
import { storageService } from '@/services/storage.service'
import type { BusinessRole } from '../roles'
import OrderPosWorkspace from './order-pos-workspace'
import CsvImportField from './csv-import-field'
import WalletPanel from './wallet-panel'
import { FinancialStatementsPanel, MarketplaceWebhooksPanel, StoreDomainPanel } from './feature-panels'
import type { Customer, Product } from '@/types'

type ModuleRow = ModuleRecord & ModuleRowData & { _rowId: string }
type OrderDraftLine = { product: Product; quantity: number }
type DialogState =
  | { kind: 'create' }
  | { kind: 'edit' | 'view' | 'delete'; row: ModuleRow }
  | { kind: 'action'; action: string; row?: ModuleRow }
  | null

type WorkspaceModuleViewProps = {
  section: string
  role?: BusinessRole
  config?: ModuleConfig
  readOnly?: boolean
  branch?: string
  tenantId?: string
  branchId?: string
}

function createRows(records: readonly ModuleRowData[]): ModuleRow[] {
  return records.map((record) => ({
    ...record,
    _rowId: record._backendId?.trim() || crypto.randomUUID(),
  }))
}

function createFormValues(fields: readonly ModuleField[], record?: ModuleRecord) {
  return Object.fromEntries(fields.map((item) => [item.key, record?.[item.key] ?? '']))
}

function recordsFromResult<T>(result: unknown, collectionKeys: string[]): T[] {
  if (Array.isArray(result)) return result as T[]
  if (result && typeof result === 'object') {
    const record = result as Record<string, unknown>
    for (const key of collectionKeys) {
      if (Array.isArray(record[key])) return record[key] as T[]
    }
  }
  throw new Error('The server returned an unexpected list response.')
}

function isActiveOrderProduct(product: Product): boolean {
  return product.isActive === true && product.active !== false
}

function customerName(customer: Customer): string {
  return customer.name?.trim()
    || [customer.firstName, customer.lastName].filter(Boolean).join(' ').trim()
    || customer.email
    || 'Customer'
}

function getFieldValue(value: string, field: ModuleField) {
  return field.type === 'number' ? value.replace(/[^\d.-]/g, '') : value
}

function getRelevantActionFields(config: ModuleConfig, action: string) {
  const normalizedAction = action.toLowerCase()
  let pattern: RegExp

  if (/status|ready|availability|visible|condition|fulfill/.test(normalizedAction)) {
    pattern = /status|visibility|condition|availability|sync/i
  } else if (/stock|quantity|receive|transfer|adjust|count|damaged|expired/.test(normalizedAction)) {
    pattern = /product|sku|stock|quantity|on.?hand|reorder|outlet|condition/i
  } else if (/assign|cashier|owner|staff/.test(normalizedAction)) {
    pattern = /assign|cashier|owner|staff|user/i
  } else if (/payment|refund|return|balance|reconcile/.test(normalizedAction)) {
    pattern = /payment|amount|balance|status|reference|account/i
  } else if (/price|barcode|visibility|featured/.test(normalizedAction)) {
    pattern = /price|barcode|visibility|featured|sku/i
  } else {
    pattern = new RegExp(normalizedAction.split(/\s+/).filter((word) => word.length > 3).join('|'), 'i')
  }

  return config.fields.filter((item) => pattern.test(`${item.key} ${item.label}`))
}

function getActionFormFields(config: ModuleConfig, section: string, action: string, isRowAction: boolean) {
  const actionFields: Record<string, ModuleField[]> = {
    'finance:Request withdrawal': [
      { key: 'amount', label: 'Withdrawal amount', type: 'number' },
      { key: 'bankName', label: 'Bank name', type: 'text' },
      { key: 'accountName', label: 'Account name', type: 'text' },
      { key: 'accountNumber', label: 'Account number', type: 'text' },
      { key: 'note', label: 'Note', type: 'textarea', required: false },
    ],
    'pos:Hold sale': [
      { key: 'notes', label: 'Notes', type: 'textarea', required: false },
    ],
    'products:Adjust availability': [
      { key: 'isOnlineVisible', label: 'Show online', type: 'select', options: ['Yes', 'No'] },
      { key: 'isOnlinePurchasable', label: 'Allow online purchase', type: 'select', options: ['Yes', 'No'] },
      { key: 'isPrescriptionRequired', label: 'Requires prescription', type: 'select', options: ['Yes', 'No'] },
      { key: 'isFeatured', label: 'Featured product', type: 'select', options: ['Yes', 'No'] },
    ],
    'products:Import CSV': [
      { key: 'csv', label: 'Product file', type: 'csvfile' },
    ],
    'products:Create brand': [
      { key: 'name', label: 'Brand name', type: 'text' },
      { key: 'description', label: 'Description', type: 'textarea', required: false },
    ],
    'products:Create unit': [
      { key: 'name', label: 'Unit name', type: 'text' },
      { key: 'abbreviation', label: 'Abbreviation', type: 'text' },
      { key: 'type', label: 'Unit type', type: 'select', options: ['pieces', 'weight', 'volume', 'length', 'area', 'custom'] },
    ],
    'pos:Process refund': [
      { key: 'reason', label: 'Reason', type: 'text', required: false },
    ],
    'pos:Process return': [
      { key: 'reason', label: 'Reason', type: 'text', required: false },
    ],
    'orders:Refund order': [
      { key: 'reason', label: 'Reason', type: 'text', required: false },
    ],
    'orders:Cancel order / return': [
      { key: 'reason', label: 'Reason', type: 'text', required: false },
    ],
    'inventory:Receive stock': [
      { key: 'quantity', label: 'Quantity to receive', type: 'number' },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false },
    ],
    'inventory:Transfer stock': [
      { key: 'quantity', label: 'Quantity to transfer', type: 'number' },
      { key: 'fromBranchId', label: 'Source outlet', type: 'select', optionsSource: 'branches' },
      { key: 'toBranchId', label: 'Destination outlet', type: 'select', optionsSource: 'branches' },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false },
    ],
    'inventory:Adjust stock': [
      { key: 'quantityChange', label: 'Quantity change (use negative to reduce)', type: 'number' },
      { key: 'reason', label: 'Reason', type: 'text' },
    ],
    'inventory:Record damaged goods': [
      { key: 'quantity', label: 'Damaged quantity', type: 'number' },
      { key: 'reason', label: 'Reason', type: 'text' },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false },
    ],
    'inventory:Record expired goods': [
      { key: 'quantity', label: 'Expired quantity', type: 'number' },
      { key: 'expiryDate', label: 'Expiry date', type: 'date' },
    ],
    'customers:Record customer payment': [
      { key: 'amount', label: 'Payment amount', type: 'number' },
      { key: 'reference', label: 'Payment reference', type: 'text', required: false },
      { key: 'reason', label: 'Notes', type: 'textarea', required: false },
    ],
    'suppliers:Record supplier payment': [
      { key: 'amount', label: 'Payment amount', type: 'number' },
      { key: 'reference', label: 'Payment reference', type: 'text', required: false },
      { key: 'method', label: 'Payment method', type: 'text', required: false },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false },
    ],
    'cash-register:Close shift': [
      { key: 'closingBalance', label: 'Closing cash', type: 'number' },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false },
    ],
    'cash-register:Reconcile shift': [
      { key: 'countedCash', label: 'Counted cash', type: 'number' },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false },
    ],
    'purchases:Receive remaining goods': [],
    'purchases:Return received goods': [
      { key: 'notes', label: 'Return notes', type: 'textarea', required: false },
    ],
    'missed-sales:Match to order': [
      { key: 'orderId', label: 'Order', type: 'select', optionsSource: 'orders' },
      { key: 'restock', label: 'Restock items', type: 'select', options: ['No', 'Yes'] },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false },
    ],
    'settings:Edit setting': [
      { key: 'value', label: 'New value', type: 'text' },
    ],
    'team:Change role': [
      {
        key: 'role',
        label: 'New business role',
        type: 'select',
        options: ['Business owner', 'Branch manager', 'Cashier / POS operator', 'Inventory officer', 'Accountant', 'Procurement officer', 'Sales representative', 'Auditor'],
      },
    ],
    'online-store:Publish product': [
      { key: 'productId', label: 'Product', type: 'select', optionsSource: 'products' },
      { key: 'price', label: 'Online price', type: 'number', required: false },
      { key: 'visibility', label: 'Visible online', type: 'select', options: ['Yes', 'No'] },
      { key: 'purchasable', label: 'Purchasable online', type: 'select', options: ['Yes', 'No'] },
    ],
    'online-store:Configure storefront': [
      { key: 'storeName', label: 'Store name', type: 'text' },
      { key: 'heroTitle', label: 'Hero headline', type: 'text', required: false },
      { key: 'description', label: 'Store description', type: 'textarea', required: false },
      { key: 'eyebrow', label: 'Hero eyebrow', type: 'text', required: false },
      { key: 'announcement', label: 'Top announcement', type: 'text', required: false },
      { key: 'themeColor', label: 'Primary theme color', type: 'color', required: false },
      { key: 'accentColor', label: 'Accent color', type: 'color', required: false },
      { key: 'fontFamily', label: 'Typography', type: 'select', options: ['Figtree, system-ui, sans-serif', 'Inter, system-ui, sans-serif', 'Georgia, serif', 'Arial, sans-serif', 'Trebuchet MS, sans-serif'], required: false },
      { key: 'logoUrl', label: 'Store logo', type: 'image', required: false },
      { key: 'coverImageUrl', label: 'Hero cover image', type: 'image', required: false },
      { key: 'fulfilmentBranchId', label: 'Fulfilment outlet', type: 'select', optionsSource: 'branches', required: false },
      { key: 'currency', label: 'Currency', type: 'text', required: false },
      { key: 'paymentMethods', label: 'Payment method', type: 'textarea', required: false },
      { key: 'deliveryZones', label: 'Delivery zone', type: 'textarea', required: false },
      { key: 'featuredLabel', label: 'Featured section label', type: 'text', required: false },
      { key: 'footerText', label: 'Footer text', type: 'textarea', required: false },
      { key: 'instagram', label: 'Instagram URL', type: 'text', required: false },
      { key: 'facebook', label: 'Facebook URL', type: 'text', required: false },
      { key: 'tiktok', label: 'TikTok URL', type: 'text', required: false },
      { key: 'status', label: 'Publish status', type: 'select', options: ['draft', 'active'] },
    ],
    'online-store:Add delivery zone': [
      { key: 'zones', label: 'Delivery zones (JSON array)', type: 'textarea' },
    ],
    'reports:Run report': [
      {
        key: 'name',
        label: 'Report',
        type: 'select',
        options: ['Sales summary', 'Product performance', 'Inventory valuation', 'Low stock', 'Profit & loss', 'Tax report'],
      },
      { key: 'from', label: 'From date', type: 'date', required: false },
      { key: 'to', label: 'To date', type: 'date', required: false },
    ],
  }
  if (action === 'Create category') return config.fields
  const customFields = actionFields[`${section}:${action}`]
  if (customFields) return customFields
  if (!isRowAction && /^(add|create|new|open|invite|connect|receive)/i.test(action)) {
    return config.fields
  }
  if (action === 'Update visibility') {
    return config.fields.filter((item) => ['visibility', 'purchasable'].includes(item.key))
  }
  return getRelevantActionFields(config, action)
}

function getCrudFormFields(config: ModuleConfig, section: string, kind: 'create' | 'edit') {
  if (kind === 'create') {
    return section === 'orders' ? config.fields.filter((item) => item.key === 'channel') : config.fields
  }
  const excludedFields: Record<string, string[]> = {
    orders: ['order', 'status', 'items', 'total'],
    suppliers: ['balance'],
    purchases: ['status'],
    finance: ['type'],
    marketplace: ['provider', 'outlet', 'merchant'],
  }
  const excluded = excludedFields[section] ?? []
  return config.fields.filter((item) => !excluded.includes(item.key))
}

// Only NGN is active for now. Other currencies are shown but cannot be selected.
const CURRENCY_OPTIONS = [
  { value: 'NGN', label: 'NGN — Nigerian Naira' },
  { value: 'USD', label: 'USD — US Dollar (coming soon)', disabled: true },
  { value: 'EUR', label: 'EUR — Euro (coming soon)', disabled: true },
  { value: 'GBP', label: 'GBP — Pound Sterling (coming soon)', disabled: true },
  { value: 'GHS', label: 'GHS — Ghanaian Cedi (coming soon)', disabled: true },
] as const

const LANGUAGE_OPTIONS = [
  { value: 'en', label: 'English (en)' },
] as const

const DEFAULT_RECEIPT_TEMPLATE = [
  'Thank you for shopping with us!',
  'Returns accepted within 7 days with this receipt.',
  'Goods sold in good condition.',
].join('\n')

const INDUSTRY_OPTIONS = ['Retail', 'Grocery', 'Pharmacy', 'Fashion', 'Hospitality', 'Electronics', 'Wholesale', 'Other']

const EMPTY_BUSINESS_FORM: Record<string, string> = {
  businessName: '',
  legalName: '',
  industry: '',
  description: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  country: 'Nigeria',
  postalCode: '',
  logoUrl: '',
  coverImageUrl: '',
  primaryColor: '#6642c2',
  taxId: '',
  outletName: 'Main outlet',
  outletCode: 'MAIN',
}

const EMPTY_SETTINGS_FORM: Record<string, string> = {
  currency: 'NGN',
  taxRate: '0',
  receiptTemplate: '',
  timezone: 'Africa/Lagos',
  language: 'en',
  receiptFooter: '',
}

const BUSINESS_INFO_FIELDS: { key: string; label: string; type?: string; options?: readonly string[]; wide?: boolean; textarea?: boolean }[] = [
  { key: 'businessName', label: 'Business name' },
  { key: 'legalName', label: 'Legal name' },
  { key: 'industry', label: 'Industry', options: INDUSTRY_OPTIONS },
  { key: 'email', label: 'Contact email', type: 'email' },
  { key: 'phone', label: 'Phone', type: 'tel' },
  { key: 'taxId', label: 'Tax ID (optional)' },
  { key: 'address', label: 'Business address', wide: true },
  { key: 'city', label: 'City' },
  { key: 'state', label: 'State / region' },
  { key: 'country', label: 'Country' },
  { key: 'postalCode', label: 'Postal code' },
  { key: 'outletName', label: 'Primary outlet name' },
  { key: 'outletCode', label: 'Outlet code' },
  { key: 'description', label: 'Short description', wide: true, textarea: true },
]

function parseObjectValue(value: unknown): Record<string, any> {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return parsed && typeof parsed === 'object' ? parsed : {}
    } catch {
      return {}
    }
  }
  return value && typeof value === 'object' ? value as Record<string, any> : {}
}

function OutletField({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={wide ? 'settings-form-wide' : undefined} style={{ display: 'flex', flexDirection: 'column', gap: 6, cursor: 'text' }}>
      <span>{label}</span>
      {children}
    </label>
  )
}

function SettingsField({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <label className={wide ? 'settings-form-wide' : undefined}>
      <span>{label}</span>
      {children}
    </label>
  )
}

function downloadCsv(config: ModuleConfig, rows: readonly ModuleRow[]) {
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`
  const header = config.columns.map((column) => escape(column.label)).join(',')
  const body = rows
    .map((row) => config.columns.map((column) => escape(row[column.key] ?? '')).join(','))
    .join('\r\n')
  const blob = new Blob([`${header}\r\n${body}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${config.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`
  anchor.click()
  URL.revokeObjectURL(url)
}

function downloadJson(label: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`
  anchor.click()
  URL.revokeObjectURL(url)
}

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message
  }
  return 'The request could not be completed.'
}

function getErrorStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error && typeof error.status === 'number') {
    return error.status
  }
  return undefined
}

function OfflinePosWorkspace({
  tenantId,
  branchId,
  branchName,
  canRecord,
}: {
  tenantId?: string
  branchId?: string
  branchName?: string
  canRecord: boolean
}) {
  const [confirmAction, confirmDialog] = useConfirm()
  const user = useAuthStore((state) => state.user)
  const [catalog, setCatalog] = useState<OfflineCatalog | null>(null)
  const [drafts, setDrafts] = useState<OfflineSaleDraft[]>([])
  const [cart, setCart] = useState<Record<string, number>>({})
  const [search, setSearch] = useState('')
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [barcodeInput, setBarcodeInput] = useState('')
  const [discount, setDiscount] = useState(0)
  const [discountMode, setDiscountMode] = useState<'percent' | 'amount'>('amount')
  const [couponCode, setCouponCode] = useState('')
  const [giftCardRef, setGiftCardRef] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [showReceipt, setShowReceipt] = useState(false)
  const [receiptBrand, setReceiptBrand] = useState<ReceiptBrand | null>(null)
  const [paystackPayment, setPaystackPayment] = useState<{ authorizationUrl: string; reference: string } | null>(null)
  const syncing = useRef(false)


  const reloadDrafts = useCallback(async () => {
    if (!tenantId) return
    try {
      setDrafts(await offlinePosService.getDrafts(tenantId, branchId))
    } catch (error) {
      setNotice(errorMessage(error))
    }
  }, [branchId, tenantId])

  const refreshCatalog = useCallback(async (showFeedback = false) => {
    if (!tenantId || !branchId || !navigator.onLine) {
      if (showFeedback) setNotice('Connect to the internet and select an outlet to refresh the catalog.')
      return null
    }
    try {
      const current = await offlinePosService.fetchCatalog(branchId)
      await offlinePosService.cacheCatalog(tenantId, branchId, current, user?.id)
      setCatalog(current)
      if (showFeedback) setNotice(`Catalog updated for ${current.outlet.name}.`)
      return current
    } catch (error) {
      if (showFeedback) setNotice(`Catalog refresh failed: ${errorMessage(error)}`)
      return null
    }
  }, [branchId, tenantId, user?.id])

  const syncPending = useCallback(async () => {
    if (!navigator.onLine || !tenantId || syncing.current) return
    syncing.current = true
    try {
      const queued = await offlinePosService.getDrafts(tenantId, branchId)
      for (const draft of queued.filter((sale) => sale.status === 'pending')) {
        const syncingDraft = { ...draft, status: 'syncing' as const, conflictMessage: undefined }
        await offlinePosService.saveDraft(syncingDraft)
        setDrafts((current) => current.map((sale) =>
          sale.idempotencyKey === draft.idempotencyKey ? syncingDraft : sale,
        ))
        try {
          const result = await offlinePosService.syncSale(draft)
          const synced = {
            ...syncingDraft,
            status: 'synced' as const,
            serverSaleId: result.id,
            receiptNumber: result.receiptNumber,
          }
          await offlinePosService.saveDraft(synced)
          setDrafts((current) => current.map((sale) =>
            sale.idempotencyKey === draft.idempotencyKey ? synced : sale,
          ))
          setNotice(`Sale ${result.receiptNumber || ''} synced to the server.`)
        } catch (error) {
          const status = getErrorStatus(error)
          const isConflict = status === 400 || status === 403 || status === 404 || status === 409
          const updated = {
            ...syncingDraft,
            status: isConflict ? 'conflict' as const : 'pending' as const,
            conflictMessage: isConflict ? errorMessage(error) : undefined,
          }
          await offlinePosService.saveDraft(updated)
          setDrafts((current) => current.map((sale) =>
            sale.idempotencyKey === draft.idempotencyKey ? updated : sale,
          ))
          if (isConflict) setNotice(`Sale needs review: ${updated.conflictMessage}`)
        }
      }
    } finally {
      syncing.current = false
      await reloadDrafts()
      if (navigator.onLine) await refreshCatalog()
    }
  }, [branchId, refreshCatalog, reloadDrafts, syncing, tenantId])

  const currency = catalog?.currency ?? 'NGN'
  const money = (amount: number) => new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount)
  const cashierName = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || user?.email || 'Cashier'
  const cashierId = user?.id ?? ''
  const subtotal = Object.entries(cart).reduce((total, [productId, quantity]) => {
    const product = catalog?.products.find((item) => item.id === productId)
    return total + Number(product?.sellingPrice ?? 0) * quantity
  }, 0)
  // Mirrors the server's pricing (common/pricing.ts): discount is capped at
  // the subtotal and tax is charged on the discounted amount.
  const roundMoney = (value: number) => Math.round((Number(value) || 0) * 100) / 100
  const discountAmount = roundMoney(Math.min(subtotal, discountMode === 'percent' ? subtotal * (discount / 100) : discount))
  const taxRate = Number(catalog?.taxRate ?? 0)
  const taxAmount = roundMoney(((subtotal - discountAmount) * taxRate) / 100)
  const cartTotal = roundMoney(Math.max(0, subtotal - discountAmount + taxAmount))
  const nextReceiptNumber = () => `POS-${Date.now().toString().slice(-8)}`

  const scanBarcode = useCallback(async () => {
    const input = barcodeInput.trim()
    if (!input || !catalog?.products) return
    const product = catalog.products.find((p) =>
      String(p.barcode).toLowerCase() === input.toLowerCase() ||
      String(p.sku).toLowerCase() === input.toLowerCase(),
    )
    if (!product) {
      setNotice(`Product not found for "${input}".`)
      return
    }
    await adjustCart(product.id, 1)
    setBarcodeInput('')
  }, [barcodeInput, catalog?.products, adjustCart])

  const handleBarcodeKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      void scanBarcode()
    }
  }

  const initializePaystack = useCallback(async () => {
    if (!customerEmail) {
      setNotice('Customer email is required for card payments.')
      return
    }
    if (cartTotal <= 0) {
      setNotice('Cart is empty.')
      return
    }
    try {
      setBusy(true)
      setNotice('')
      const result = await paymentService.initialize({
        amount: cartTotal,
        currency,
        email: customerEmail,
        reference: nextReceiptNumber(),
        metadata: {
          branchId,
          cashierId,
          items: Object.entries(cart).map(([id, qty]) => {
            const product = catalog?.products.find((p) => p.id === id)
            return { name: product?.name ?? id, quantity: qty, price: product?.sellingPrice ?? 0 }
          }),
        },
      })
      if (result?.authorizationUrl) {
        setPaystackPayment({ authorizationUrl: result.authorizationUrl, reference: result.reference })
        setNotice(`Paystack payment initialized for ${money(cartTotal)}. Opening secure checkout…`)
        window.open(result.authorizationUrl, '_blank', 'noopener,noreferrer')
      } else {
        setNotice('Paystack payment initialization failed.')
      }
    } catch (error) {
      setNotice(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }, [cartTotal, currency, customerEmail, branchId, cashierId, catalog?.products, cart])

  const recordCardSale = useCallback(async () => {
    if (!paystackPayment) return
    try {
      setBusy(true)
      setNotice('')
      // The server prices the items, applies tax and verifies the Paystack
      // payment against that total before recording the sale.
      await posService.create({
        items: Object.entries(cart).map(([id, qty]) => ({ productId: id, quantity: qty })),
        discount: discountAmount,
        paymentMethod: 'Paystack card',
        paymentReference: paystackPayment.reference,
        status: 'completed',
        cashierName,
        notes: `Paystack card payment (${paystackPayment.reference})`,
      })
      setCart({})
      setDiscount(0)
      setCouponCode('')
      setGiftCardRef('')
      setCustomerEmail('')
      setPaystackPayment(null)
      setShowReceipt(false)
      await reloadDrafts()
      if (navigator.onLine) await refreshCatalog()
      setNotice(`Card sale recorded for ${money(cartTotal)}.`)
    } catch (error) {
      setNotice(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }, [paystackPayment, cart, discountAmount, cartTotal, cashierName, reloadDrafts, refreshCatalog])

  useEffect(() => {
    let active = true
    loadReceiptBrand().then((brand) => { if (active) setReceiptBrand(brand) }).catch(() => {})
    return () => { active = false }
  }, [])

  const printReceipt = useCallback(() => {
    const brand = receiptBrand ?? { name: branchName || 'Receipt', currency }
    const receipt: ReceiptData = {
      title: 'Sales receipt',
      reference: paystackPayment?.reference || `POS-${Date.now().toString().slice(-8)}`,
      date: new Date().toISOString(),
      customer: customerEmail || 'Walk-in customer',
      cashier: cashierName,
      outlet: catalog?.outlet.name || branchName,
      paymentMethod: paystackPayment ? 'Paystack card' : 'Cash',
      status: 'Preview',
      lines: Object.entries(cart).map(([id, qty]) => {
        const product = catalog?.products.find((p) => p.id === id)
        const price = product?.sellingPrice ?? 0
        return { name: product?.name ?? id, sku: (product as any)?.sku, quantity: qty, unitPrice: price, total: price * qty }
      }),
      subtotal,
      discount: discountAmount,
      tax: taxAmount,
      total: cartTotal,
      currency,
      notes: [couponCode ? `Coupon: ${couponCode}` : '', giftCardRef ? `Gift card: ${giftCardRef}` : ''].filter(Boolean).join(' · ') || undefined,
    }
    const opened = printReceiptDocument(brand, receipt)
    if (!opened) setNotice('Pop-up blocked. Allow pop-ups to print receipts.')
  }, [cart, catalog?.outlet.name, catalog?.products, subtotal, discountAmount, taxAmount, cartTotal, paystackPayment, cashierName, customerEmail, currency, branchName, receiptBrand])

  useEffect(() => {
    if (!tenantId) return
    let active = true
    const loadLocal = async () => {
      if (branchId) {
        try {
          const cached = await offlinePosService.readCatalog(tenantId, branchId)
          if (active && cached) setCatalog(cached)
        } catch (error) {
          if (active) setNotice(errorMessage(error))
        }
      }
      if (active) await reloadDrafts()
      if (active && navigator.onLine) await refreshCatalog()
    }
    void loadLocal()
    return () => { active = false }
  }, [branchId, refreshCatalog, reloadDrafts, tenantId])

  useEffect(() => {
    const handleOnline = () => {
      setOnline(true)
      void refreshCatalog()
      void syncPending()
    }
    const handleOffline = () => setOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [refreshCatalog, syncPending])

  const pendingCount = drafts.filter((sale) => sale.status === 'pending' || sale.status === 'syncing').length
  const conflictCount = drafts.filter((sale) => sale.status === 'conflict').length
  const visibleProducts = (catalog?.products ?? []).filter((product) =>
    `${product.name} ${product.sku} ${product.barcode ?? ''}`.toLowerCase().includes(search.trim().toLowerCase()),
  )
  const outstandingByProduct = drafts
    .filter((sale) => sale.status !== 'synced')
    .flatMap((sale) => sale.items)
    .reduce<Record<string, number>>((total, item) => {
      total[item.productId] = (total[item.productId] ?? 0) + item.quantity
      return total
    }, {})
  function adjustCart(productId: string, delta: number) {
    const product = catalog?.products.find((item) => item.id === productId)
    if (!product) return
    const next = (cart[productId] ?? 0) + delta
    const max = Math.max(0, product.stockQty - (outstandingByProduct[productId] ?? 0))
    if (next > max) {
      setNotice(`Only ${max} units are currently available to queue for ${product.name}.`)
      return
    }
    const result = { ...cart }
    if (next <= 0) delete result[productId]
    else result[productId] = next
    setCart(result)
  }

  async function queueCashSale() {
    if (!tenantId || !branchId || !user?.id || !Object.keys(cart).length || busy) return
    setBusy(true)
    try {
      const draft: OfflineSaleDraft = {
        idempotencyKey: crypto.randomUUID(),
        tenantId,
        branchId,
        branchName: catalog?.outlet.name ?? branchName ?? 'Selected outlet',
        cashierId: user.id,
        paymentMethod: 'cash',
        createdAt: new Date().toISOString(),
        status: 'pending',
        discount: discountAmount,
        couponCode: couponCode || undefined,
        giftCardRef: giftCardRef || undefined,
        items: Object.entries(cart).map(([productId, quantity]) => ({
          productId,
          quantity,
          unitPrice: Number(catalog?.products.find((product) => product.id === productId)?.sellingPrice ?? 0),
        })),
      }
      await offlinePosService.saveDraft(draft)
      setCart({})
      setDiscount(0)
      setCouponCode('')
      setGiftCardRef('')
      await reloadDrafts()
      setNotice('Sale saved on this device and queued. It is not server-saved until its status is Synced.')
      if (navigator.onLine) await syncPending()
    } catch (error) {
      setNotice(`Could not save this sale locally: ${errorMessage(error)}`)
    } finally {
      setBusy(false)
    }
  }


  async function repriceAndRetry(draft: OfflineSaleDraft) {
    if (!navigator.onLine || !tenantId || !branchId) {
      setNotice('Reconnect before reviewing this sale against the current catalog.')
      return
    }
    if (draft.conflictMessage?.toLowerCase().includes('cashier')) {
      setNotice('Sign in as the cashier who recorded this sale before retrying it.')
      return
    }
    const currentCatalog = await refreshCatalog(true)
    if (!currentCatalog) return
    const updatedItems = draft.items.map((line) => {
      const current = currentCatalog.products.find((product) => product.id === line.productId)
      return current ? { ...line, unitPrice: Number(current.sellingPrice), product: current } : { ...line, product: null }
    })
    const unavailable = updatedItems.find((line) => !line.product || line.product.stockQty < line.quantity)
    if (unavailable) {
      const conflict = {
        ...draft,
        conflictMessage: !unavailable.product
          ? 'A product is no longer available at this outlet.'
          : `Current stock is below the queued quantity for ${unavailable.product.name}.`,
      }
      await offlinePosService.saveDraft(conflict)
      await reloadDrafts()
      setNotice(conflict.conflictMessage)
      return
    }
    const total = updatedItems.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0)
    const previousTotal = draft.items.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0)
    if (!(await confirmAction({ title: 'Confirm cash collected', text: `Current catalog total: ${money(total)} (was ${money(previousTotal)}). Confirm this exact cash amount was collected before re-queuing the sale.`, confirmLabel: 'Re-queue sale' }))) return
    const retried: OfflineSaleDraft = {
      ...draft,
      idempotencyKey: crypto.randomUUID(),
      items: updatedItems.map(({ productId, quantity, unitPrice }) => ({ productId, quantity, unitPrice })),
      status: 'pending',
      conflictMessage: undefined,
      serverSaleId: undefined,
      receiptNumber: undefined,
    }
    await offlinePosService.saveDraft(retried)
    await reloadDrafts()
    setNotice('Reviewed sale re-queued. It will show Synced only after the server confirms it.')
    await syncPending()
  }

  return (
    <section className="panel pos-workspace-panel" aria-labelledby="offline-pos-title">
      <div className="panel-heading pos-panel-header">
        <div>
          <h2 id="offline-pos-title">Offline-ready cash POS</h2>
          <p>Ring up sales offline and sync them to the server when the connection returns.</p>
        </div>
        <span className={`status-pill ${online ? 'green' : 'amber'}`}>
          {online ? <Wifi size={13} /> : <WifiOff size={13} />}
          <i />{online ? 'Online' : 'Offline'}
        </span>
      </div>

      <div className="section-tools pos-section-tools">
        <div className="pos-branch-info">
          <strong>{catalog?.outlet.name ?? branchName ?? 'Outlet not selected'}</strong>
          <span className="module-record-count" style={{ marginLeft: 10 }}>
            {catalog?.generatedAt ? `Catalog cached ${new Date(catalog.generatedAt).toLocaleString()}` : 'Catalog will appear once an outlet is selected'}
          </span>
        </div>
        <div className="pos-tools-row">
          <label className="pos-product-search">
            <Search size={15} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search products by name, SKU or barcode"
              placeholder="Search products…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className="pos-barcode-field">
            <input
              type="text"
              className="pos-barcode"
              placeholder="Scan barcode or type SKU…"
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              onKeyDown={handleBarcodeKeyDown}
              disabled={!catalog?.products || busy}
            />
          </div>
          {online && (
            <button type="button" className="outline-button" disabled={busy || !branchId} onClick={() => void refreshCatalog(true)}>
              <RefreshCw size={14} /> Refresh catalog
            </button>
          )}
          {pendingCount > 0 && online && (
            <button type="button" className="primary-button" disabled={busy} onClick={() => void syncPending()}>
              <CloudUpload size={14} /> Sync {pendingCount} queued
            </button>
          )}
        </div>
      </div>

      <div className="pos-columns">
        <div className="pos-product-grid">
          <div className="product-grid-header">
            <div>Product</div>
            <div>Price</div>
            <div>Stock</div>
          </div>
          {visibleProducts.map((product) => (
            <div
              key={product.id}
              className="product-grid-row pos-product-row"
              role="button"
              tabIndex={0}
              title={`Add ${product.name} to cart`}
              data-offline-price={product.sellingPrice}
              data-offline-stock={product.stockQty}
              data-offline-sku={product.sku}
              data-offline-barcode={product.barcode}
              data-offline-name={product.name}
              onClick={() => adjustCart(product.id, 1)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  adjustCart(product.id, 1)
                }
              }}
            >
              <div className="product-name">
                <div className="product-display-name">{product.name}</div>
                <div className="product-sku">{product.sku}</div>
              </div>
              <div className="product-price">{money(product.sellingPrice)}</div>
              <div className="product-stock">{product.stockQty ?? 0} in stock</div>
            </div>
          ))}
          {catalog && visibleProducts.length === 0 && (
            <div className="panel-empty">
              {search ? 'No products match your search.' : 'This outlet has no products yet.'}
            </div>
          )}
        </div>

        <div className="pos-cart">
          <div className="pos-cart-header">
            <div>Cart</div>
            <div className="pos-cart-total">₦{cartTotal.toLocaleString('en-NG')}</div>
          </div>
          {Object.keys(cart).length === 0 ? (
            <>
              <div className="panel-empty">Scan or tap a product to add it to the cart.</div>
              <div className="pos-cart-actions">
                <button type="button" className="paystack-button" disabled>
                  <CreditCard size={14} /> Paystack card — {money(0)}
                </button>
                <button
                  type="button"
                  className="primary-button"
                  style={{ width: '100%', justifyContent: 'center' }}
                  disabled
                >
                  <DollarSign size={14} /> Complete sale (cash)
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="pos-cart-fields">
                <div className="pos-discount-row">
                  <select
                    className="pos-field"
                    value={discountMode}
                    onChange={(e) => setDiscountMode(e.target.value as 'percent' | 'amount')}
                    disabled={busy}
                  >
                    <option value="amount">Discount (₦)</option>
                    <option value="percent">Discount (%)</option>
                  </select>
                  <input
                    type="number"
                    className="pos-field"
                    min={0}
                    step={discountMode === 'amount' ? 1 : 0.01}
                    value={discount}
                    onChange={(e) => setDiscount(Number(e.target.value))}
                    disabled={busy}
                    placeholder="0"
                  />
                </div>
                <div className="pos-coupon-row">
                  <input
                    type="text"
                    className="pos-field"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    disabled={busy}
                    placeholder="Coupon code"
                  />
                </div>
                <div className="pos-giftcard-row">
                  <input
                    type="text"
                    className="pos-field"
                    value={giftCardRef}
                    onChange={(e) => setGiftCardRef(e.target.value.toUpperCase())}
                    disabled={busy}
                    placeholder="Gift card ref"
                  />
                </div>
                <div className="pos-email-row">
                  <input
                    type="email"
                    className="pos-field"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    disabled={busy}
                    placeholder="Customer email (for card payments)"
                  />
                </div>
              </div>

              <div className="pos-cart-items">
                {Object.entries(cart).map(([productId, quantity]) => {
                  const product = catalog?.products.find((product) => product.id === productId)
                  if (!product) return null
                  return (
                    <div key={productId} className="pos-cart-item">
                      <div className="pos-cart-item-name">{product.name}</div>
                      <div className="pos-cart-item-qty">{quantity}</div>
                      <div className="pos-cart-item-price">₦{(product.sellingPrice * quantity).toLocaleString('en-NG')}</div>
                      <div className="pos-cart-item-actions">
                        <button type="button" className="outline-button" onClick={() => void adjustCart(productId, -1)}>-</button>
                        <button type="button" className="outline-button" onClick={() => void adjustCart(productId, 1)}>+</button>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="pos-cart-summary">
                <div className="pos-summary-row">
                  <span>Subtotal</span>
                  <span>₦{subtotal.toLocaleString('en-NG')}</span>
                </div>
                {discount > 0 && (
                  <div className="pos-summary-row discount">
                    <span>Discount ({discountMode === 'percent' ? `${discount}%` : `₦${discount.toLocaleString('en-NG')}`})</span>
                    <span>-₦{discountAmount.toLocaleString('en-NG')}</span>
                  </div>
                )}
                {taxRate > 0 && (
                  <div className="pos-summary-row">
                    <span>Tax ({taxRate}%)</span>
                    <span>₦{taxAmount.toLocaleString('en-NG')}</span>
                  </div>
                )}
                {couponCode && (
                  <div className="pos-summary-row">
                    <span>Coupon</span>
                    <span>{couponCode}</span>
                  </div>
                )}
                {giftCardRef && (
                  <div className="pos-summary-row">
                    <span>Gift card</span>
                    <span>{giftCardRef}</span>
                  </div>
                )}
                <div className="pos-summary-row total">
                  <span>Total</span>
                  <span>₦{cartTotal.toLocaleString('en-NG')}</span>
                </div>
              </div>

              <div className="pos-cart-actions">
                {paystackPayment ? (
                  <button
                    type="button"
                    className="primary-button"
                    style={{ width: '100%', justifyContent: 'center' }}
                    disabled={busy}
                    onClick={() => void recordCardSale()}
                  >
                    <DollarSign size={14} /> Record card sale (₦{cartTotal.toLocaleString('en-NG')})
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="paystack-button"
                      disabled={!Object.keys(cart).length || busy || !customerEmail || cartTotal <= 0 || !canRecord}
                      onClick={() => void initializePaystack()}
                    >
                      <CreditCard size={14} /> Paystack card — ₦{cartTotal.toLocaleString('en-NG')}
                    </button>
                    <button
                      type="button"
                      className="primary-button"
                      style={{ width: '100%', justifyContent: 'center' }}
                      disabled={!Object.keys(cart).length || busy || !canRecord}
                      onClick={() => void queueCashSale()}
                    >
                      <DollarSign size={14} /> Complete sale (cash)
                    </button>
                  </>
                )}
                {Object.keys(cart).length > 0 && (
                  <div className="pos-receipt-toggle">
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => setShowReceipt((v) => !v)}
                    >
                      {showReceipt ? 'Hide' : 'Preview'} receipt
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {showReceipt && Object.keys(cart).length > 0 && (
        <div className="receipt-preview">
          <div className="receipt-preview-header">
            <div>Receipt preview</div>
            <button type="button" className="primary-button" onClick={() => void printReceipt()}>
              <Printer size={14} /> Print receipt
            </button>
          </div>
          <ReceiptSheet brand={receiptBrand ?? { name: branchName || 'Receipt', currency }} receipt={{
            title: 'Sales receipt',
            reference: paystackPayment?.reference || 'PREVIEW',
            date: new Date().toISOString(),
            customer: customerEmail || 'Walk-in customer',
            cashier: cashierName,
            outlet: catalog?.outlet.name || branchName,
            paymentMethod: paystackPayment ? 'Paystack card' : 'Cash',
            status: 'Preview',
            lines: Object.entries(cart).map(([id, qty]) => {
              const product = catalog?.products.find((p) => p.id === id)
              const price = product?.sellingPrice ?? 0
              return { name: product?.name ?? id, sku: (product as any)?.sku, quantity: qty, unitPrice: price, total: price * qty }
            }),
            subtotal,
            discount: discountAmount,
            tax: taxAmount,
            total: cartTotal,
            currency,
            notes: [couponCode ? `Coupon: ${couponCode}` : '', giftCardRef ? `Gift card: ${giftCardRef}` : ''].filter(Boolean).join(' · ') || undefined,
          }} />
        </div>
      )}

      <div className="module-summary-cards pos-queue">
        <article className="kpi-card"><span>Pending sync</span><b>{pendingCount}</b><small>Queued locally, not yet sent to the server</small></article>
        <article className="kpi-card"><span>Conflicts</span><b>{conflictCount}</b><small>Need review before they can sync</small></article>
        <article className="kpi-card"><span>Synced</span><b>{drafts.filter((sale) => sale.status === 'synced').length}</b><small>Confirmed and saved on the server</small></article>
      </div>

      {drafts.length > 0 && (
        <div className="table-scroll">
          <table className="orders-table workspace-data-table">
            <thead><tr><th>TIME</th><th>OUTLET</th><th>ITEMS</th><th>STATUS</th><th>DETAILS / ACTION</th></tr></thead>
            <tbody>
              {drafts.map((draft) => (
                <tr key={draft.idempotencyKey}>
                  <td data-label="Time">{new Date(draft.createdAt).toLocaleString()}</td>
                  <td data-label="Outlet">{draft.branchName}</td>
                  <td data-label="Items">{draft.items.reduce((sum, item) => sum + item.quantity, 0)} · {money(draft.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0))}</td>
                  <td data-label="Status">
                    <span className={`status-pill ${draft.status === 'synced' ? 'green' : draft.status === 'conflict' ? 'amber' : ''}`}>
                      {draft.status === 'synced' ? <CheckCircle2 size={12} /> : draft.status === 'conflict' ? <AlertTriangle size={12} /> : null}
                      <i />{draft.status === 'syncing' ? 'Pending' : draft.status[0].toUpperCase() + draft.status.slice(1)}
                    </span>
                  </td>
                  <td data-label="Details / action">
                    {draft.status === 'synced' ? `Server receipt ${draft.receiptNumber ?? 'saved'}` : (
                      <>
                        <span>{draft.conflictMessage ?? (draft.status === 'conflict' ? 'Catalog, outlet, price, or stock changed.' : 'Not server-saved yet.')}</span>
                        {draft.status === 'conflict' && canRecord && online && (
                          <button type="button" className="outline-button" disabled={busy} onClick={() => void repriceAndRetry(draft)} style={{ marginLeft: 8 }}>
                            Review &amp; retry
                          </button>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {notice && <p role="status" style={{ marginBottom: 0, fontSize: 15 }}>{notice}</p>}
      {confirmDialog}

    </section>
  )
}

export default function WorkspaceModuleView({
  section,
  role,
  config: suppliedConfig,
  readOnly: forcedReadOnly,
  branch,
  tenantId,
  branchId,
}: WorkspaceModuleViewProps) {
  const config = suppliedConfig ?? workspaceModules[section]
  const router = useRouter()
  const authenticatedTenantId = useAuthStore((state) => state.user?.tenantId)
  const tenantSlug = useAuthStore((state) => state.user?.tenantSlug)
  const queryContext = useMemo<ModuleQueryContext>(() => ({
    tenantId: tenantId ?? authenticatedTenantId,
    branchId,
  }), [authenticatedTenantId, branchId, tenantId])
  const [rows, setRows] = useState<ModuleRow[]>([])
    const [plan, setPlan] = useState<any>(null)
  const [planBusy, setPlanBusy] = useState<string | null>(null)
  const [branches, setBranches] = useState<any[]>([])
  const [branchForm, setBranchForm] = useState({ name: '', code: '', address: '', city: '', state: '', phone: '', email: '', isPrimary: false })
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null)
  const [savingBranch, setSavingBranch] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

    async function submitBranch() {
    if (!authenticatedTenantId) return
    if (!branchForm.name.trim()) {
      handleError('Give this outlet a name')
      return
    }
    setSavingBranch('outlets')
    try {
      const payload = {
        name: branchForm.name.trim(),
        code: branchForm.code.trim() || undefined,
        address: branchForm.address.trim() || undefined,
        city: branchForm.city.trim() || undefined,
        state: branchForm.state.trim() || undefined,
        phone: branchForm.phone.trim() || undefined,
        email: branchForm.email.trim() || undefined,
        isPrimary: branchForm.isPrimary,
      }
      if (editingBranchId) {
        await tenantService.updateBranch(editingBranchId, payload)
        handleSuccess('Outlet updated')
      } else {
        await tenantService.createBranch(authenticatedTenantId, payload)
        handleSuccess('Outlet added')
      }
      setBranchForm({ name: '', code: '', address: '', city: '', state: '', phone: '', email: '', isPrimary: false })
      setEditingBranchId(null)
      const [branchList, planResult] = await Promise.all([
        tenantService.branches(authenticatedTenantId ?? '').catch(() => []),
        businessService.plan().catch(() => null),
      ])
      setBranches(Array.isArray(branchList) ? branchList : [])
      if (planResult) setPlan(planResult)
    } catch (error) {
      handleError(error, 'Could not save this outlet')
    } finally {
      setSavingBranch(null)
    }
  }

  function editBranch(branch: any) {
    setEditingBranchId(branch.id)
    setBranchForm({
      name: branch.name || '',
      code: branch.code || '',
      address: branch.address || '',
      city: branch.city || '',
      state: branch.state || '',
      phone: branch.phone || '',
      email: branch.email || '',
      isPrimary: Boolean(branch.isPrimary),
    })
  }

  async function deleteBranch(branch: any) {
    if (!window.confirm(`Remove ${branch.name}? The outlet is removed from your business. Its sales history is kept.`)) return
    setSavingBranch(branch.id)
    try {
      await tenantService.removeBranch(branch.id)
      handleSuccess('Outlet removed')
      const [branchList, planResult] = await Promise.all([
        tenantService.branches(authenticatedTenantId ?? '').catch(() => []),
        businessService.plan().catch(() => null),
      ])
      setBranches(Array.isArray(branchList) ? branchList : [])
      if (planResult) setPlan(planResult)
    } catch (error) {
      handleError(error, 'Could not remove this outlet')
    } finally {
      setSavingBranch(null)
    }
  }
  // Skeleton only for the first load; later refreshes keep the current rows on screen.
  const showSkeleton = isLoading && rows.length === 0
  const [isSaving, setIsSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [actionRow, setActionRow] = useState<ModuleRow | null>(null)
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [formValues, setFormValues] = useState<Record<string, string>>({})
  const [orderCustomers, setOrderCustomers] = useState<Customer[]>([])
  const [orderProducts, setOrderProducts] = useState<Product[]>([])
  const [selectedOrderCustomerId, setSelectedOrderCustomerId] = useState('')
  const [orderProductQuery, setOrderProductQuery] = useState('')
  const [isOrderProductPickerOpen, setIsOrderProductPickerOpen] = useState(false)
  const [orderLines, setOrderLines] = useState<OrderDraftLine[]>([])
  const [isLoadingOrderOptions, setIsLoadingOrderOptions] = useState(false)
  const [orderOptionsError, setOrderOptionsError] = useState('')
  const orderOptionsRequestId = useRef(0)
  const [toast, setToast] = useState('')
  const [dynamicOptions, setDynamicOptions] = useState<{ categories: { value: string; label: string }[]; tenants: { value: string; label: string }[]; products: { value: string; label: string }[]; brands: { value: string; label: string }[]; units: { value: string; label: string }[]; branches: { value: string; label: string }[]; orders: { value: string; label: string }[]; suppliers: { value: string; label: string }[] }>({ categories: [], tenants: [], products: [], brands: [], units: [], branches: [], orders: [], suppliers: [] })
  const [storefrontProducts, setStorefrontProducts] = useState<any[]>([])
  const [publishedProductIds, setPublishedProductIds] = useState<Set<string>>(new Set())
  const [selectedProductIds, setSelectedProductIds] = useState<Set<string>>(new Set())
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [editingSetting, setEditingSetting] = useState<string | null>(null)
  const [settingDraft, setSettingDraft] = useState('')
  const [isSavingSetting, setIsSavingSetting] = useState(false)
  const [isEditingSettings, setIsEditingSettings] = useState(false)
  const [settingsForm, setSettingsForm] = useState<Record<string, string>>(EMPTY_SETTINGS_FORM)
  const [settingsBaseline, setSettingsBaseline] = useState<Record<string, string>>(EMPTY_SETTINGS_FORM)
  const [businessForm, setBusinessForm] = useState<Record<string, string>>(EMPTY_BUSINESS_FORM)
  const [businessBaseline, setBusinessBaseline] = useState<Record<string, string>>(EMPTY_BUSINESS_FORM)
  const [cmsPaymentMethod, setCmsPaymentMethod] = useState('')
  const [cmsDeliveryZone, setCmsDeliveryZone] = useState('')
  const [receiptModal, setReceiptModal] = useState<{ brand: ReceiptBrand; receipt: ReceiptData } | null>(null)
  const [isLoadingReceipt, setIsLoadingReceipt] = useState(false)
  const [walletSummary, setWalletSummary] = useState<{ availableBalance?: number; pendingBalance?: number; currency?: string; withdrawals?: any[] } | null>(null)
  // A selected outlet only means the module cannot be *filtered* by it. Its
  // records and actions are tenant-wide, so they stay writable.
  const readOnly = Boolean(forcedReadOnly ?? role === 'auditor')
  const canRecord = !forcedReadOnly && role !== 'auditor'
  const crud = getModuleCrud(section, queryContext)

  useEffect(() => {
    const needsCategories = config.fields.some((field) => field.optionsSource === 'categories')
    const needsTenants = config.fields.some((field) => field.optionsSource === 'tenants')
    const needsBrands = config.fields.some((field) => field.optionsSource === 'brands')
    const needsUnits = config.fields.some((field) => field.optionsSource === 'units')
    const needsBranches = config.fields.some((field) => field.optionsSource === 'branches')
    const needsOrders = config.fields.some((field) => field.optionsSource === 'orders')
    const needsSuppliers = config.fields.some((field) => field.optionsSource === 'suppliers')
    if (needsCategories) {
      productService.categories().then((result: any) => {
        const list = Array.isArray(result) ? result : Array.isArray(result?.categories) ? result.categories : []
        setDynamicOptions((current) => ({
          ...current,
          categories: list.map((item: any) => ({ value: String(item.id), label: item.name })),
        }))
      }).catch(() => {})
    }
    if (needsTenants) {
      platformAdminService.tenants({ limit: 100 }).then((result: any) => {
        const items = Array.isArray(result?.items) ? result.items : Array.isArray(result) ? result : []
        setDynamicOptions((current) => ({
          ...current,
          tenants: items.map((item: any) => ({ value: String(item.id), label: item.name || item.slug || item.id })),
        }))
      }).catch(() => {})
    }
    if (needsBrands) {
      productService.brands().then((result: any) => {
        const list = Array.isArray(result?.brands) ? result.brands : Array.isArray(result) ? result : []
        setDynamicOptions((current) => ({
          ...current,
          brands: list.map((item: any) => ({ value: String(item.id), label: item.name })),
        }))
      }).catch(() => {})
    }
    if (needsUnits) {
      productService.units().then((result: any) => {
        const list = Array.isArray(result?.units) ? result.units : Array.isArray(result) ? result : []
        setDynamicOptions((current) => ({
          ...current,
          units: list.map((item: any) => ({ value: String(item.id), label: `${item.name}${item.abbreviation ? ` (${item.abbreviation})` : ''}` })),
        }))
      }).catch(() => {})
    }
        if (needsBranches && authenticatedTenantId) {
      tenantService.branches(authenticatedTenantId).then((items: any[]) => {
        setDynamicOptions((current) => ({
          ...current,
          branches: items.filter((item) => item.active !== false).map((item: any) => ({
            value: String(item.id),
            label: item.name,
          })),
        }))
      }).catch(() => {})
    }
    if (needsOrders) {
      orderService.list({ limit: 100 }).then((result: any) => {
        const items = Array.isArray(result) ? result : Array.isArray(result?.items) ? result.items : []
        setDynamicOptions((current) => ({
          ...current,
          orders: items.map((item: any) => ({
            value: String(item.id),
            label: item.orderNumber || item.reference || item.id,
          })),
        }))
      }).catch(() => {})
    }
    if (needsSuppliers) {
      supplierService.list({ limit: 100 }).then((result: any) => {
        const items = Array.isArray(result) ? result : Array.isArray(result?.items) ? result.items : []
        setDynamicOptions((current) => ({
          ...current,
          suppliers: items.map((item: any) => ({
            value: String(item.id),
            label: item.name,
          })),
        }))
      }).catch(() => {})
    }
    if (section === 'online-store') {
      productService.list({ limit: 100 }).then((result: any) => {
        const items = Array.isArray(result) ? result : Array.isArray(result?.products) ? result.products : Array.isArray(result?.items) ? result.items : []
        setDynamicOptions((current) => ({
          ...current,
          products: items.map((item: any) => ({ value: String(item.id), label: item.name || item.sku || item.id })),
        }))
      }).catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, section])



  const refreshRows = useCallback(async () => {
    const data = await fetchModuleRows(section, queryContext)
    setRows(createRows(data))
    setLoadError('')
  }, [queryContext, section])

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setLoadError('')
    if (section === 'settings') {
      // The settings form needs both the settings table and the business data
      // collected at registration (profile, branding and primary outlet).
      Promise.all([
        fetchModuleRows(section, queryContext),
        businessService.onboarding().catch(() => null),
      ])
        .then(([data, onboarding]) => {
          if (cancelled) return
          const nextRows = createRows(data)
          setRows(nextRows)
          const settingsMap = Object.fromEntries(nextRows.map((row) => [row.setting ?? '', row.value ?? '']))
          const result = (onboarding || {}) as any
          const business = result.business || {}
          const profile = result.profile || {}
          const outlet = result.outlet || {}
          const branding = parseObjectValue(business.branding)
          const metadata = parseObjectValue(profile.metadata)
          const taxSettings = parseObjectValue(metadata.taxSettings)
          const receiptSettings = parseObjectValue(metadata.receiptSettings)

          const nextBusiness: Record<string, string> = {
            ...EMPTY_BUSINESS_FORM,
            businessName: business.name || profile.name || '',
            legalName: business.legalName || profile.legalName || '',
            industry: metadata.industry || '',
            description: business.description || profile.description || '',
            email: business.email || profile.email || '',
            phone: business.phone || profile.phone || '',
            address: profile.address || outlet.address || '',
            city: profile.city || outlet.city || '',
            state: profile.state || outlet.state || '',
            country: profile.country || outlet.country || 'Nigeria',
            postalCode: profile.postalCode || outlet.postalCode || '',
            logoUrl: business.logoUrl || profile.logoUrl || settingsMap.logoUrl || '',
            coverImageUrl: business.coverImageUrl || profile.coverImageUrl || '',
            primaryColor: branding.primaryColor || '#6642c2',
            taxId: taxSettings.taxId || '',
            outletName: outlet.name || 'Main outlet',
            outletCode: outlet.code || 'MAIN',
          }
          const savedTaxRate = Number(settingsMap.taxRate)
          const profileTaxRate = Number(taxSettings.taxRate)
          const nextSettings: Record<string, string> = {
            currency: 'NGN',
            taxRate: Number.isFinite(savedTaxRate) && savedTaxRate > 0
              ? String(savedTaxRate)
              : String(Number.isFinite(profileTaxRate) ? profileTaxRate : 0),
            receiptTemplate: settingsMap.receiptTemplate || '',
            timezone: settingsMap.timezone || profile.timezone || outlet.timezone || 'Africa/Lagos',
            language: 'en',
            receiptFooter: settingsMap.receiptFooter || receiptSettings.footer || '',
          }
          setBusinessForm(nextBusiness)
          setBusinessBaseline(nextBusiness)
          setSettingsForm(nextSettings)
          setSettingsBaseline(nextSettings)
          setIsEditingSettings(false)
        })
        .catch((error: unknown) => {
          if (!cancelled) {
            setRows([])
            setLoadError(errorMessage(error))
          }
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false)
        })
      return () => { cancelled = true }
    }
    if (section === 'subscriptions') {
      businessService.plan().then((result) => {
        if (!cancelled) setPlan(result)
      }).catch(() => {
        if (!cancelled) setPlan(null)
      }).finally(() => {
        if (!cancelled) setIsLoading(false)
      })
      return () => { cancelled = true }
    }
    if (section === 'outlets') {
      Promise.all([
        tenantService.branches(authenticatedTenantId ?? '').catch(() => []),
        businessService.plan().catch(() => null),
      ])
        .then(([branchList, planResult]) => {
          if (cancelled) return
          setBranches(Array.isArray(branchList) ? branchList : [])
          if (planResult) setPlan(planResult)
        })
        .catch(() => {
          if (!cancelled) setBranches([])
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false)
        })
      return () => { cancelled = true }
    }
    fetchModuleRows(section, queryContext)
      .then((data) => {
        if (!cancelled) setRows(createRows(data))
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setRows([])
          setLoadError(errorMessage(error))
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => { cancelled = true }
  }, [queryContext, section])

  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(() => setToast(''), 3500)
    return () => window.clearTimeout(timeout)
  }, [toast])

  const visibleRows = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return rows
    return rows.filter((row) =>
      config.columns.some((column) => row[column.key]?.toLowerCase().includes(query)),
    )
     }, [config.columns, rows, search])
  const cfg = config
  const chartColumn = cfg.columns.find((column: any) =>
    /status|condition|visibility|sync/i.test(`${column.key} ${column.label}`),
  ) ?? cfg.columns[0]
  const chartData = useMemo(() => {
    if (!chartColumn) return []
    const groups = new Map<string, number>()
    rows.forEach((row) => {
      const label = row[chartColumn.key]?.trim() || 'Unspecified'
      groups.set(label, (groups.get(label) ?? 0) + 1)
    })
    return [...groups.entries()].map(([label, count]) => ({ label, count })).slice(0, 6)
  }, [chartColumn, rows])
  const attentionCount = chartColumn
    ? rows.filter((row) => /low|out|pending|awaiting|overdue|damaged|expired|failed|draft|new|processing/i.test(row[chartColumn.key] ?? '')).length
    : 0
  const matchingOrderProducts = useMemo(() => {
    const query = orderProductQuery.trim().toLowerCase()
    return orderProducts
      .filter((product) => !query || [product.name, product.sku, product.barcode]
        .some((value) => value?.toLowerCase().includes(query)))
      .slice(0, 8)
  }, [orderProductQuery, orderProducts])
  const orderSubtotal = useMemo(
    () => orderLines.reduce((sum, line) => sum + Number(line.product.sellingPrice ?? 0) * line.quantity, 0),
    [orderLines],
  )

  function toggleRowMenu(event: MouseEvent<HTMLButtonElement>, rowId: string, itemCount: number) {
    if (openMenuId === rowId) {
      setOpenMenuId(null)
      return
    }

    const bounds = event.currentTarget.getBoundingClientRect()
    const menuWidth = 145
    const menuHeight = itemCount * 32 + 8
    const top = bounds.bottom + menuHeight <= window.innerHeight - 8
      ? bounds.bottom + 4
      : Math.max(8, bounds.top - menuHeight - 4)
    const left = Math.max(8, Math.min(bounds.right - menuWidth, window.innerWidth - menuWidth - 8))
    setMenuPosition({ top, left })
    setOpenMenuId(rowId)
  }

  function openCreateDialog() {
    setFormValues({
      ...createFormValues(getCrudFormFields(config, section, 'create')),
      ...(section === 'products' ? { activity: 'Active' } : {}),
    })
    setDialog({ kind: 'create' })
    if (section === 'orders') {
      setOrderCustomers([])
      setOrderProducts([])
      setSelectedOrderCustomerId('')
      setOrderProductQuery('')
      setIsOrderProductPickerOpen(false)
      setOrderLines([])
      setOrderOptionsError('')
      setIsLoadingOrderOptions(true)
      const requestId = ++orderOptionsRequestId.current
      void Promise.all([
        customerService.list({ limit: 100, status: 'active', branchId: queryContext.branchId }),
        productService.list({ limit: 100, branchId: queryContext.branchId, tenantId: queryContext.tenantId, onlyActive: true }),
      ])
        .then(([customerResult, productResult]) => {
          if (requestId !== orderOptionsRequestId.current) return
          const customers = recordsFromResult<Customer>(customerResult, ['items', 'customers'])
          const products = recordsFromResult<Product>(productResult, ['products', 'items'])
          setOrderCustomers(customers.filter((customer) => !customer.status || customer.status.toLowerCase() === 'active'))
          setOrderProducts(products.filter(isActiveOrderProduct))
        })
        .catch((error: unknown) => {
          if (requestId === orderOptionsRequestId.current) setOrderOptionsError(errorMessage(error))
        })
        .finally(() => {
          if (requestId === orderOptionsRequestId.current) setIsLoadingOrderOptions(false)
        })
    }
  }

  function addOrderProduct(product: Product) {
    setOrderLines((current) => {
      const existing = current.find((line) => line.product.id === product.id)
      if (existing) {
        return current.map((line) => line.product.id === product.id
          ? { ...line, quantity: line.quantity + 1 }
          : line)
      }
      return [...current, { product, quantity: 1 }]
    })
    setOrderProductQuery('')
    setIsOrderProductPickerOpen(false)
  }

  function updateOrderLineQuantity(productId: string, quantity: number) {
    if (!Number.isInteger(quantity) || quantity < 1) return
    setOrderLines((current) => current.map((line) => line.product.id === productId
      ? { ...line, quantity }
      : line))
  }

  function openActionDialog(action: string) {
    const fields = getActionFormFields(config, section, action, false)
    setFormValues(createFormValues(fields))
    setDialog({ kind: 'action', action })
    if (section === 'online-store' && action === 'Configure storefront') {
      void onlineStoreService.config().then((cfg) => {
        if (!cfg) return
        const cms = cfg.cms && typeof cfg.cms === 'object' ? cfg.cms : {}
        const socialLinks = cms.socialLinks && typeof cms.socialLinks === 'object' ? cms.socialLinks : {}
        const paymentMethods = Array.isArray(cfg.paymentMethods) ? cfg.paymentMethods : []
        setCmsPaymentMethod(String(paymentMethods[0] || ''))
        const deliveryZones = Array.isArray(cfg.deliveryZones) ? cfg.deliveryZones : []
        setCmsDeliveryZone(String(deliveryZones[0]?.id || deliveryZones[0]?.name || ''))
        setFormValues((current) => ({
          ...current,
          storeName: cfg.storeName ?? current.storeName,
          heroTitle: cfg.heroTitle ?? current.heroTitle,
          description: cfg.description ?? current.description,
          eyebrow: cms.eyebrow ?? current.eyebrow,
          announcement: cms.announcement ?? current.announcement,
          themeColor: cfg.themeColor ?? current.themeColor,
          accentColor: cfg.accentColor ?? cfg.themeColor ?? current.accentColor,
          fontFamily: cfg.fontFamily ?? current.fontFamily,
          logoUrl: cfg.logoUrl ?? current.logoUrl,
          coverImageUrl: cfg.coverImageUrl ?? current.coverImageUrl,
          domain: cfg.domain ?? current.domain,
          fulfilmentBranchId: cfg.fulfilmentBranchId ?? current.fulfilmentBranchId,
          currency: cfg.currency ?? current.currency,
          paymentMethods: Array.isArray(cfg.paymentMethods)
            ? JSON.stringify(cfg.paymentMethods, null, 2)
            : (current.paymentMethods || ''),
          deliveryZones: Array.isArray(cfg.deliveryZones)
            ? JSON.stringify(cfg.deliveryZones, null, 2)
            : (current.deliveryZones || ''),
          featuredLabel: cms.featuredLabel ?? current.featuredLabel,
          footerText: cms.footerText ?? current.footerText,
          instagram: socialLinks.instagram ?? current.instagram,
          facebook: socialLinks.facebook ?? current.facebook,
          tiktok: socialLinks.tiktok ?? current.tiktok,
          status: cfg.status ?? current.status,
        }))
      }).catch(() => {})
      void productService.list({ limit: 100 }).then((result: any) => {
        const items = Array.isArray(result) ? result : Array.isArray(result?.products) ? result.products : Array.isArray(result?.items) ? result.items : []
        setStorefrontProducts(items)
      }).catch(() => {})
      void onlineStoreService.list({ limit: 100 }).then((result: any) => {
        const items = Array.isArray(result) ? result : Array.isArray(result?.items) ? result.items : Array.isArray(result?.products) ? result.products : []
        const ids = new Set<string>(items.map((item: any) => String(item.productId)))
        setPublishedProductIds(ids)
        setSelectedProductIds(new Set(ids))
      }).catch(() => {})
    }
  }

  function openRowAction(action: string, row: ModuleRow) {
    setOpenMenuId(null)
    setFormValues(createFormValues(getActionFormFields(config, section, action, true), row))
    setDialog({ kind: 'action', action, row })
  }

  async function openRowReceipt(action: string, row: ModuleRow) {
    setOpenMenuId(null)
    setActionRow(null)
    setIsLoadingReceipt(true)
    try {
      const result = await executeModuleAction(section, action, row, {}, queryContext)
      const brand = await loadReceiptBrand()
      const fallbackOutlet = branch || brand.outletName || ''
      const receipt = section === 'orders'
        ? receiptFromOrder(result, fallbackOutlet)
        : receiptFromSale(result, fallbackOutlet)
      setReceiptModal({ brand, receipt })
    } catch (error) {
      setToast(errorMessage(error))
    } finally {
      setIsLoadingReceipt(false)
    }
  }

  function openRowDialog(kind: 'view' | 'edit' | 'delete', row: ModuleRow) {
    setOpenMenuId(null)
    if (kind === 'edit') setFormValues(createFormValues(getCrudFormFields(config, section, 'edit'), row))
    setDialog({ kind, row })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!dialog || isSaving) return
    setIsSaving(true)

    try {
      if (dialog.kind === 'create') {
        if (section === 'orders') {
          if (isLoadingOrderOptions) throw new Error('Wait for the customer and product lists to finish loading.')
          if (orderOptionsError) throw new Error(orderOptionsError)
          if (!orderLines.length) throw new Error('Add at least one product to the order.')
          const customer = orderCustomers.find((item) => item.id === selectedOrderCustomerId)
          const created = await orderService.create({
            customerId: customer?.id,
            customerName: customer ? customerName(customer) : 'Walk-in customer',
            channel: formValues.channel,
            branchId: queryContext.branchId,
            items: orderLines.map(({ product, quantity }) => ({ productId: product.id, quantity })),
          })
          // Go straight to the POS so the cashier can take payment without hunting for the order.
          if (created?.id && !String((created as any).paymentStatus || '').toLowerCase().startsWith('paid')) {
            const url = new URL(window.location.href)
            url.pathname = url.pathname.replace(/\/orders\/?$/, '/pos')
            url.searchParams.set('checkout', created.id)
            setDialog(null)
            router.push(`${url.pathname}${url.search}`)
            return
          }
        } else {
          if (!crud?.create) throw new Error('Creating records is not supported by this module API.')
          await crud.create(formValues)
        }
        await refreshRows()
        setToast(`${config.title} record created.`)
      } else if (dialog.kind === 'edit') {
        if (!crud?.update || !dialog.row._backendId) {
          throw new Error('Updating this record is not supported by its API.')
        }
        await crud.update(dialog.row._backendId, formValues)
        await refreshRows()
        setToast(`${config.title} record updated.`)
      } else if (dialog.kind === 'action') {
        if (dialog.action.toLowerCase().includes('export')) {
          downloadCsv(config, visibleRows)
          setToast(`${config.title} exported as CSV.`)
        } else {
          const globalAction = ['Configure storefront', 'Add delivery zone', 'Run report', 'Create category']
          if (!dialog.row && !globalAction.includes(dialog.action) && !(config.actions ?? []).includes(dialog.action)) {
            throw new Error(`Select a record before running ${dialog.action.toLowerCase()}.`)
          }
          const result = await executeModuleAction(section, dialog.action, dialog.row, formValues, queryContext)
          const isReceiptAction = (section === 'orders' && (dialog.action === 'View receipt' || dialog.action === 'Download receipt')) || (section === 'pos' && dialog.action === 'View receipt')
          if (isReceiptAction && result) {
            const brand = await loadReceiptBrand()
            const fallbackOutlet = branch || brand.outletName || ''
            const receipt = section === 'orders'
              ? receiptFromOrder(result, fallbackOutlet)
              : receiptFromSale(result, fallbackOutlet)
            setReceiptModal({ brand, receipt })
            setDialog(null)
            setIsSaving(false)
            return
          }
          if (section === 'online-store' && dialog.action === 'Configure storefront') {
            const toPublish = [...selectedProductIds].filter((id) => !publishedProductIds.has(id))
            const toUnpublish = [...publishedProductIds].filter((id) => !selectedProductIds.has(id))
            for (const id of toPublish) {
              const product = storefrontProducts.find((item: any) => String(item.id) === id)
              await onlineStoreService.publish({ productId: id, onlinePrice: Number(product?.sellingPrice ?? product?.price ?? 0), isVisible: true, isPurchasable: true })
            }
            for (const id of toUnpublish) {
              await onlineStoreService.unpublish({ productId: id })
            }
            setPublishedProductIds(new Set(selectedProductIds))
          }
          if (result !== undefined) {
            if (section === 'finance' && dialog.action === 'View wallet' && result && typeof result === 'object') {
              setWalletSummary(result as { availableBalance?: number; pendingBalance?: number; currency?: string; withdrawals?: any[] })
              setToast('Wallet details loaded.')
            } else if (result && typeof result === 'object' && 'qrDataUrl' in result && typeof (result as { qrDataUrl?: unknown }).qrDataUrl === 'string') {
              const qr = result as { qrDataUrl: string; payload: string }
              const anchor = document.createElement('a')
              anchor.href = qr.qrDataUrl
              anchor.download = `product-qr-${qr.payload.replace(/[^a-zA-Z0-9]+/g, '-')}.png`
              anchor.click()
            } else if (result && typeof result === 'object' && 'imported' in result) {
              const created = (result as { created?: { categories?: number; brands?: number } }).created
              const extras = [created?.categories ? `${created.categories} new categor${created.categories === 1 ? 'y' : 'ies'}` : '', created?.brands ? `${created.brands} new brand${created.brands === 1 ? '' : 's'}` : ''].filter(Boolean).join(', ')
              await refreshRows()
              setToast(`Imported ${(result as { imported: number }).imported} products${extras ? ` (${extras})` : ''}.`)
              setDialog(null)
              return
            } else {
              downloadJson(`${config.title}-${dialog.action}`, result)
            }
          }
          await refreshRows()
          setToast(`${dialog.action} completed.`)
        }
      }
      setDialog(null)
    } catch (error) {
      setToast(errorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  async function handleDelete() {
    if (dialog?.kind !== 'delete' || isSaving) return
    if (!crud?.remove || !dialog.row._backendId) {
      setToast('Deleting this record is not supported by its API.')
      return
    }
    setIsSaving(true)
    try {
      await crud.remove(dialog.row._backendId)
      await refreshRows()
      setToast(`${config.title} record deleted.`)
      setDialog(null)
    } catch (error) {
      setToast(errorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  async function handleSaveSettings() {
    if (isSavingSetting) return
    const taxRateValue = Number(settingsForm.taxRate || '0')
    if (!Number.isFinite(taxRateValue) || taxRateValue < 0 || taxRateValue > 100) {
      setToast('Tax rate must be between 0 and 100.')
      return
    }
    if (businessForm.businessName.trim().length < 2) {
      setToast('Enter your business name.')
      return
    }
    setIsSavingSetting(true)
    try {
      const settingsPayload: Record<string, string> = {
        currency: 'NGN',
        taxRate: String(taxRateValue),
        receiptTemplate: settingsForm.receiptTemplate || '',
        logoUrl: businessForm.logoUrl || '',
        timezone: settingsForm.timezone || 'Africa/Lagos',
        language: 'en',
        receiptFooter: settingsForm.receiptFooter || '',
      }
      await executeModuleAction(section, 'Save settings', undefined, settingsPayload, queryContext)
      await businessService.completeOnboarding({
        businessName: businessForm.businessName.trim(),
        legalName: businessForm.legalName.trim(),
        description: businessForm.description.trim(),
        industry: businessForm.industry,
        email: businessForm.email.trim() || undefined,
        phone: businessForm.phone.trim(),
        address: businessForm.address.trim(),
        city: businessForm.city.trim(),
        state: businessForm.state.trim(),
        country: businessForm.country.trim() || 'Nigeria',
        postalCode: businessForm.postalCode.trim(),
        timezone: settingsPayload.timezone,
        logoUrl: businessForm.logoUrl || '',
        coverImageUrl: businessForm.coverImageUrl || '',
        primaryColor: /^#[0-9a-fA-F]{6}$/.test(businessForm.primaryColor || '') ? businessForm.primaryColor : '#6642c2',
        currency: 'NGN',
        taxRate: taxRateValue,
        taxId: businessForm.taxId.trim(),
        receiptFooter: settingsPayload.receiptFooter,
        outletName: businessForm.outletName.trim() || 'Main outlet',
        outletCode: businessForm.outletCode.trim() || 'MAIN',
      })
      await refreshRows()
      setBusinessBaseline(businessForm)
      setSettingsBaseline(settingsForm)
      setIsEditingSettings(false)
      setToast('Settings saved.')
    } catch (error) {
      setToast(errorMessage(error))
    } finally {
      setIsSavingSetting(false)
    }
  }

  function handleCancelSettings() {
    if (isSavingSetting) return
    setBusinessForm(businessBaseline)
    setSettingsForm(settingsBaseline)
    setIsEditingSettings(false)
  }

  async function handleImageUpload(event: ChangeEvent<HTMLInputElement>, target: 'logo' | 'cover') {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setToast('Choose an image file.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setToast('Images must be 5 MB or smaller.')
      return
    }
    setIsUploadingImage(true)
    try {
      const data = new FormData()
      data.append('file', file)
      const uploaded = await storageService.upload(data)
      const field = target === 'logo' ? 'logoUrl' : 'coverImageUrl'
      setBusinessForm((current) => ({ ...current, [field]: uploaded.url }))
      setToast(`${target === 'logo' ? 'Logo' : 'Cover image'} uploaded. Save changes to apply it.`)
    } catch (error) {
      setToast(errorMessage(error))
    } finally {
      setIsUploadingImage(false)
    }
  }

  function rowActionsFor(row: ModuleRow): string[] {
    return (config.rowActions ?? []).filter((action) =>
      isModuleActionSupported(section, action)
      && !(section === 'settings' && action === 'Edit setting'
        && !['currency', 'taxRate', 'receiptTemplate', 'logoUrl', 'timezone', 'language', 'receiptFooter'].includes(row.setting)),
    )
  }

  const activeDialogTitle = dialog?.kind === 'create'
    ? config.createLabel
    : dialog?.kind === 'edit'
      ? `Edit ${config.title.toLowerCase()}`
      : dialog?.kind === 'view'
        ? `${config.title} details`
        : dialog?.kind === 'delete'
          ? `Delete ${config.title.toLowerCase()} record?`
          : dialog?.kind === 'action'
            ? dialog.action
            : ''
  const eyebrow = role ? `${role.replace(/_/g, ' ').toUpperCase()} WORKSPACE` : 'PLATFORM ADMINISTRATION'
  const isExportDialog = dialog?.kind === 'action' && dialog.action.toLowerCase().includes('export')

  return (
    <>
      <div className="workspace-module-heading">
        <div>
          <div className="eyebrow">{eyebrow}</div>
          <h1>{config.title}</h1>
          <p>{config.description}</p>
        </div>
        <div className="workspace-module-actions">
          {!readOnly && section !== 'pos' && config.actions
            .filter((action) => !(section === 'pos' && action === 'Cash drawer reconciliation' && branchId))
            .map((action) => (
            <button className="outline-button" type="button" key={action} onClick={() => openActionDialog(action)}>
              {action}
            </button>
          ))}
          {!readOnly && section !== 'pos' && crud?.create && (
            <button className="primary-button" type="button" onClick={openCreateDialog}>
              <Plus size={15} /> {config.createLabel}
            </button>
          )}
        </div>
      </div>

      {section === 'pos' && canRecord && (
        <div className="pos-screen">
          <OrderPosWorkspace branchId={branchId} branchName={branch} canRecord={canRecord} />
          <OfflinePosWorkspace
            tenantId={authenticatedTenantId}
            branchId={branchId}
            branchName={branch}
            canRecord={canRecord}
          />
        </div>
      )}

      {section === 'finance' && (
        <WalletPanel canWithdraw={role === 'business_owner' || role === 'accountant'} />
      )}
      {section === 'marketplace' && <MarketplaceWebhooksPanel canManage={role === 'business_owner' || role === 'branch_manager'} />}
      {section === 'online-store' && <StoreDomainPanel canManage={role === 'business_owner'} />}
      {section === 'reports' && <FinancialStatementsPanel canView={['business_owner', 'accountant', 'auditor'].includes(String(role))} />}

      {loadError && <p className="module-error" role="alert">Could not load these records: {loadError}</p>}


      {section === 'subscriptions' ? (
        <section className="panel workspace-module-panel settings-form-panel">
          <div className="panel-heading settings-panel-head">
            <div>
              <h2>Subscriptions &amp; invoices</h2>
              <p>Review your subscription invoices and subscribe to a plan.</p>
            </div>
          </div>
          {showSkeleton ? (
            <p className="module-empty-state">Loading subscription details…</p>
          ) : (
            <div className="settings-sections">
              <section className="settings-section">
                <header className="settings-section-header">
                  <span className="settings-section-icon"><CreditCard size={16} /></span>
                  <div><h3>Current plan</h3><p>{plan ? `${plan.current.name}${plan.subscription.trial ? ' (trial)' : ''}` : '—'}</p></div>
                </header>
                {plan && (
                  <div className="plan-grid">
                    {plan.catalogue.map((option: any) => (
                      <article className={`plan-card${option.name === plan.current.name ? ' current' : ''}`} key={option.name}>
                        <h3>{option.name}</h3>
                        <div className="plan-price">
                          {option.price === null ? 'Custom' : `₦${option.price.toLocaleString()}`}
                          {option.price !== null ? <small> / {option.cycleDays} days</small> : null}
                        </div>
                        <ul>
                          <li>{option.limits.branches} outlets</li>
                          <li>{option.limits.users} team members</li>
                        </ul>
                        {option.name === plan.current.name ? (
                          <button className="outline-button" type="button" disabled>Current plan</button>
                        ) : (
                          <button
                            className="button-primary"
                            type="button"
                                                        onClick={async () => {
                              if (option.price === null) {
                                window.location.assign('mailto:sales@kontorol.com?subject=Enterprise%20plan')
                                return
                              }
                              const isPaid = Boolean(plan?.current?.price && plan.current.price > 0)
                              const message = isPaid
                                ? `Subscribe to ${option.name}?\n\nYour current ${plan.current.name} plan will be cancelled and will not be refunded. You will be redirected to Paystack to complete payment.`
                                : `Subscribe to ${option.name}?\n\nYou will be redirected to Paystack to complete payment.`
                              const confirmed = window.confirm(message)
                              if (!confirmed) return
                              setPlanBusy(option.name)
                              try {
                                const result: any = await businessService.changePlan(option.name)
                                if (result?.requiresPayment && result?.checkout?.authorizationUrl) {
                                  window.location.assign(result.checkout.authorizationUrl)
                                  return
                                }
                                setPlan(result)
                                handleSuccess(`Your business is now on the ${option.name} plan`)
                              } catch (error) {
                                handleError(error, 'Could not change your plan')
                              } finally {
                                setPlanBusy(null)
                              }
                            }}
                                                    >
                            {planBusy === option.name
                              ? 'Opening checkout…'
                              : option.price === null
                                ? 'Contact sales'
                                : option.price > 0
                                  ? `Upgrade to ${option.name}`
                                  : `Switch to ${option.name}`}
                          </button>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>
              <section className="settings-section">
                <header className="settings-section-header">
                  <span className="settings-section-icon"><Receipt size={16} /></span>
                  <div><h3>Invoices</h3><p>Your recent subscription invoices.</p></div>
                </header>
                <div className="table-scroll">
                  <table className="orders-table workspace-data-table">
                    <thead>
                      <tr><th>Invoice</th><th>Plan</th><th>Amount</th><th>Status</th><th>Date</th></tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>INV-001</td>
                        <td>{plan?.current?.name || 'Starter'}</td>
                        <td>₦{plan?.current?.price?.toLocaleString() || '0'}</td>
                        <td>Active</td>
                        <td>{new Date().toLocaleDateString()}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </section>

      ) : section === 'outlets' ? (
        <section className="panel workspace-module-panel settings-form-panel" style={{ background: 'transparent' }}>
          <div className="panel-heading settings-panel-head" style={{ background: 'transparent' }}>
            <div>
              <h2>Outlets &amp; branches</h2>
              <p>Each outlet has its own sales, stock and staff. Your plan allows {plan?.limits.branches ? (plan.limits.branches === null ? 'Unlimited' : String(plan.limits.branches)) : '—'} outlets.</p>
            </div>
          </div>
          {showSkeleton ? (
            <p className="module-empty-state">Loading outlets…</p>
          ) : (
            <div className="settings-sections">
              <section className="settings-section">
                <div className="outlet-list">
                  {branches.length === 0 ? (
                    <p className="account-empty">No outlets yet — add your first one below.</p>
                  ) : (
                    branches.map((branch: any) => (
                      <div className="outlet-row" key={branch.id}>
                        <div className="outlet-meta">
                          <b>{branch.name}</b>
                          <small>{[branch.address, branch.city, branch.state].filter(Boolean).join(', ') || 'No address yet'}</small>
                          <small>{[branch.phone, branch.email].filter(Boolean).join(' · ') || 'No contact details'}</small>
                        </div>
                        {branch.isPrimary ? <span className="outlet-tag">PRIMARY</span> : null}
                        <button className="outline-button" type="button" onClick={() => editBranch(branch)}>Edit</button>
                        <button className="session-revoke" type="button" aria-label={`Remove ${branch.name}`} onClick={() => deleteBranch(branch)} disabled={savingBranch === branch.id || branches.length <= 1} title={branches.length <= 1 ? 'A business must keep at least one outlet' : undefined}><Trash2 size={14} /></button>
                      </div>
                    ))
                  )}
                </div>
              </section>
              <section className="settings-section">
                <h3>{editingBranchId ? 'Edit outlet' : 'Add an outlet'}</h3>
                <div className="settings-form">
                  <OutletField label="Outlet name">
                    <input value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} />
                  </OutletField>
                  <OutletField label="Outlet code">
                    <input value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })} placeholder="e.g. LEK-01" />
                  </OutletField>
                  <OutletField label="Street address">
                    <input value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} />
                  </OutletField>
                  <OutletField label="City">
                    <input value={branchForm.city} onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })} />
                  </OutletField>
                  <OutletField label="State">
                    <input value={branchForm.state} onChange={(e) => setBranchForm({ ...branchForm, state: e.target.value })} />
                  </OutletField>
                  <OutletField label="Phone">
                    <input value={branchForm.phone} onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })} />
                  </OutletField>
                  <OutletField label="Email">
                    <input type="email" value={branchForm.email} onChange={(e) => setBranchForm({ ...branchForm, email: e.target.value })} />
                  </OutletField>
                  <label className="wide" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <input type="checkbox" style={{ width: 16, height: 16 }} checked={branchForm.isPrimary} onChange={(e) => setBranchForm({ ...branchForm, isPrimary: e.target.checked })} />
                    Make this the primary outlet
                  </label>
                </div>
                <div className="settings-actions">
                  <button type="button" className="primary-button" onClick={() => void submitBranch()} disabled={savingBranch !== null}>
                    {savingBranch ? 'Saving…' : editingBranchId ? 'Save outlet' : 'Add outlet'}
                  </button>
                  {editingBranchId ? (
                    <button type="button" className="outline-button" onClick={() => { setEditingBranchId(null); setBranchForm({ name: '', code: '', address: '', city: '', state: '', phone: '', email: '', isPrimary: false }) }}>Cancel</button>
                  ) : null}
                </div>
              </section>
            </div>
          )}
        </section>
      ) : section === 'settings' ? (
        <section className="panel workspace-module-panel settings-form-panel">
          <div className="panel-heading settings-panel-head">
            <div>
              <h2>Business settings</h2>
              <p>Your business details, brand, tax and receipts. Edit once and save all changes together.</p>
            </div>
            {!readOnly && (
              <div className="settings-panel-actions">
                {isEditingSettings ? (
                  <>
                    <button type="button" className="outline-button" disabled={isSavingSetting} onClick={handleCancelSettings}>Cancel</button>
                    <button type="button" className="primary-button" disabled={isSavingSetting || isUploadingImage} onClick={() => void handleSaveSettings()}>
                      {isSavingSetting ? 'Saving…' : 'Save changes'}
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="outline-button"
                    disabled={showSkeleton || isUploadingImage}
                    onClick={() => setIsEditingSettings(true)}
                  >
                    <Pencil size={14} /> Edit
                  </button>
                )}
              </div>
            )}
          </div>
          {showSkeleton ? (
            <p className="module-empty-state">Loading settings…</p>
          ) : (
            <div className="settings-sections">
              <section className="settings-section">
                <header className="settings-section-header">
                  <span className="settings-section-icon"><Building2 size={16} /></span>
                  <div><h3>Business information</h3><p>Details from your registration. They appear on receipts, invoices and your storefront.</p></div>
                </header>
                <div className="settings-form-grid">
                  {BUSINESS_INFO_FIELDS.map((field) => (
                    <SettingsField key={field.key} label={field.label} wide={field.wide}>
                      {!isEditingSettings ? (
                        <strong className="settings-form-value settings-pre-line">{businessForm[field.key] || '—'}</strong>
                      ) : field.textarea ? (
                        <textarea
                          rows={3}
                          value={businessForm[field.key] ?? ''}
                          onChange={(event) => setBusinessForm((current) => ({ ...current, [field.key]: event.target.value }))}
                        />
                      ) : field.options ? (
                        <select
                          value={businessForm[field.key] ?? ''}
                          onChange={(event) => setBusinessForm((current) => ({ ...current, [field.key]: event.target.value }))}
                        >
                          <option value="">Select an industry</option>
                          {field.options.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      ) : (
                        <input
                          type={field.type || 'text'}
                          value={businessForm[field.key] ?? ''}
                          onChange={(event) => setBusinessForm((current) => ({ ...current, [field.key]: event.target.value }))}
                        />
                      )}
                    </SettingsField>
                  ))}
                </div>
              </section>

              <section className="settings-section">
                <header className="settings-section-header">
                  <span className="settings-section-icon"><Palette size={16} /></span>
                  <div><h3>Branding</h3><p>Your logo, cover image and brand colour.</p></div>
                </header>
                <div className="settings-brand-grid">
                  <div className="settings-upload-card">
                    <div className="settings-logo-preview">
                      {businessForm.logoUrl ? <img src={businessForm.logoUrl} alt="Business logo preview" /> : <span>No logo</span>}
                    </div>
                    <div className="settings-upload-meta">
                      <strong>Business logo</strong>
                      <p className="settings-helper">Shown on receipts, invoices and your storefront. PNG, JPG or WebP, up to 5 MB.</p>
                      {isEditingSettings && (
                        <label className="outline-button settings-upload-button">
                          <Upload size={14} /> {isUploadingImage ? 'Uploading…' : 'Upload logo'}
                          <input type="file" accept="image/*" disabled={isUploadingImage || isSavingSetting} onChange={(event) => void handleImageUpload(event, 'logo')} />
                        </label>
                      )}
                    </div>
                  </div>
                  <div className="settings-upload-card">
                    <div className="settings-logo-preview settings-cover-preview">
                      {businessForm.coverImageUrl ? <img src={businessForm.coverImageUrl} alt="Business cover preview" /> : <span>No cover</span>}
                    </div>
                    <div className="settings-upload-meta">
                      <strong>Cover image</strong>
                      <p className="settings-helper">Shown at the top of your online storefront.</p>
                      {isEditingSettings && (
                        <label className="outline-button settings-upload-button">
                          <Upload size={14} /> {isUploadingImage ? 'Uploading…' : 'Upload cover'}
                          <input type="file" accept="image/*" disabled={isUploadingImage || isSavingSetting} onChange={(event) => void handleImageUpload(event, 'cover')} />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
                <div className="settings-form-grid settings-brand-colour">
                  <SettingsField label="Brand colour">
                    {!isEditingSettings ? (
                      <strong className="settings-form-value settings-colour-value">
                        <i style={{ background: businessForm.primaryColor || '#6642c2' }} />{businessForm.primaryColor || '—'}
                      </strong>
                    ) : (
                      <input
                        type="color"
                        value={/^#[0-9a-fA-F]{6}$/.test(businessForm.primaryColor || '') ? businessForm.primaryColor : '#6642c2'}
                        onChange={(event) => setBusinessForm((current) => ({ ...current, primaryColor: event.target.value }))}
                      />
                    )}
                  </SettingsField>
                </div>
              </section>

              <section className="settings-section">
                <header className="settings-section-header">
                  <span className="settings-section-icon"><Receipt size={16} /></span>
                  <div><h3>Tax, currency and language</h3><p>Regional defaults for new sales and orders. Only NGN and English are supported right now.</p></div>
                </header>
                <div className="settings-form-grid">
                  <SettingsField label="Currency">
                    {!isEditingSettings ? (
                      <strong className="settings-form-value">NGN — Nigerian Naira</strong>
                    ) : (
                      <select
                        value={settingsForm.currency || 'NGN'}
                        onChange={(event) => setSettingsForm((current) => ({ ...current, currency: event.target.value }))}
                      >
                        {CURRENCY_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value} disabled={'disabled' in option ? option.disabled : false}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </SettingsField>
                  <SettingsField label="Language">
                    {!isEditingSettings ? (
                      <strong className="settings-form-value">English (en)</strong>
                    ) : (
                      <select
                        value={settingsForm.language || 'en'}
                        onChange={(event) => setSettingsForm((current) => ({ ...current, language: event.target.value }))}
                      >
                        {LANGUAGE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                    )}
                  </SettingsField>
                  <SettingsField label="Tax rate (%)">
                    {!isEditingSettings ? (
                      <strong className="settings-form-value">{settingsForm.taxRate || '0'}</strong>
                    ) : (
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        value={settingsForm.taxRate ?? ''}
                        onChange={(event) => setSettingsForm((current) => ({ ...current, taxRate: event.target.value }))}
                      />
                    )}
                  </SettingsField>
                  <SettingsField label="Timezone">
                    {!isEditingSettings ? (
                      <strong className="settings-form-value">{settingsForm.timezone || '—'}</strong>
                    ) : (
                      <input
                        type="text"
                        value={settingsForm.timezone ?? ''}
                        placeholder="Africa/Lagos"
                        onChange={(event) => setSettingsForm((current) => ({ ...current, timezone: event.target.value }))}
                      />
                    )}
                  </SettingsField>
                </div>
              </section>

              <section className="settings-section">
                <header className="settings-section-header">
                  <span className="settings-section-icon"><Receipt size={16} /></span>
                  <div><h3>Receipts</h3><p>Extra lines printed on customer receipts.</p></div>
                </header>
                <div className="settings-form-grid">
                  <SettingsField label="Receipt template" wide>
                    {!isEditingSettings ? (
                      <strong className="settings-form-value settings-pre-line">{settingsForm.receiptTemplate || '—'}</strong>
                    ) : (
                      <>
                        <textarea
                          rows={5}
                          value={settingsForm.receiptTemplate ?? ''}
                          placeholder={DEFAULT_RECEIPT_TEMPLATE}
                          onChange={(event) => setSettingsForm((current) => ({ ...current, receiptTemplate: event.target.value }))}
                        />
                        <span className="settings-template-bar">
                          <small className="settings-helper">Generate a ready-made template and adjust it as you like.</small>
                          <button
                            type="button"
                            className="outline-button settings-template-button"
                            disabled={isSavingSetting}
                            onClick={() => setSettingsForm((current) => ({ ...current, receiptTemplate: DEFAULT_RECEIPT_TEMPLATE }))}
                          >
                            <Sparkles size={13} /> Generate default template
                          </button>
                        </span>
                      </>
                    )}
                  </SettingsField>
                  <SettingsField label="Receipt footer" wide>
                    {!isEditingSettings ? (
                      <strong className="settings-form-value settings-pre-line">{settingsForm.receiptFooter || '—'}</strong>
                    ) : (
                      <textarea
                        rows={3}
                        value={settingsForm.receiptFooter ?? ''}
                        placeholder="Thank you for shopping with us"
                        onChange={(event) => setSettingsForm((current) => ({ ...current, receiptFooter: event.target.value }))}
                      />
                    )}
                  </SettingsField>
                </div>
              </section>
            </div>
          )}
        </section>
      ) : (
      <section className="panel workspace-module-panel">
        <div className="panel-heading">
          <div><h2>{section === 'pos' ? 'Sales transactions' : `${config.title} register`}</h2><p>{section === 'pos' ? 'Every sale recorded at this outlet. Open one to view, refund or reprint.' : 'Search, review and manage your records.'}</p></div>
          <div style={{ display: 'flex', gap: 8 }}>
            {section === 'online-store' && tenantSlug && (
              <a className="outline-button" href={`/store/${tenantSlug}`} target="_blank" rel="noreferrer" style={{ textDecoration: 'none' }}>
                View store
              </a>
            )}
            {!readOnly && (
              <button className="outline-button" type="button" onClick={() => openActionDialog('Export CSV')}>
                <ArrowDownToLine size={14} /> Export
              </button>
            )}
          </div>
        </div>
        <div className="section-tools">
          <div className="table-search">
            <Search size={15} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`Search ${config.title.toLowerCase()}...`}
              aria-label={`Search ${config.title}`}
            />
          </div>
          <span className="module-record-count">{visibleRows.length} records</span>
        </div>
        <div className="table-scroll">
          <table className="orders-table workspace-data-table">
            <thead>
              <tr>{config.columns.map((column) => <th key={column.key}>{column.label.toUpperCase()}</th>)}<th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {visibleRows.length ? visibleRows.map((row) => {
                const rowActions = rowActionsFor(row)
                const hasActions = Boolean(rowActions.length || (crud?.update && row._backendId) || (crud?.remove && row._backendId))
                const canEditSetting = section === 'settings'
                  && ['currency', 'taxRate', 'receiptTemplate', 'logoUrl', 'timezone', 'language', 'receiptFooter'].includes(row.setting)
                const isEditingSetting = editingSetting === row._rowId
                return (
                  <tr
                    key={row._rowId}
                    onClick={(event) => {
                      // On phones the whole card opens the actions dialog.
                      if (!window.matchMedia('(max-width: 820px)').matches) return
                      if ((event.target as HTMLElement).closest('button, a, input, select, textarea, label')) return
                      if (section === 'settings') return
                      setActionRow(row)
                    }}
                  >
                    {config.columns.map((column) => (
                      <td
                        key={column.key}
                        data-label={column.label}
                        aria-label={`${column.label}: ${row[column.key] || '—'}`}
                      >
                        {section === 'settings' && column.key === 'value' && isEditingSetting
                          ? <input
                              className="setting-inline-input"
                              value={settingDraft}
                              onChange={(event) => setSettingDraft(event.target.value)}
                              aria-label={`Edit ${row.setting}`}
                              autoFocus
                            />
                          : column.key.toLowerCase().includes('status') || column.key === 'condition' || column.key === 'visibility' || column.key === 'sync'
                          ? <span className={`status-pill ${/active|connected|complete|visible|available|fulfilled|open|in stock/i.test(row[column.key] ?? '') ? 'green' : 'amber'}`}><i />{row[column.key] || '—'}</span>
                          : row[column.key] || '—'}
                      </td>
                    ))}
                    <td className="action-cell">
                      {(section === 'pos' || section === 'orders') && row._backendId && (
                        <button type="button" className="outline-button setting-edit-button" title="View receipt" onClick={(e) => { e.stopPropagation(); void openRowReceipt('View receipt', row) }}>
                          <Receipt size={13} /> Receipt
                        </button>
                      )}
                      {section === 'settings' && canEditSetting && isEditingSetting ? (
                        <div className="setting-inline-actions">
                          <button
                            type="button"
                            className="primary-button"
                            disabled={isSavingSetting}
                            onClick={async () => {
                              if (!settingDraft.trim()) {
                                setToast('Enter a value before saving.')
                                return
                              }
                              setIsSavingSetting(true)
                              try {
                                await executeModuleAction(section, 'Edit setting', row, { value: settingDraft.trim() }, queryContext)
                                await refreshRows()
                                setEditingSetting(null)
                                setSettingDraft('')
                                setToast(`${row.setting} saved.`)
                              } catch (error) {
                                setToast(errorMessage(error))
                              } finally {
                                setIsSavingSetting(false)
                              }
                            }}
                          >{isSavingSetting ? 'Saving…' : 'Save'}</button>
                          <button type="button" className="outline-button" disabled={isSavingSetting} onClick={() => {
                            setEditingSetting(null)
                            setSettingDraft('')
                          }}>Cancel</button>
                        </div>
                      ) : section === 'settings' && canEditSetting ? (
                        <button
                          type="button"
                          className="outline-button setting-edit-button"
                          onClick={() => {
                            setEditingSetting(row._rowId)
                            setSettingDraft(row.value || '')
                          }}
                        ><Pencil size={13} /> Edit</button>
                      ) : (
                        <RowActionsButton label={String(row[config.columns[0]?.key] ?? config.title)} onClick={() => setActionRow(row)} />
                      )}
                      {!hasActions && <span className="sr-only">No supported actions</span>}
                    </td>
                  </tr>
                )
              }) : showSkeleton ? (
                <TableRowsSkeleton columns={config.columns.length + 1} rows={7} />
              ) : (
                <tr><td className="module-empty-state" colSpan={config.columns.length + 1}>
                  {loadError ? 'These records could not be loaded.' : 'No records match this search.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="table-footer"><span>Showing <b>{visibleRows.length}</b> {config.title.toLowerCase()} records</span><span>Updated just now</span></div>
      </section>
      )}

      {actionRow && (
        <ActionSheet
          title={String(actionRow[config.columns[0]?.key] || config.title)}
          subtitle={[config.columns[1] && actionRow[config.columns[1].key], config.title].filter(Boolean).join(' · ')}
          onClose={() => setActionRow(null)}
          actions={[
            { label: 'View details', description: 'See the full record and any images', icon: Eye, onSelect: () => openRowDialog('view', actionRow) },
            ...(!readOnly && crud?.update && actionRow._backendId
              ? [{ label: 'Edit', description: `Change this ${config.title.toLowerCase().replace(/s$/, '')}`, icon: Pencil, onSelect: () => openRowDialog('edit', actionRow) }]
              : []),
            ...(!readOnly ? rowActionsFor(actionRow).map((action) => ({
              label: action,
              icon: rowActionIcon(action),
              tone: /refund|return|cancel|reject|suspend|void|disconnect|deactivate/i.test(action) ? 'danger' as const : undefined,
              onSelect: () => /receipt/i.test(action) ? void openRowReceipt(action, actionRow) : openRowAction(action, actionRow),
            })) : []),
            ...(!readOnly && crud?.remove && actionRow._backendId
              ? [{ label: 'Delete', description: 'Remove this record permanently', icon: Trash2, tone: 'danger' as const, onSelect: () => openRowDialog('delete', actionRow) }]
              : []),
          ]}
        />
            )}

      {toast && (
        <div className="toast-message" role="status">
          <span><ArrowRight size={14} /></span>{toast}
          <button type="button" aria-label="Dismiss notification" onClick={() => setToast('')}><X size={14} /></button>
        </div>
      )}

      {receiptModal && (
        <ReceiptModal brand={receiptModal.brand} receipt={receiptModal.receipt} onClose={() => setReceiptModal(null)} />
      )}

      {isLoadingReceipt && (
        <div className="toast-message" role="status"><span><ArrowRight size={14} /></span>Loading receipt…</div>
      )}

      {dialog && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isSaving) setDialog(null)
        }}>
          <section
            className={`action-dialog workspace-crud-dialog ${dialog.kind === 'delete' ? 'dialog-sm' : ''} ${dialog.kind === 'action' && dialog.action === 'Configure storefront' ? 'storefront-cms-dialog' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="workspace-dialog-title"
          >
            <button className="dialog-close" type="button" aria-label="Close dialog" disabled={isSaving} onClick={() => setDialog(null)}><X size={18} /></button>
            <div className={`dialog-icon ${dialog.kind === 'delete' ? 'danger' : ''}`}>
              {dialog.kind === 'view' ? <Eye size={19} /> : dialog.kind === 'edit' ? <Pencil size={19} /> : dialog.kind === 'delete' ? <Trash2 size={19} /> : dialog.kind === 'create' ? <Plus size={19} /> : dialog.kind === 'action' && dialog.action === 'Import CSV' ? <CloudUpload size={19} /> : dialog.kind === 'action' && dialog.action.toLowerCase().includes('export') ? <ArrowDownToLine size={19} /> : <Ellipsis size={19} />}
            </div>
            <h2 id="workspace-dialog-title">{activeDialogTitle}</h2>
            {dialog.kind === 'view' ? (
              <>
                <p>{config.title} record details.</p>
                <RecordDetails row={dialog.row} config={config} />
                <div className="dialog-actions">
                  {!readOnly && crud?.update && dialog.row._backendId && (
                    <button className="outline-button" type="button" onClick={() => openRowDialog('edit', dialog.row)}><Pencil size={14} /> Edit</button>
                  )}
                  <button className="primary-button" type="button" onClick={() => setDialog(null)}>Done</button>
                </div>
              </>
            ) : dialog.kind === 'delete' ? (
              <>
                <p>This permanently deletes <strong>{dialog.row[config.columns[0]?.key]}</strong>. This cannot be undone.</p>
                <div className="dialog-actions">
                  <button className="outline-button" type="button" disabled={isSaving} onClick={() => setDialog(null)}>Keep record</button>
                  <button className="primary-button destructive-button" type="button" disabled={isSaving} onClick={handleDelete}>{isSaving ? 'Deleting…' : 'Delete record'}</button>
                </div>
              </>
            ) : (
              <>
                <p>{isExportDialog
                  ? `Download a CSV file containing ${visibleRows.length} visible live ${config.title.toLowerCase()} records.`
                  : dialog.kind === 'action'
                    ? ({
                        'Import CSV': 'Add many products at once from a spreadsheet file.',
                        'Create brand': 'Brands help you group and filter products. The slug is created from the name.',
                      } as Record<string, string>)[dialog.action] ?? (dialog.row ? `Apply “${dialog.action.toLowerCase()}” to this record.` : `Run “${dialog.action.toLowerCase()}”.`)
                    : 'Enter the details below and save.'}</p>
                {section === 'finance' && dialog.kind === 'action' && dialog.action === 'View wallet' && walletSummary && (
                  <div className="wallet-summary-grid">
                    <article><span>Available balance</span><b>{walletSummary.currency || 'NGN'} {Number(walletSummary.availableBalance || 0).toLocaleString('en-NG')}</b></article>
                    <article><span>Pending balance</span><b>{walletSummary.currency || 'NGN'} {Number(walletSummary.pendingBalance || 0).toLocaleString('en-NG')}</b></article>
                    <div className="wallet-withdrawals">
                      <b>Recent withdrawals</b>
                      {(walletSummary.withdrawals || []).length ? walletSummary.withdrawals?.slice(0, 6).map((item: any) => (
                        <div key={item.id}>
                          <span>{item.bankName} · {item.accountNumber}</span>
                          <strong>{item.currency || 'NGN'} {Number(item.amount || 0).toLocaleString('en-NG')}</strong>
                          <small>{item.status}</small>
                        </div>
                      )) : <p>No withdrawal requests yet.</p>}
                    </div>
                    <div className="dialog-actions"><button type="button" className="primary-button" onClick={() => setDialog(null)}>Done</button></div>
                  </div>
                )}
                <form onSubmit={handleSubmit}>
                  {!(section === 'finance' && dialog.kind === 'action' && dialog.action === 'View wallet') &&
                    !isExportDialog && (dialog.kind !== 'action' || Object.keys(formValues).length > 0) && (
                    <>
                    {section === 'orders' && dialog.kind === 'create' && (
                      <div className="order-create-fields">
                        <label>
                          <span>Customer</span>
                          <select
                            value={selectedOrderCustomerId}
                            onChange={(event) => setSelectedOrderCustomerId(event.target.value)}
                            disabled={isLoadingOrderOptions || Boolean(orderOptionsError)}
                          >
                            <option value="">Walk-in customer</option>
                            {orderCustomers.map((customer) => (
                              <option key={customer.id} value={customer.id}>{customerName(customer)}</option>
                            ))}
                          </select>
                        </label>
                        <div className="order-product-picker">
                          <label htmlFor="order-product-search">Products</label>
                          <input
                            id="order-product-search"
                            type="search"
                            autoComplete="off"
                            placeholder="Search products by name, SKU, or barcode"
                            value={orderProductQuery}
                            disabled={isLoadingOrderOptions || Boolean(orderOptionsError)}
                            aria-expanded={isOrderProductPickerOpen}
                            aria-controls="order-product-options"
                            onFocus={() => setIsOrderProductPickerOpen(true)}
                            onChange={(event) => {
                              setOrderProductQuery(event.target.value)
                              setIsOrderProductPickerOpen(true)
                            }}
                          />
                          {isOrderProductPickerOpen && !isLoadingOrderOptions && !orderOptionsError && (
                            <div id="order-product-options" className="order-product-options" role="listbox">
                              {matchingOrderProducts.map((product) => (
                                <button
                                  key={product.id}
                                  type="button"
                                  role="option"
                                  aria-selected={false}
                                  onMouseDown={(event) => event.preventDefault()}
                                  onClick={() => addOrderProduct(product)}
                                >
                                  <span>
                                    <strong>{product.name}</strong>
                                    <small>{product.sku || 'No SKU'} · {Number(product.stockQty ?? product.quantity ?? 0)} in stock</small>
                                  </span>
                                  <span>₦{Number(product.sellingPrice ?? 0).toLocaleString('en-NG')}</span>
                                </button>
                              ))}
                              {matchingOrderProducts.length === 0 && (
                                <p>{orderProductQuery ? 'No matching active products.' : 'No active products available.'}</p>
                              )}
                            </div>
                          )}
                        </div>
                        {orderLines.length > 0 && (
                          <div className="order-draft-lines">
                            {orderLines.map(({ product, quantity }) => (
                              <div className="order-draft-line" key={product.id}>
                                <div className="order-draft-product">
                                  <strong>{product.name}</strong>
                                  <small>₦{Number(product.sellingPrice ?? 0).toLocaleString('en-NG')} each</small>
                                </div>
                                <div className="order-draft-quantity">
                                  <button type="button" aria-label={`Decrease ${product.name} quantity`} disabled={quantity <= 1} onClick={() => updateOrderLineQuantity(product.id, quantity - 1)}><Minus size={13} /></button>
                                  <input
                                    type="number"
                                    min={1}
                                    aria-label={`${product.name} quantity`}
                                    value={quantity}
                                    onChange={(event) => updateOrderLineQuantity(product.id, Number(event.target.value))}
                                  />
                                  <button type="button" aria-label={`Increase ${product.name} quantity`} onClick={() => updateOrderLineQuantity(product.id, quantity + 1)}><Plus size={13} /></button>
                                </div>
                                <strong>₦{(Number(product.sellingPrice ?? 0) * quantity).toLocaleString('en-NG')}</strong>
                                <button className="order-draft-remove" type="button" aria-label={`Remove ${product.name}`} onClick={() => setOrderLines((current) => current.filter((line) => line.product.id !== product.id))}><X size={14} /></button>
                              </div>
                            ))}
                            <div className="order-draft-subtotal">
                              <span>Subtotal</span>
                              <strong>₦{orderSubtotal.toLocaleString('en-NG')}</strong>
                            </div>
                          </div>
                        )}
                        {isLoadingOrderOptions && <p className="order-options-notice">Loading customers and products…</p>}
                        {orderOptionsError && <p className="order-options-error" role="alert">{orderOptionsError}</p>}
                        <p className="order-options-notice">Order number is generated automatically. New orders start as active.</p>
                      </div>
                    )}
                    <div className="workspace-form-grid">
                      {(dialog.kind === 'action'
                        ? getActionFormFields(config, section, dialog.action, Boolean(dialog.row))
                        : getCrudFormFields(config, section, dialog.kind)).map((item) => (
                        item.type === 'csvfile' ? (
                          <div className="workspace-form-wide" key={item.key}>
                            <CsvImportField value={formValues[item.key] ?? ''} onChange={(csv) => setFormValues((current) => ({ ...current, [item.key]: csv }))} />
                          </div>
                        ) : (
                        <label className={item.type === 'textarea' ? 'workspace-form-wide' : ''} key={item.key}>
                          <span>{item.label}</span>
                          {section === 'products' && dialog.kind === 'action' && dialog.action === 'Create brand' && item.key === 'name' ? (
                            <>
                              <input
                                value={formValues.name ?? ''}
                                required
                                placeholder="e.g. Golden Penny"
                                onChange={(event) => setFormValues((current) => ({ ...current, name: event.target.value }))}
                              />
                              <small className="field-hint">Slug: <code>{(formValues.name || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'generated-from-name'}</code></small>
                            </>
                          ) : section === 'online-store' && dialog.kind === 'action' && dialog.action === 'Configure storefront' && item.key === 'paymentMethods' ? (
                            <select
                              value={cmsPaymentMethod}
                              onChange={(event) => {
                                setCmsPaymentMethod(event.target.value)
                                setFormValues((current) => ({
                                  ...current,
                                  paymentMethods: JSON.stringify([event.target.value]),
                                }))
                              }}
                            >
                              <option value="">Select payment method</option>
                              <option value="paystack">Paystack card</option>
                              <option value="monnify_card">Monnify card</option>
                              <option value="monnify_transfer">Monnify bank transfer</option>
                              <option value="cash_on_delivery">Cash on delivery</option>
                              <option value="card">Card (legacy)</option>
                              <option value="transfer">Bank transfer (legacy)</option>
                              <option value="cod">Cash on delivery (legacy)</option>
                            </select>
                          ) : section === 'online-store' && dialog.kind === 'action' && dialog.action === 'Configure storefront' && item.key === 'deliveryZones' ? (
                            <select
                              value={cmsDeliveryZone}
                              onChange={(event) => setCmsDeliveryZone(event.target.value)}
                            >
                              <option value="">Select delivery zone</option>
                              {(() => {
                                try {
                                  const zones = JSON.parse(formValues.deliveryZones || '[]')
                                  return Array.isArray(zones)
                                    ? zones.map((zone: any) => (
                                        <option
                                          key={zone.id || zone.name}
                                          value={String(zone.id || zone.name || '')}
                                        >
                                          {zone.name || zone.id || 'Unnamed zone'}
                                          {zone.fee !== undefined ? ` - ₦${Number(zone.fee || 0).toLocaleString('en-NG')}` : ''}
                                        </option>
                                      ))
                                    : null
                                } catch {
                                  return null
                                }
                              })()}
                            </select>
                          ) : item.type === 'images' ? (
                            <>
                              <textarea
                                value={formValues[item.key] ?? ''}
                                rows={3}
                                placeholder="One image URL per line"
                                onChange={(event) => setFormValues((current) => ({ ...current, [item.key]: event.target.value }))}
                              />
                              <input
                                type="file"
                                accept="image/*"
                                multiple
                                disabled={isUploadingImage}
                                onChange={async (event) => {
                                  const files = Array.from(event.target.files ?? [])
                                  if (!files.length) return
                                  setIsUploadingImage(true)
                                  try {
                                    const uploaded: string[] = []
                                    for (const file of files) {
                                      const formData = new FormData()
                                      formData.append('file', file)
                                      const result = await storageService.upload(formData)
                                      if (result?.url) uploaded.push(result.url)
                                    }
                                    setFormValues((current) => ({
                                      ...current,
                                      [item.key]: [current[item.key] ?? '', ...uploaded].filter(Boolean).join('\n'),
                                    }))
                                  } catch (error) {
                                    setToast(errorMessage(error))
                                  } finally {
                                    setIsUploadingImage(false)
                                    event.target.value = ''
                                  }
                                }}
                              />
                              {isUploadingImage && <small>Uploading image…</small>}
                              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                                {(formValues[item.key] ?? '').split(/[\n,]/).map((url) => url.trim()).filter(Boolean).map((url) => (
                                  <img key={url} src={url} alt="Product" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 8, border: '1px solid #eee' }} />
                                ))}
                              </div>
                            </>
                          ) : item.type === 'select' ? (
                            <select
                              value={formValues[item.key] ?? ''}
                              required={item.required !== false}
                              onChange={(event) => setFormValues((current) => ({ ...current, [item.key]: event.target.value }))}
                            >
                              <option value="" disabled>Select {item.label.toLowerCase()}</option>
                              {(item.optionsSource === 'categories'
                                ? dynamicOptions.categories
                                : item.optionsSource === 'tenants'
                                  ? dynamicOptions.tenants
                                  : item.optionsSource === 'products'
                                    ? dynamicOptions.products
                                  : item.optionsSource === 'brands'
                                    ? dynamicOptions.brands
                                    : item.optionsSource === 'units'
                                      ? dynamicOptions.units
                                      : item.optionsSource === 'branches'
                                        ? dynamicOptions.branches
                                        : item.optionsSource === 'orders'
                                          ? dynamicOptions.orders
                                          : item.optionsSource === 'suppliers'
                                            ? dynamicOptions.suppliers
                                    : (item.options ?? [])).map((option: any) => {
                                  const value = typeof option === 'string' ? option : option.value
                                  const label = typeof option === 'string' ? option : option.label
                                  return <option value={value} key={value}>{label}</option>
                                })}
                            </select>
                          ) : item.type === 'textarea' ? (
                            <textarea
                              value={formValues[item.key] ?? ''}
                              required={item.required !== false}
                              rows={3}
                              onChange={(event) => setFormValues((current) => ({ ...current, [item.key]: event.target.value }))}
                            />
                          ) : item.type === 'color' ? (
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                              <input
                                type="color"
                                value={formValues[item.key] || '#7042c2'}
                                onChange={(event) => setFormValues((current) => ({ ...current, [item.key]: event.target.value }))}
                              />
                              <input
                                type="text"
                                value={formValues[item.key] ?? ''}
                                onChange={(event) => setFormValues((current) => ({ ...current, [item.key]: event.target.value }))}
                              />
                            </div>
                          ) : item.type === 'image' ? (
                            <>
                              {formValues[item.key] ? (
                                <img src={formValues[item.key]} alt="Logo preview" style={{ height: 48, marginBottom: 8 }} />
                              ) : null}
                              <input
                                type="file"
                                accept="image/*"
                                disabled={isUploadingImage}
                                onChange={async (event) => {
                                  const file = event.target.files?.[0]
                                  if (!file) return
                                  setIsUploadingImage(true)
                                  try {
                                    const formData = new FormData()
                                    formData.append('file', file)
                                    const result = await storageService.upload(formData)
                                    if (result?.url) setFormValues((current) => ({ ...current, [item.key]: result.url }))
                                  } catch (error) {
                                    setToast(errorMessage(error))
                                  } finally {
                                    setIsUploadingImage(false)
                                    event.target.value = ''
                                  }
                                }}
                              />
                              <input
                                type="text"
                                value={formValues[item.key] ?? ''}
                                placeholder="Or paste image URL"
                                onChange={(event) => setFormValues((current) => ({ ...current, [item.key]: event.target.value }))}
                              />
                              {isUploadingImage && <small>Uploading image…</small>}
                            </>
                          ) : (
                            <input
                              type={item.type ?? 'text'}
                              value={getFieldValue(formValues[item.key] ?? '', item)}
                              required={item.required !== false}
                              onChange={(event) => setFormValues((current) => ({ ...current, [item.key]: event.target.value }))}
                            />
                          )}
                        </label>
                        )
                      ))}
                    </div>
                    </>
                  )}
                  {section === 'online-store' && dialog?.kind === 'action' && dialog.action === 'Configure storefront' && (
                    <div style={{ marginTop: 16 }}>
                      <h3 style={{ fontSize: 16, marginBottom: 8 }}>Products</h3>
                      <p style={{ fontSize: 14, color: '#6b7280', marginBottom: 8 }}>Click a product to add it to your storefront.</p>
                      <div style={{ display: 'grid', gap: 8, maxHeight: 220, overflow: 'auto' }}>
                        {storefrontProducts.map((product: any) => (
                          <label key={product.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15 }}>
                            <input
                              type="checkbox"
                              checked={selectedProductIds.has(String(product.id))}
                              onChange={(event) => {
                                setSelectedProductIds((prev) => {
                                  const next = new Set(prev)
                                  if (event.target.checked) next.add(String(product.id))
                                  else next.delete(String(product.id))
                                  return next
                                })
                              }}
                            />
                            <span>{product.name} — {product.sellingPrice ?? product.price}</span>
                          </label>
                        ))}
                        {storefrontProducts.length === 0 && <p style={{ fontSize: 14 }}>No products found.</p>}
                      </div>
                    </div>
                  )}
                  <div className="dialog-actions">
                    <button className="outline-button" type="button" disabled={isSaving} onClick={() => setDialog(null)}>Cancel</button>
                    <button className="primary-button" type="submit" disabled={isSaving || (section === 'orders' && dialog?.kind === 'create' && (isLoadingOrderOptions || Boolean(orderOptionsError) || orderLines.length === 0))}>
                      {isSaving ? 'Saving…' : isExportDialog ? 'Download CSV' : dialog.kind === 'edit' ? 'Save changes' : dialog.kind === 'action' ? dialog.action === 'Import CSV' ? 'Import products' : dialog.action === 'Create brand' ? 'Create brand' : Object.keys(formValues).length ? 'Apply changes' : 'Confirm' : 'Save record'} <ArrowRight size={14} />
                    </button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>
      )}
    </>
  )
}

/** Read-only record view: image gallery first, then every column and form field. */
function RecordDetails({ row, config }: { row: ModuleRow; config: ModuleConfig }) {
  const images = String(row._images || '').split('\n').map((s) => s.trim()).filter(Boolean)
  const formImages = String(row.images || '').split(/[\n,]/).map((s) => s.trim()).filter((s) => /^(https?:|data:image|\/)/.test(s))
  const gallery = [...new Set([...images, ...formImages])]
  const [active, setActive] = useState(0)
  const seen = new Set<string>()
  const entries: { key: string; label: string }[] = []
  const columnKeys = new Set(config.columns.map((c) => c.key))
  for (const item of [...config.columns, ...config.fields]) {
    const labelKey = item.label.trim().toLowerCase()
    if (seen.has(item.key) || seen.has(labelKey) || item.key === 'images' || item.key.startsWith('_')) continue
    // Form-only fields are shown only when the record has a value for them.
    if (!columnKeys.has(item.key) && !String(row[item.key] ?? '').trim()) continue
    seen.add(item.key)
    seen.add(labelKey)
    entries.push({ key: item.key, label: item.label })
  }
  return (
    <div className="record-view">
      {gallery.length > 0 && (
        <div className="record-gallery">
          <a href={gallery[active]} target="_blank" rel="noreferrer" className="record-gallery-main">
            <img src={gallery[active]} alt="" />
          </a>
          {gallery.length > 1 && (
            <div className="record-gallery-thumbs">
              {gallery.slice(0, 8).map((url, i) => (
                <button key={url} type="button" className={i === active ? 'active' : ''} onClick={() => setActive(i)} aria-label={`Image ${i + 1}`}>
                  <img src={url} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <dl className="record-detail-list">
        {entries.map(({ key, label }) => {
          const value = row[key]
          const isStatus = /status|condition|visibility|sync/i.test(key)
          return (
            <div key={key}>
              <dt>{label}</dt>
              <dd>{value ? (isStatus ? <span className={`status-pill ${/active|connected|complete|visible|available|fulfilled|open|paid|in stock/i.test(value) ? 'green' : 'amber'}`}><i />{value}</span> : value) : '—'}</dd>
            </div>
          )
        })}
      </dl>
    </div>
  )
}
/** Picks a sensible icon for a module-specific row action. */
function rowActionIcon(action: string) {
  const a = action.toLowerCase()
  if (/print|receipt|reprint/.test(a)) return Printer
  if (/refund|return|cancel|reject|void/.test(a)) return X
  if (/pay|checkout|charge/.test(a)) return CreditCard
  if (/stock|availability|adjust/.test(a)) return RefreshCw
  if (/barcode|qr|generate/.test(a)) return Plus
  if (/complete|approve|fulfil|confirm|match|mark/.test(a)) return CheckCircle2
  if (/export|download/.test(a)) return ArrowDownToLine
  if (/sync|connect/.test(a)) return Wifi
  return ArrowRight
}
