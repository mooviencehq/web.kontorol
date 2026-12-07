import api from './api'

export const dashboardService = {
  overview: async () => {
    const res = await api.get('/dashboard/overview')
    return res.data.data
  },
  salesChart: async (params?: Record<string, unknown>) => {
    const res = await api.get('/dashboard/sales-chart', { params })
    return res.data.data
  },
  topProducts: async () => {
    const res = await api.get('/dashboard/top-products')
    return res.data.data
  },
  lowStock: async () => {
    const res = await api.get('/dashboard/low-stock')
    return res.data.data
  },
}

export default dashboardService