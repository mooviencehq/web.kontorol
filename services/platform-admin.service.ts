import api from './api'

export const platformAdminService = {
  supportTickets: async (params?: any) => { const res = await api.get('/platform-admin/support-tickets', { params }); return res.data.data },
  createSupportTicket: async (payload: any) => { const res = await api.post('/platform-admin/support-tickets', payload); return res.data.data },
  updateSupportTicket: async (id: string, payload: any) => { const res = await api.put(`/platform-admin/support-tickets/${id}`, payload); return res.data.data },
  users: async (params?: any) => { const res = await api.get('/platform-admin/users', { params }); return res.data.data },
  tenants: async (params?: any) => { const res = await api.get('/platform-admin/tenants', { params }); return res.data.data },
  tenant: async (id: string) => { const res = await api.get(`/platform-admin/tenants/${id}`); return res.data.data },
  suspendTenant: async (id: string, reason?: string) => { const res = await api.post(`/platform-admin/tenants/${id}/suspend`, { reason }); return res.data.data },
  withdrawals: async (params?: { status?: string; page?: number; limit?: number }) => { const res = await api.get('/platform-admin/withdrawals', { params }); return res.data.data },
  processWithdrawal: async (id: string, payload: { status: 'approved' | 'processing' | 'paid' | 'rejected'; note?: string; payoutReference?: string }) => { const res = await api.put(`/platform-admin/withdrawals/${id}/status`, payload); return res.data.data },
  settings: async () => { const res = await api.get('/platform-admin/settings'); return res.data.data },
  updateSettings: async (payload: Record<string, string | null>) => { const res = await api.put('/platform-admin/settings', payload); return res.data.data },
  auditLogs: async (params?: { page?: number; limit?: number; tenantId?: string; action?: string; search?: string }) => { const res = await api.get('/platform-admin/audit-logs', { params }); return res.data.data },
  activateTenant: async (id: string) => { const res = await api.post(`/platform-admin/tenants/${id}/activate`); return res.data.data },
  stats: async () => { const res = await api.get('/platform-admin/stats'); return res.data.data },
  analytics: async () => { const res = await api.get('/platform-admin/analytics'); return res.data.data },
  categories: async (params?: any) => { const res = await api.get('/platform-admin/categories', { params }); return res.data.data },
  createCategory: async (payload: any) => { const res = await api.post('/platform-admin/categories', payload); return res.data.data },
  updateCategory: async (id: string, payload: any) => { const res = await api.put(`/platform-admin/categories/${id}`, payload); return res.data.data },
  deleteCategory: async (id: string) => { await api.delete(`/platform-admin/categories/${id}`) },
  configs: async (params?: any) => { const res = await api.get('/platform-admin/configs', { params }); return res.data.data },
  createConfig: async (payload: any) => { const res = await api.post('/platform-admin/configs', payload); return res.data.data },
  updateConfig: async (id: string, payload: any) => { const res = await api.put(`/platform-admin/configs/${id}`, payload); return res.data.data },
  deleteConfig: async (id: string) => { await api.delete(`/platform-admin/configs/${id}`) },
  get: async (id: string) => { const res = await api.get(`/platform-admin/${id}`); return res.data.data },
  remove: async (id: string) => { await api.delete(`/platform-admin/${id}`) },
}

export default platformAdminService