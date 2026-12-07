import api from './api'

export const businessService = {
  list: async (params?: any) => { const res = await api.get('/businesses', { params }); return res.data.data },
  get: async (id: string) => { const res = await api.get(`/businesses/${id}`); return res.data.data },
  getBySlug: async (slug: string) => { const res = await api.get(`/businesses/slug/${slug}`); return res.data.data },
  create: async (payload: any) => { const res = await api.post('/businesses', payload); return res.data.data },
  update: async (id: string, payload: any) => { const res = await api.patch(`/businesses/${id}`, payload); return res.data.data },
  remove: async (id: string) => { await api.delete(`/businesses/${id}`) },
}

export default businessService