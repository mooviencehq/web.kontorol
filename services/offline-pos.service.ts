import api from './api'

export interface OfflineCatalogProduct {
  id: string
  sku: string
  barcode?: string
  name: string
  sellingPrice: number
  stockQty: number
  updatedAt?: string
}

export interface OfflineCatalog {
  outlet: { id: string; name: string }
  currency: string
  /** Percent, from business settings; the server applies it to the discounted subtotal. */
  taxRate?: number
  products: OfflineCatalogProduct[]
  generatedAt: string
}

export interface OfflineSaleLine {
  productId: string
  quantity: number
  unitPrice: number
}

export interface OfflineSaleDraft {
  idempotencyKey: string
  tenantId: string
  branchId: string
  branchName: string
  cashierId: string
  paymentMethod: 'cash'
  createdAt: string
  items: OfflineSaleLine[]
  status: 'pending' | 'syncing' | 'synced' | 'conflict'
  conflictMessage?: string
  serverSaleId?: string
  receiptNumber?: string
  discount: number
  couponCode?: string
  giftCardRef?: string
}

const DATABASE_NAME = 'kontorol-offline-pos'
const DATABASE_VERSION = 1
const CATALOG_STORE = 'catalogs'
const DRAFT_STORE = 'drafts'

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') return Promise.reject(new Error('Offline storage is unavailable in this browser.'))
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION)
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(CATALOG_STORE)) {
        database.createObjectStore(CATALOG_STORE, { keyPath: 'key' })
      }
      if (!database.objectStoreNames.contains(DRAFT_STORE)) {
        database.createObjectStore(DRAFT_STORE, { keyPath: 'idempotencyKey' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error || new Error('Could not open offline storage.'))
  })
}

function runTransaction<T>(
  storeName: string,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDatabase().then((database) => new Promise<T>((resolve, reject) => {
    const transaction = database.transaction(storeName, mode)
    const request = action(transaction.objectStore(storeName))
    let result: T | undefined
    request.onsuccess = () => { result = request.result }
    request.onerror = () => {
      database.close()
      reject(request.error || new Error('Offline storage request failed.'))
    }
    transaction.onabort = () => {
      database.close()
      reject(transaction.error || new Error('Offline storage transaction failed.'))
    }
    transaction.oncomplete = () => {
      database.close()
      resolve(result as T)
    }
  }))
}

export const offlinePosService = {
  async fetchCatalog(branchId: string): Promise<OfflineCatalog> {
    const response = await api.get('/offline-pos/catalog', { params: { branchId } })
    return response.data.data as OfflineCatalog
  },

  async syncSale(draft: OfflineSaleDraft): Promise<any> {
    const response = await api.post('/offline-pos/sync', {
      idempotencyKey: draft.idempotencyKey,
      branchId: draft.branchId,
      cashierId: draft.cashierId,
      paymentMethod: draft.paymentMethod,
      createdAt: draft.createdAt,
      discount: draft.discount || 0,
      items: draft.items,
    })
    return response.data.data
  },

  async cacheCatalog(tenantId: string, branchId: string, catalog: OfflineCatalog, cashierId?: string) {
    await runTransaction(CATALOG_STORE, 'readwrite', (store) =>
      store.put({ key: `${tenantId}:${branchId}`, tenantId, branchId, catalog, cachedAt: new Date().toISOString() }),
    )
    await runTransaction(CATALOG_STORE, 'readwrite', (store) =>
      store.put({ key: 'active', tenantId, branchId, cashierId, branchName: catalog.outlet.name }),
    )
  },

  async readCatalog(tenantId: string, branchId: string): Promise<OfflineCatalog | null> {
    const record = await runTransaction<any>(CATALOG_STORE, 'readonly', (store) =>
      store.get(`${tenantId}:${branchId}`),
    )
    return record?.catalog ?? null
  },

  async saveDraft(draft: OfflineSaleDraft) {
    await runTransaction(DRAFT_STORE, 'readwrite', (store) => store.put(draft))
  },

  async getDrafts(tenantId: string, branchId?: string): Promise<OfflineSaleDraft[]> {
    const records = await runTransaction<OfflineSaleDraft[]>(DRAFT_STORE, 'readonly', (store) => store.getAll())
    return (records || [])
      .filter((draft) => draft.tenantId === tenantId && (!branchId || draft.branchId === branchId))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  },
}
