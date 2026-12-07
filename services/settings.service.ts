import api from './api'

export const settingsService = {
  get: async () => {
    const res = await api.get('/settings')
    return res.data.data
  },
  update: async (payload: Record<string, unknown>) => {
    const res = await api.put('/settings', payload)
    return res.data.data
  },
}

export default settingsService