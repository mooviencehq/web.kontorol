import api from './api'

export const cashRegisterService = {
  list: async (params?: any) => { const res = await api.get('/cash-register', { params }); return res.data.data },
  get: async (id: string) => { const res = await api.get(`/cash-register/${id}`); return res.data.data },
  current: async () => { const res = await api.get('/cash-register/current'); return res.data.data },
  create: async (payload: any) => { const res = await api.post('/cash-register', payload); return res.data.data },
  open: async (payload: any) => { const res = await api.post('/cash-register/open', payload); return res.data.data },
  close: async (id: string, payload?: any) => { const res = await api.post(`/cash-register/${id}/close`, payload); return res.data.data },
  reconcile: async (id: string, payload?: any) => { const res = await api.post(`/cash-register/${id}/reconcile`, payload); return res.data.data },
  addMovement: async (id: string, payload: { type: 'deposit' | 'withdrawal'; amount: number; reason: string }) => {
    const res = await api.post(`/cash-register/${id}/movements`, payload)
    return res.data.data
  },
  update: async (id: string, payload: any) => { const res = await api.put(`/cash-register/${id}`, payload); return res.data.data },
  remove: async (id: string) => { await api.delete(`/cash-register/${id}`) },
}

export default cashRegisterService