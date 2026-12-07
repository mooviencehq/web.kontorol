import api from './api'

export const posService = {
  list: async (params?: any) => { const res = await api.get('/pos', { params }); return res.data.data },
  get: async (id: string) => { const res = await api.get(`/pos/${id}`); return res.data.data },
  held: async () => { const res = await api.get('/pos/held'); return res.data.data },
  todaySummary: async () => { const res = await api.get('/pos/today-summary'); return res.data.data },
  create: async (payload: any) => { const res = await api.post('/pos', payload); return res.data.data },
  hold: async (id: string, payload?: any) => { const res = await api.post(`/pos/${id}/hold`, payload); return res.data.data },
  resume: async (id: string) => { const res = await api.post(`/pos/${id}/resume`); return res.data.data },
  refund: async (id: string, payload?: any) => { const res = await api.post(`/pos/${id}/refund`, payload); return res.data.data },
  return: async (id: string, payload?: any) => { const res = await api.post(`/pos/${id}/return`, payload); return res.data.data },
  reconcileDrawer: async (payload: any) => { const res = await api.post('/pos/cash-drawer/reconcile', payload); return res.data.data },
  update: async (id: string, payload: any) => { const res = await api.put(`/pos/${id}`, payload); return res.data.data },
  remove: async (id: string) => { await api.delete(`/pos/${id}`) },
}

export default posService