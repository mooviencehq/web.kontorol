import api from './api'
import type { Supplier, PaginatedQuery } from '@/types'

export const supplierService = {
  list: async (params?: PaginatedQuery) => {
    const res = await api.get('/suppliers', { params })
    return res.data.data as Supplier[]
  },
  get: async (id: string) => {
    const res = await api.get(`/suppliers/${id}`)
    return res.data.data as Supplier
  },
  create: async (payload: Partial<Supplier>) => {
    const res = await api.post('/suppliers', payload)
    return res.data.data as Supplier
  },
  update: async (id: string, payload: Partial<Supplier>) => {
    const res = await api.put(`/suppliers/${id}`, payload)
    return res.data.data as Supplier
  },
  recordPayment: async (id: string, payload: { amount: number; reference?: string; method?: string; notes?: string; paidAt?: string }) => {
    const res = await api.post(`/suppliers/${id}/payment`, payload)
    return res.data.data
  },
  statement: async (id: string) => {
    const res = await api.get(`/suppliers/${id}/statement`)
    return res.data.data
  },
  remove: async (id: string) => {
    await api.delete(`/suppliers/${id}`)
  },
}

export default supplierService