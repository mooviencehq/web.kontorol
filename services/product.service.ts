import api from './api'
import type { Product, StockMovement, PaginatedQuery } from '@/types'

export interface ProductListQuery extends PaginatedQuery {
  tenantId?: string
  branchId?: string
  onlyActive?: boolean
}

export const productService = {
  list: async (params?: ProductListQuery) => {
    const res = await api.get('/products', { params })
    return res.data.data as Product[]
  },
  get: async (id: string) => {
    const res = await api.get(`/products/${id}`)
    return res.data.data as Product
  },
  create: async (payload: Partial<Product>) => {
    const res = await api.post('/products', payload)
    return res.data.data as Product
  },
  update: async (id: string, payload: Partial<Product>) => {
    const res = await api.put(`/products/${id}`, payload)
    return res.data.data as Product
  },
  remove: async (id: string, tenantId?: string) => {
    await api.delete(`/products/${id}`, { params: tenantId ? { tenantId } : undefined })
  },
  search: async (query: string, branchId?: string, tenantId?: string) => {
    const res = await api.get('/products/search', { params: { query, branchId, tenantId } })
    return res.data.data as Product[]
  },
  lowStock: async () => {
    const res = await api.get('/products/low-stock')
    return res.data.data as Product[]
  },
  categories: async () => {
    const res = await api.get('/products/categories')
    return res.data.data as string[]
  },
  brands: async () => {
    const res = await api.get('/products/brands')
    return res.data.data as any
  },
  units: async () => {
    const res = await api.get('/products/units')
    return res.data.data as any
  },
  createBrand: async (payload: { name: string; slug?: string; description?: string; logoUrl?: string; website?: string }) => {
    const res = await api.post('/products/brands', payload)
    return res.data.data
  },
  createUnit: async (payload: { name: string; abbreviation: string; type?: string; conversionFactor?: number }) => {
    const res = await api.post('/products/units', payload)
    return res.data.data
  },
  stockIn: async (id: string, payload: { quantity: number; notes?: string; branchId?: string; tenantId?: string }) => {
    const res = await api.post(`/products/${id}/stock-in`, payload)
    return res.data.data as StockMovement
  },
  stockOut: async (id: string, payload: { quantity: number; notes?: string; branchId?: string; tenantId?: string }) => {
    const res = await api.post(`/products/${id}/stock-out`, payload)
    return res.data.data as StockMovement
  },
  transfer: async (id: string, payload: { quantity: number; fromBranchId: string; toBranchId: string; notes?: string; tenantId?: string }) => {
    const res = await api.post(`/products/${id}/transfer`, payload)
    return res.data.data
  },
  adjustStock: async (id: string, payload: { quantityChange: number; reason: string }) => {
    const res = await api.post(`/products/${id}/adjust`, payload)
    return res.data.data
  },
  recordDamaged: async (id: string, payload: { quantity: number; reason?: string; branchId?: string; notes?: string; tenantId?: string }) => {
    const res = await api.post(`/products/${id}/damaged`, payload)
    return res.data.data
  },
  recordExpired: async (id: string, payload: { quantity: number; expiryDate: string }) => {
    const res = await api.post(`/products/${id}/expired`, payload)
    return res.data.data
  },
  stockCounts: async () => {
    const res = await api.get('/products/stock-counts')
    return res.data.data
  },
  getStockCount: async (id: string) => {
    const res = await api.get(`/products/stock-counts/${id}`)
    return res.data.data
  },
  createStockCount: async (payload: { branchId?: string; status?: 'draft' | 'open'; notes?: string }) => {
    const res = await api.post('/products/stock-counts', payload)
    return res.data.data
  },
  openStockCount: async (id: string) => {
    const res = await api.post(`/products/stock-counts/${id}/open`)
    return res.data.data
  },
  saveStockCountLines: async (id: string, lines: Array<{ productId: string; countedQuantity: number }>) => {
    const res = await api.put(`/products/stock-counts/${id}/lines`, { lines })
    return res.data.data
  },
  completeStockCount: async (id: string) => {
    const res = await api.post(`/products/stock-counts/${id}/complete`)
    return res.data.data
  },
  importCsv: async (csv: string, branchId?: string) => {
    const res = await api.post('/products/import', { csv, branchId })
    return res.data.data
  },
  generateBarcode: async (id: string) => {
    const res = await api.post(`/products/${id}/barcode`)
    return res.data.data
  },
}

export default productService