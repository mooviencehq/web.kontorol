import api from './api'

export const reportsService = {
  list: async (params?: any) => { const res = await api.get('/reports', { params }); return res.data.data },
  get: async (id: string) => { const res = await api.get(`/reports/${id}`); return res.data.data },
  salesSummary: async (params?: any) => { const res = await api.get('/reports/sales-summary', { params }); return res.data.data },
  inventoryValuation: async (params?: any) => { const res = await api.get('/reports/inventory-valuation', { params }); return res.data.data },
  topProducts: async (params?: any) => { const res = await api.get('/reports/top-products', { params }); return res.data.data },
  lowStock: async (params?: any) => { const res = await api.get('/reports/low-stock', { params }); return res.data.data },
  taxReport: async (params?: any) => { const res = await api.get('/reports/tax-report', { params }); return res.data.data },
  profitLoss: async (params?: any) => { const res = await api.get('/reports/profit-loss', { params }); return res.data.data },
  balanceSheet: async (params?: any) => { const res = await api.get('/reports/balance-sheet', { params }); return res.data.data },
  cashFlow: async (params?: any) => { const res = await api.get('/reports/cash-flow', { params }); return res.data.data },
  schedules: async () => { const res = await api.get('/reports/schedules'); return res.data.data },
  sendScheduleNow: async (id: string) => { const res = await api.post(`/reports/schedules/${id}/send-now`); return res.data },
  create: async (payload: any) => { const res = await api.post('/reports', payload); return res.data.data },
  update: async (id: string, payload: any) => { const res = await api.put(`/reports/${id}`, payload); return res.data.data },
  remove: async (id: string) => { await api.delete(`/reports/${id}`) },
}

export default reportsService