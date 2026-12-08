'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { AlertTriangle, ArrowDownToLine, ArrowRight, CheckCircle2, CloudUpload, Ellipsis, Eye, Pencil, Plus, RefreshCw, Search, ShoppingCart, Trash2, Wifi, WifiOff, X } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { workspaceModules, type ModuleConfig, type ModuleField, type ModuleRecord } from '../mock-module-data'
import { useAuthStore } from '@/store/auth.store'
import { offlinePosService, type OfflineCatalog, type OfflineSaleDraft } from '@/services/offline-pos.service'
import {
  executeModuleAction,
  fetchModuleRows,
  getModuleCrud,
  isModuleActionSupported,
  supportsBranchFilter,
  type ModuleRowData,
  type ModuleQueryContext,
} from '../module-data-adapters'
import type { BusinessRole } from '../roles'

type ModuleRow = ModuleRecord & ModuleRowData & { _rowId: string }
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
    _rowId: record._backendId ?? crypto.randomUUID(),
  }))
}

function createFormValues(fields: readonly ModuleField[], record?: ModuleRecord) {
  return Object.fromEntries(fields.map((item) => [item.key, record?.[item.key] ?? '']))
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
      { key: 'fromBranchId', label: 'Source branch ID', type: 'text' },
      { key: 'toBranchId', label: 'Destination branch ID', type: 'text' },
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
      { key: 'orderId', label: 'Order ID', type: 'text' },
      { key: 'restock', label: 'Restock items', type: 'select', options: ['No', 'Yes'] },
      { key: 'notes', label: 'Notes', type: 'textarea', required: false },
    ],
    'settings:Edit setting': [
      { key: 'value', label: 'New value', type: 'text' },
    ],
    'online-store:Configure storefront': [
      { key: 'storeName', label: 'Store name', type: 'text' },
      { key: 'domain', label: 'Store domain', type: 'text', required: false },
      { key: 'currency', label: 'Currency', type: 'text', required: false },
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
  if (kind === 'create') return config.fields
  const excludedFields: Record<string, string[]> = {
    orders: ['status'],
    suppliers: ['balance'],
    purchases: ['status'],
    finance: ['type'],
    marketplace: ['provider', 'outlet', 'merchant'],
  }
  const excluded = excludedFields[section] ?? []
  return config.fields.filter((item) => !excluded.includes(item.key))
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
  const user = useAuthStore((state) => state.user)
  const [catalog, setCatalog] = useState<OfflineCatalog | null>(null)
  const [drafts, setDrafts] = useState<OfflineSaleDraft[]>([])
  const [cart, setCart] = useState<Record<string, number>>({})
  const [search, setSearch] = useState('')
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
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
  const cartTotal = Object.entries(cart).reduce((total, [productId, quantity]) => {
    const product = catalog?.products.find((item) => item.id === productId)
    return total + Number(product?.sellingPrice ?? 0) * quantity
  }, 0)
  const currency = catalog?.currency ?? 'NGN'
  const money = (amount: number) => new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount)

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
        items: Object.entries(cart).map(([productId, quantity]) => ({
          productId,
          quantity,
          unitPrice: Number(catalog?.products.find((product) => product.id === productId)?.sellingPrice ?? 0),
        })),
      }
      await offlinePosService.saveDraft(draft)
      setCart({})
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
    if (!window.confirm(
      `Current catalog total: ${money(total)} (was ${money(previousTotal)}). Confirm that this exact cash amount was collected before re-queuing?`,
    )) return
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
    <section className="panel" aria-labelledby="offline-pos-title" style={{ marginBottom: 24 }}>
      <div className="panel-heading">
        <div>
          <h2 id="offline-pos-title">Offline-ready cash POS</h2>
          <p>Catalog is cached for this outlet. Drafts remain on this device until server confirmation.</p>
        </div>
        <span className={`status-pill ${online ? 'green' : 'amber'}`}>
          {online ? <Wifi size={13} /> : <WifiOff size={13} />}
          <i />{online ? 'Online' : 'Offline'}
        </span>
      </div>

      <div className="section-tools">
        <div>
          <strong>{catalog?.outlet.name ?? branchName ?? 'Outlet not selected'}</strong>
          <span className="module-record-count" style={{ marginLeft: 10 }}>
            {catalog?.generatedAt ? `Catalog cached ${new Date(catalog.generatedAt).toLocaleString()}` : 'No cached catalog yet'}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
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

      {!branchId && <p className="module-error" role="alert">Select an outlet in the workspace sidebar before using POS.</p>}
      {!tenantId && <p className="module-error" role="alert">A signed-in business tenant is required.</p>}
      {catalog && (
        <p role="note" style={{ margin: '10px 0', color: '#716a78', fontSize: 12 }}>
          Offline recording is limited to cash. Card authorization cannot be verified offline unless an existing terminal provider explicitly supports it; online checkout remains available below.
        </p>
      )}
      {!online && (
        <p role="status" style={{ margin: '10px 0', color: '#795600', fontSize: 12 }}>
          You are offline. New cash sales are stored locally and will not appear as completed server sales until synced.
        </p>
      )}

      {canRecord && catalog && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(260px, .8fr)', gap: 20 }}>
          <div>
            <div className="table-search">
              <Search size={15} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find cached product…" aria-label="Find cached product" />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 10, marginTop: 12 }}>
              {visibleProducts.map((product) => {
                const available = Math.max(0, product.stockQty - (outstandingByProduct[product.id] ?? 0))
                return (
                  <article key={product.id} style={{ border: '1px solid #eeeaf4', borderRadius: 12, padding: 12 }}>
                    <strong style={{ display: 'block' }}>{product.name}</strong>
                    <small>{product.sku} · {available} available · {money(Number(product.sellingPrice))}</small>
                    <button
                      type="button"
                      className="outline-button"
                      disabled={!canRecord || available <= (cart[product.id] ?? 0)}
                      onClick={() => adjustCart(product.id, 1)}
                      style={{ width: '100%', justifyContent: 'center', marginTop: 10 }}
                    >
                      <Plus size={13} /> Add to cart
                    </button>
                  </article>
                )
              })}
              {!visibleProducts.length && <p className="module-chart-empty">No cached products match this search.</p>}
            </div>
          </div>
          <aside style={{ border: '1px solid #eeeaf4', borderRadius: 12, padding: 14, alignSelf: 'start' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 0 }}><ShoppingCart size={16} /> Cash sale</h3>
            {Object.entries(cart).map(([productId, quantity]) => {
              const product = catalog.products.find((item) => item.id === productId)
              if (!product) return null
              return (
                <div key={productId} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, margin: '8px 0', fontSize: 13 }}>
                  <span>{product.name}<br /><small>{quantity} × {money(Number(product.sellingPrice))}</small></span>
                  <span>
                    <button type="button" aria-label={`Remove one ${product.name}`} onClick={() => adjustCart(productId, -1)}>-</button>
                    <b style={{ margin: '0 6px' }}>{quantity}</b>
                    <button type="button" aria-label={`Add one ${product.name}`} onClick={() => adjustCart(productId, 1)}>+</button>
                  </span>
                </div>
              )
            })}
            <hr />
            <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Total</span><strong>{money(cartTotal)}</strong></div>
            <small style={{ display: 'block', margin: '8px 0', color: '#716a78' }}>Payment method: Cash (recorded offline; no card authorization).</small>
            <button type="button" className="primary-button" style={{ width: '100%', justifyContent: 'center' }} disabled={!Object.keys(cart).length || busy || !canRecord} onClick={() => void queueCashSale()}>
              <CloudUpload size={14} /> {busy ? 'Saving…' : 'Queue cash sale'}
            </button>
          </aside>
        </div>
      )}

      <div className="module-summary-cards" style={{ marginTop: 18 }}>
        <article className="kpi-card"><span>Pending sync</span><b>{pendingCount}</b><small>Saved on this device only</small></article>
        <article className="kpi-card"><span>Conflicts</span><b>{conflictCount}</b><small>Needs outlet/catalog review</small></article>
        <article className="kpi-card"><span>Synced</span><b>{drafts.filter((sale) => sale.status === 'synced').length}</b><small>Confirmed by server</small></article>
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

      {notice && <p role="status" style={{ marginBottom: 0, fontSize: 13 }}>{notice}</p>}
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
  const authenticatedTenantId = useAuthStore((state) => state.user?.tenantId)
  const queryContext = useMemo<ModuleQueryContext>(() => ({
    tenantId: tenantId ?? authenticatedTenantId,
    branchId,
  }), [authenticatedTenantId, branchId, tenantId])
  const [rows, setRows] = useState<ModuleRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)
  const [dialog, setDialog] = useState<DialogState>(null)
  const [formValues, setFormValues] = useState<Record<string, string>>({})
  const [toast, setToast] = useState('')
  const branchFilterUnavailable = Boolean(branchId && !supportsBranchFilter(section))
  const readOnly = Boolean(forcedReadOnly ?? role === 'auditor') || branchFilterUnavailable
  const crud = getModuleCrud(section, queryContext)

  const refreshRows = useCallback(async () => {
    const data = await fetchModuleRows(section, queryContext)
    setRows(createRows(data))
    setLoadError('')
  }, [queryContext, section])

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setLoadError('')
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
  const chartColumn = config.columns.find((column) =>
    /status|condition|visibility|sync/i.test(`${column.key} ${column.label}`),
  ) ?? config.columns[0]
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

  function openCreateDialog() {
    setFormValues(createFormValues(getCrudFormFields(config, section, 'create')))
    setDialog({ kind: 'create' })
  }

  function openActionDialog(action: string) {
    setFormValues(createFormValues(getActionFormFields(config, section, action, false)))
    setDialog({ kind: 'action', action })
  }

  function openRowAction(action: string, row: ModuleRow) {
    setOpenMenuId(null)
    setFormValues(createFormValues(getActionFormFields(config, section, action, true), row))
    setDialog({ kind: 'action', action, row })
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
        if (!crud?.create) throw new Error('Creating records is not supported by this module API.')
        await crud.create(formValues)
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
          const globalAction = ['Configure storefront', 'Add delivery zone', 'Run report']
          if (!dialog.row && !globalAction.includes(dialog.action)) {
            throw new Error(`Select a record before running ${dialog.action.toLowerCase()}.`)
          }
          const result = await executeModuleAction(section, dialog.action, dialog.row, formValues, queryContext)
          if (result !== undefined) {
            downloadJson(`${config.title}-${dialog.action}`, result)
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
          {!readOnly && config.actions
            .filter((action) => !(section === 'pos' && action === 'Cash drawer reconciliation' && branchId))
            .map((action) => (
            <button className="outline-button" type="button" key={action} onClick={() => openActionDialog(action)}>
              {action}
            </button>
          ))}
          {!readOnly && crud?.create && (
            <button className="primary-button" type="button" onClick={openCreateDialog}>
              <Plus size={15} /> {config.createLabel}
            </button>
          )}
        </div>
      </div>

      {section === 'pos' && (
        <OfflinePosWorkspace
          tenantId={queryContext.tenantId}
          branchId={branchId}
          branchName={branch}
          canRecord={!readOnly}
        />
      )}

      {loadError && <p className="module-error" role="alert">Could not load live data: {loadError}</p>}
      {branchFilterUnavailable && (
        <p role="status">This module API does not support branch filtering. Showing tenant-wide records and disabling branch-scoped actions.</p>
      )}

      <div className="module-summary-cards">
        <article className="kpi-card"><span>Total records</span><b>{rows.length}</b><small>From the authenticated API</small></article>
        <article className="kpi-card"><span>Needs attention</span><b>{attentionCount}</b><small>{chartColumn?.label ?? 'Records'} flagged for follow-up</small></article>
        <article className="kpi-card"><span>Current scope</span><b className="module-summary-label">{branchId && supportsBranchFilter(section) ? branch ?? 'Selected branch' : 'Tenant-wide'}</b><small>Live workspace data</small></article>
      </div>

      <section className="panel module-chart-panel" aria-label={`${config.title} overview chart`}>
        <div className="panel-heading"><div><h2>{chartColumn ? `Records by ${chartColumn.label.toLowerCase()}` : 'Records overview'}</h2><p>Breakdown of records returned by the API.</p></div><span className="module-chart-total">{rows.length} total</span></div>
        {chartData.length ? (
          <div className="module-chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="#f0edf4" strokeDasharray="3 4" vertical={false}/>
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#89838e', fontSize: 10 }} dy={8}/>
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#89838e', fontSize: 10 }}/>
                <Tooltip cursor={{ fill: '#f8f5fc' }} contentStyle={{ border: '1px solid #eeeaf4', borderRadius: 10, fontSize: 11 }}/>
                <Bar dataKey="count" name="Records" fill="#8053d4" radius={[5, 5, 0, 0]} maxBarSize={42}/>
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : <p className="module-chart-empty">{isLoading ? 'Loading live records…' : 'No records to summarize.'}</p>}
      </section>

      <section className="panel workspace-module-panel">
        <div className="panel-heading">
          <div><h2>{config.title} register</h2><p>Search, review, and manage live records.</p></div>
          {!readOnly && (
            <button className="outline-button" type="button" onClick={() => openActionDialog('Export CSV')}>
              <ArrowDownToLine size={14} /> Export
            </button>
          )}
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
                const rowActions = (config.rowActions ?? []).filter((action) =>
                  isModuleActionSupported(section, action)
                  && !(section === 'settings' && action === 'Edit setting'
                    && !['currency', 'taxRate', 'receiptTemplate', 'logoUrl', 'timezone', 'language', 'receiptFooter', 'status'].includes(row.setting)),
                )
                const hasActions = Boolean(rowActions.length || (crud?.update && row._backendId) || (crud?.remove && row._backendId))
                return (
                  <tr key={row._rowId}>
                    {config.columns.map((column) => (
                      <td
                        key={column.key}
                        data-label={column.label}
                        aria-label={`${column.label}: ${row[column.key] || '—'}`}
                      >
                        {column.key.toLowerCase().includes('status') || column.key === 'condition' || column.key === 'visibility' || column.key === 'sync'
                          ? <span className={`status-pill ${/active|connected|complete|visible|available|fulfilled|open/i.test(row[column.key] ?? '') ? 'green' : 'amber'}`}><i />{row[column.key] || '—'}</span>
                          : row[column.key] || '—'}
                      </td>
                    ))}
                    <td className="action-cell">
                      <button
                        className="more-button row-more"
                        type="button"
                        aria-label={`Actions for ${row[config.columns[0]?.key] ?? config.title}`}
                        aria-expanded={openMenuId === row._rowId}
                        onClick={() => setOpenMenuId(openMenuId === row._rowId ? null : row._rowId)}
                      >
                        <Ellipsis size={18} />
                      </button>
                      {openMenuId === row._rowId && (
                        <div className="row-menu">
                          <button type="button" onClick={() => openRowDialog('view', row)}><Eye size={13} /> View details</button>
                          {!readOnly && <>
                            {rowActions.map((action) => (
                              <button type="button" key={action} onClick={() => openRowAction(action, row)}>{action}</button>
                            ))}
                            {crud?.update && row._backendId && <button type="button" onClick={() => openRowDialog('edit', row)}><Pencil size={13} /> Edit</button>}
                            {crud?.remove && row._backendId && <button className="danger-option" type="button" onClick={() => openRowDialog('delete', row)}><Trash2 size={13} /> Delete</button>}
                          </>}
                        </div>
                      )}
                      {!hasActions && <span className="sr-only">No supported actions</span>}
                    </td>
                  </tr>
                )
              }) : (
                <tr><td className="module-empty-state" colSpan={config.columns.length + 1}>
                  {isLoading ? 'Loading live records…' : loadError ? 'Live records are unavailable.' : 'No records match this search.'}
                </td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="table-footer"><span>Showing <b>{visibleRows.length}</b> {config.title.toLowerCase()} records</span><span>Authenticated API data</span></div>
      </section>

      {toast && (
        <div className="toast-message" role="status">
          <span><ArrowRight size={14} /></span>{toast}
          <button type="button" aria-label="Dismiss notification" onClick={() => setToast('')}><X size={14} /></button>
        </div>
      )}

      {dialog && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isSaving) setDialog(null)
        }}>
          <section className="action-dialog workspace-crud-dialog" role="dialog" aria-modal="true" aria-labelledby="workspace-dialog-title">
            <button className="dialog-close" type="button" aria-label="Close dialog" disabled={isSaving} onClick={() => setDialog(null)}><X size={18} /></button>
            <div className="dialog-icon"><Ellipsis size={19} /></div>
            <h2 id="workspace-dialog-title">{activeDialogTitle}</h2>
            {dialog.kind === 'view' ? (
              <>
                <p>Details returned by the authenticated API.</p>
                <dl className="record-detail-list">
                  {config.fields.map((item) => <div key={item.key}><dt>{item.label}</dt><dd>{dialog.row[item.key] || '—'}</dd></div>)}
                </dl>
                <div className="dialog-actions"><button className="primary-button" type="button" onClick={() => setDialog(null)}>Done</button></div>
              </>
            ) : dialog.kind === 'delete' ? (
              <>
                <p>This permanently deletes <strong>{dialog.row[config.columns[0]?.key]}</strong> through the backend.</p>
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
                    ? `This action will be sent to the backend for the selected record.`
                    : 'Enter details to save this record through the backend.'}</p>
                <form onSubmit={handleSubmit}>
                  {!isExportDialog && (dialog.kind !== 'action' || Object.keys(formValues).length > 0) && (
                    <div className="workspace-form-grid">
                      {(dialog.kind === 'action'
                        ? getActionFormFields(config, section, dialog.action, Boolean(dialog.row))
                        : getCrudFormFields(config, section, dialog.kind)).map((item) => (
                        <label className={item.type === 'textarea' ? 'workspace-form-wide' : ''} key={item.key}>
                          <span>{item.label}</span>
                          {item.type === 'select' ? (
                            <select
                              value={formValues[item.key] ?? ''}
                              required={item.required !== false}
                              onChange={(event) => setFormValues((current) => ({ ...current, [item.key]: event.target.value }))}
                            >
                              <option value="" disabled>Select {item.label.toLowerCase()}</option>
                              {item.options?.map((option) => <option value={option} key={option}>{option}</option>)}
                            </select>
                          ) : item.type === 'textarea' ? (
                            <textarea
                              value={formValues[item.key] ?? ''}
                              required={item.required !== false}
                              rows={3}
                              onChange={(event) => setFormValues((current) => ({ ...current, [item.key]: event.target.value }))}
                            />
                          ) : (
                            <input
                              type={item.type ?? 'text'}
                              value={getFieldValue(formValues[item.key] ?? '', item)}
                              required={item.required !== false}
                              onChange={(event) => setFormValues((current) => ({ ...current, [item.key]: event.target.value }))}
                            />
                          )}
                        </label>
                      ))}
                    </div>
                  )}
                  <div className="dialog-actions">
                    <button className="outline-button" type="button" disabled={isSaving} onClick={() => setDialog(null)}>Cancel</button>
                    <button className="primary-button" type="submit" disabled={isSaving}>
                      {isSaving ? 'Saving…' : isExportDialog ? 'Download CSV' : dialog.kind === 'edit' ? 'Save changes' : dialog.kind === 'action' ? Object.keys(formValues).length ? 'Apply changes' : 'Confirm' : 'Save record'} <ArrowRight size={14} />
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
