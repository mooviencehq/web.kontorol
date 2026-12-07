import api from './api'

export const paymentService = {
  initialize: async (payload: any) => { const res = await api.post('/payments/initialize', payload); return res.data.data },
  verify: async (reference: string) => { const res = await api.get(`/payments/verify/${reference}`); return res.data.data },
  webhook: async (payload: any) => { const res = await api.post('/payments/webhook', payload); return res.data.data },
  provider: async () => { const res = await api.get('/payments/provider'); return res.data.data },
}

export default paymentService