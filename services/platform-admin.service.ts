import api from './api'

export const platformAdminService = {
  supportTickets: async (params?: any) => { const res = await api.get('/platform-admin/support-tickets', { params }); return res.data.data },
  createSupportTicket: async (payload: any) => { const res = await api.post('/platform-admin/support-tickets', payload); return res.data.data },
  updateSupportTicket: async (id: string, payload: any) => { const res = await api.put(`/platform-admin/support-tickets/${id}`, payload); return res.data.data },
  tenants: async (params?: any) => { const res = await api.get('/platform-admin/tenants', { params }); return res.data.data },
  tenant: async (id: string) => { const res = await api.get(`/platform-admin/tenants/${id}`); return res.data.data },
  suspendTenant: async (id: string) => { const res = await api.post(`/platform-admin/tenants/${id}/suspend`); return res.data.data },
  activateTenant: async (id: string) => { const res = await api.post(`/platform-admin/tenants/${id}/activate`); return res.data.data },
  stats: async () => { const res = await api.get('/platform-admin/stats'); return res.data.data },
  get: async (id: string) => { const res = await api.get(`/platform-admin/${id}`); return res.data.data },
  remove: async (id: string) => { await api.delete(`/platform-admin/${id}`) },
}

export default platformAdminService