import api from './api'

export const missedSalesService = {
  list: async (params?: any) => { const res = await api.get('/missed-sales', { params }); return res.data.data },
  get: async (id: string) => { const res = await api.get(`/missed-sales/${id}`); return res.data.data },
  stats: async () => { const res = await api.get('/missed-sales/stats'); return res.data.data },
  create: async (payload: any) => { const res = await api.post('/missed-sales', payload); return res.data.data },
  match: async (id: string, payload?: any) => { const res = await api.post(`/missed-sales/${id}/match`, payload); return res.data.data },
  update: async (id: string, payload: any) => { const res = await api.put(`/missed-sales/${id}`, payload); return res.data.data },
  remove: async (id: string) => { await api.delete(`/missed-sales/${id}`) },
}

export default missedSalesService