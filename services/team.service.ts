import api from './api'

export const teamService = {
  list: async (params?: any) => { const res = await api.get('/team', { params }); return res.data.data },
  get: async (id: string) => { const res = await api.get(`/team/${id}`); return res.data.data },
  create: async (payload: any) => { const res = await api.post('/team', payload); return res.data.data },
  invite: async (payload: any) => { const res = await api.post('/team/invite', payload); return res.data.data },
  updateRole: async (id: string, payload: any) => { const res = await api.put(`/team/${id}/role`, payload); return res.data.data },
  suspend: async (id: string) => { const res = await api.post(`/team/${id}/suspend`); return res.data.data },
  reactivate: async (id: string) => { const res = await api.post(`/team/${id}/reactivate`); return res.data.data },
  update: async (id: string, payload: any) => { const res = await api.put(`/team/${id}`, payload); return res.data.data },
  remove: async (id: string) => { await api.delete(`/team/${id}`) },
}

export default teamService