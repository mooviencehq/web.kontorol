import api from './api'

export const storageService = {
  /** Uploads a file. The browser/axios sets the multipart boundary — do not force the header. */
  upload: async (formData: FormData) => {
    const res = await api.post('/storage/upload', formData)
    return res.data.data as { url: string; publicId?: string; provider?: string }
  },
  remove: async (publicId: string) => {
    await api.delete(`/storage/${encodeURIComponent(publicId)}`)
  },
  provider: async () => {
    const res = await api.get('/storage/provider')
    return res.data.data
  },
}

export default storageService
