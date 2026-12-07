import api from './api'

export const purchasesService = {
  list: async (params?: any) => { const res = await api.get('/purchases', { params }); return res.data.data },
  get: async (id: string) => { const res = await api.get(`/purchases/${id}`); return res.data.data },
  create: async (payload: any) => { const res = await api.post('/purchases', payload); return res.data.data },
  approve: async (id: string) => { const res = await api.post(`/purchases/${id}/approve`); return res.data.data },
  receive: async (id: string, payload?: any) => { const res = await api.post(`/purchases/${id}/receive`, payload); return res.data.data },
  cancel: async (id: string) => { const res = await api.post(`/purchases/${id}/cancel`); return res.data.data },
  return: async (id: string, payload?: any) => { const res = await api.post(`/purchases/${id}/return`, payload); return res.data.data },
  update: async (id: string, payload: any) => { const res = await api.put(`/purchases/${id}`, payload); return res.data.data },
  remove: async (id: string) => { await api.delete(`/purchases/${id}`) },
}

export default purchasesService