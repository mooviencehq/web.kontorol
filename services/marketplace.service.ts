import api from './api'

export const marketplaceService = {
  list: async (params?: any) => { const res = await api.get('/marketplace', { params }); return res.data.data },
  get: async (id: string) => { const res = await api.get(`/marketplace/${id}`); return res.data.data },
  create: async (payload: any) => { const res = await api.post('/marketplace', payload); return res.data.data },
  connect: async (payload: any) => { const res = await api.post('/marketplace/connect', payload); return res.data.data },
  sync: async (id: string) => { const res = await api.post(`/marketplace/${id}/sync`); return res.data.data },
  disconnect: async (id: string) => { const res = await api.post(`/marketplace/${id}/disconnect`); return res.data.data },
  mapProducts: async (id: string, payload: any) => { const res = await api.post(`/marketplace/${id}/map-products`, payload); return res.data.data },
  orders: async (id: string) => { const res = await api.get(`/marketplace/${id}/orders`); return res.data.data },
  update: async (id: string, payload: any) => { const res = await api.put(`/marketplace/${id}`, payload); return res.data.data },
  rotateWebhookSecret: async (id: string) => { const res = await api.post(`/marketplace/${id}/rotate-webhook-secret`); return res.data.data },
  remove: async (id: string) => { await api.delete(`/marketplace/${id}`) },
}

export default marketplaceService