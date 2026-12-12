import api from './api'
import type { Branch, Tenant } from '@/types'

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

  branches: async (tenantId: string): Promise<Branch[]> => {
    const res = await api.get(`/tenants/${tenantId}/branches`)
    const data = res.data?.data
    return (Array.isArray(data) ? data : data?.items ?? []) as Branch[]
  },
  createBranch: async (tenantId: string, payload: Partial<Branch>) => {
    const res = await api.post(`/tenants/${tenantId}/branches`, payload)
    return res.data.data as Branch
  },
  updateBranch: async (branchId: string, payload: Partial<Branch>) => {
    const res = await api.put(`/tenants/branches/${branchId}`, payload)
    return res.data.data as Branch
  },
  removeBranch: async (branchId: string) => {
    await api.delete(`/tenants/branches/${branchId}`)
  },

  notifications: async (id: string) => {
    const res = await api.get(`/tenants/${id}/notifications`)
    return res.data.data
  },
  unreadCount: async (id: string) => {
    const res = await api.get(`/tenants/${id}/notifications/unread-count`)
    return res.data.data
  },
  markNotificationRead: async (tenantId: string, notificationId: string) => {
    const res = await api.post(`/tenants/${tenantId}/notifications/${notificationId}/read`)
    return res.data.data
  },
  markAllNotificationsRead: async (tenantId: string) => {
    const res = await api.post(`/tenants/${tenantId}/notifications/read-all`)
    return res.data.data
  },
}

export default tenantService
