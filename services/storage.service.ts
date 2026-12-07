import api from './api'

export const storageService = {
  upload: async (formData: FormData) => { const res = await api.post('/storage/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } }); return res.data.data },
  remove: async (publicId: string) => { await api.delete(`/storage/${publicId}`) },
  provider: async () => { const res = await api.get('/storage/provider'); return res.data.data },
}

export default storageService