import api from './api'

export const onlineStoreService = {
  list: async (params?: any) => { const res = await api.get('/online-store', { params }); return res.data.data },
  get: async (id: string) => { const res = await api.get(`/online-store/${id}`); return res.data.data },
  config: async () => { const res = await api.get('/online-store/config'); return res.data.data },
  updateConfig: async (payload: any) => { const res = await api.put('/online-store/config', payload); return res.data.data },
  products: async () => { const res = await api.get('/online-store/products'); return res.data.data },
  publish: async (payload: any) => { const res = await api.post('/online-store/products/publish', payload); return res.data.data },
  unpublish: async (payload: any) => { const res = await api.post('/online-store/products/unpublish', payload); return res.data.data },
  deliveryZones: async (payload: any) => { const res = await api.post('/online-store/delivery-zones', payload); return res.data.data },
  domainStatus: async () => { const res = await api.get('/online-store/domain'); return res.data.data },
  setDomain: async (domain: string) => { const res = await api.put('/online-store/domain', { domain }); return res.data.data },
  verifyDomain: async () => { const res = await api.post('/online-store/domain/verify'); return res.data.data },
  create: async (payload: any) => { const res = await api.post('/online-store', payload); return res.data.data },
  update: async (id: string, payload: any) => { const res = await api.put(`/online-store/${id}`, payload); return res.data.data },
  remove: async (id: string) => { await api.delete(`/online-store/${id}`) },

  publicProducts: async (tenantSlug: string, params?: any) => {
    const res = await api.get(`/online-store/public/${tenantSlug}`, { params })
    return res.data.data
  },
  publicConfig: async (tenantSlug: string) => {
    const res = await api.get(`/online-store/public/${tenantSlug}/config`)
    return res.data.data
  },
  publicOrder: async (tenantSlug: string, payload: any) => {
    const res = await api.post(`/online-store/public/${tenantSlug}/orders`, payload)
    return res.data.data
  },
  publicOrderStatus: async (tenantSlug: string, orderId: string) => {
    const res = await api.get(`/online-store/public/${tenantSlug}/orders/${orderId}`)
    return res.data.data
  },
  verifyPublicOrderPayment: async (tenantSlug: string, orderId: string) => {
    const res = await api.post(`/online-store/public/${tenantSlug}/orders/${orderId}/verify-payment`)
    return res.data.data
  },
}

export default onlineStoreService