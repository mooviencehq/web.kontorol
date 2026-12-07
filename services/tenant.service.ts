import api from './api'
import type { Tenant } from '@/types'

export const tenantService = {
  list: async () => {
    const res = await api.get('/tenants')
    return res.data.data as Tenant[]
  },
  get: async (id: string) => {
    const res = await api.get(`/tenants/${id}`)
    return res.data.data as Tenant
  },
  getBySlug: async (slug: string) => {
    const res = await api.get(`/tenants/slug/${slug}`)
    return res.data.data as Tenant
  },
  create: async (payload: Partial<Tenant>) => {
    const res = await api.post('/tenants', payload)
    return res.data.data as Tenant
  },
  update: async (id: string, payload: Partial<Tenant>) => {
    const res = await api.put(`/tenants/${id}`, payload)
    return res.data.data as Tenant
  },
  branches: async (id: string) => {
    const res = await api.get(`/tenants/${id}/branches`)
    return res.data.data
  },
  notifications: async (id: string) => {
    const res = await api.get(`/tenants/${id}/notifications`)
    return res.data.data
  },
  unreadCount: async (id: string) => {
    const res = await api.get(`/tenants/${id}/notifications/unread-count`)
    return res.data.data
  },
}

export default tenantService