import api from './api'

export const emailService = {
  send: async (payload: any) => { const res = await api.post('/email/send', payload); return res.data.data },
  provider: async () => { const res = await api.get('/email/provider'); return res.data.data },
}

export default emailService