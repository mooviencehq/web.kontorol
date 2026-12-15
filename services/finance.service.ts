import api from './api'

export const financeService = {
  list: async (params?: any) => { const res = await api.get('/finance', { params }); return res.data.data },
  get: async (id: string) => { const res = await api.get(`/finance/${id}`); return res.data.data },
  summary: async () => { const res = await api.get('/finance/summary'); return res.data.data },
  expensesByCategory: async () => { const res = await api.get('/finance/expenses/by-category'); return res.data.data },
  incomeBySource: async () => { const res = await api.get('/finance/income/by-source'); return res.data.data },
  create: async (payload: any) => { const res = await api.post('/finance', payload); return res.data.data },
  update: async (id: string, payload: any) => { const res = await api.put(`/finance/${id}`, payload); return res.data.data },
  remove: async (id: string) => { await api.delete(`/finance/${id}`) },
  wallet: async () => { const res = await api.get('/finance/wallet'); return res.data.data },
  requestWithdrawal: async (payload: any) => { const res = await api.post('/finance/wallet/withdrawals', payload); return res.data.data },
  cancelWithdrawal: async (id: string) => { const res = await api.post(`/finance/wallet/withdrawals/${id}/cancel`); return res.data.data },
}

export default financeService