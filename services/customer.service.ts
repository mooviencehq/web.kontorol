import api from './api'
import type { Customer, PaginatedQuery } from '@/types'

export interface CustomerListQuery extends PaginatedQuery {
  branchId?: string
  status?: string
}

export const customerService = {
  list: async (params?: CustomerListQuery) => {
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
  adjustCredit: async (id: string, payload: { amount: number; reason?: string; type?: string; reference?: string }) => {
    const res = await api.post(`/customers/${id}/adjust-credit`, payload)
    return res.data.data
  },
  statement: async (id: string) => {
    const res = await api.get(`/customers/${id}/statement`)
    return res.data.data
  },
  groups: async () => {
    const res = await api.get('/customers/groups')
    return res.data.data
  },
  createGroup: async (payload: { name: string; description?: string }) => {
    const res = await api.post('/customers/groups', payload)
    return res.data.data
  },
  updateGroup: async (id: string, payload: { name?: string; description?: string }) => {
    const res = await api.put(`/customers/groups/${id}`, payload)
    return res.data.data
  },
  removeGroup: async (id: string) => {
    await api.delete(`/customers/groups/${id}`)
  },
  remove: async (id: string) => {
    await api.delete(`/customers/${id}`)
  },
}

export default customerService