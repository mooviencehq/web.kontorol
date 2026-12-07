import api from './api'
import type { Product, StockMovement, PaginatedQuery } from '@/types'

export const productService = {
  list: async (params?: PaginatedQuery) => {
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
  remove: async (id: string) => {
    await api.delete(`/products/${id}`)
  },
  search: async (query: string) => {
    const res = await api.get('/products/search', { params: { q: query } })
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
  stockIn: async (id: string, payload: { quantity: number; reason?: string; branchId?: string }) => {
    const res = await api.post(`/products/${id}/stock-in`, payload)
    return res.data.data as StockMovement
  },
  stockOut: async (id: string, payload: { quantity: number; reason?: string; branchId?: string }) => {
    const res = await api.post(`/products/${id}/stock-out`, payload)
    return res.data.data as StockMovement
  },
}

export default productService