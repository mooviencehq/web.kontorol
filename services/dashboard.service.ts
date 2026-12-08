import api from './api'

export const dashboardService = {
  overview: async (params?: Record<string, unknown>) => {
    const res = await api.get('/dashboard/overview', { params })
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
  lowStock: async (params?: Record<string, unknown>) => {
    const res = await api.get('/dashboard/low-stock', { params })
    return res.data.data
  },
}

export default dashboardService