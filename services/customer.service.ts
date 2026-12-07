import api from './api'
import type { Customer, PaginatedQuery } from '@/types'

export const customerService = {
  list: async (params?: PaginatedQuery) => {
    const res = await api.get('/customers', { params })
    return res.data.data as Customer[]
  },
  get: async (id: string) => {
    const res = await api.get(`/customers/${id}`)
    return res.data.data as Customer
  },
  create: async (payload: Partial<Customer>) => {
    const res = await api.post('/customers', payload)
    return res.data.data as Customer
  },
  update: async (id: string, payload: Partial<Customer>) => {
    const res = await api.put(`/customers/${id}`, payload)
    return res.data.data as Customer
  },
  remove: async (id: string) => {
    await api.delete(`/customers/${id}`)
  },
}

export default customerService