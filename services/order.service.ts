import api from './api'
import type { Order, OrderItemInput, PaginatedQuery } from '@/types'

export interface PosOrderCheckoutInput {
  paymentMethod: 'cash' | 'bank_transfer' | 'card'
  confirmedPayment: true
  paymentReference?: string
}

export const orderService = {
  list: async (params?: PaginatedQuery & { branchId?: string }) => {
    const res = await api.get('/orders', { params })
    return res.data.data as Order[]
  },
  get: async (id: string) => {
    const res = await api.get(`/orders/${id}`)
    return res.data.data as Order
  },
  posEligible: async (branchId: string) => {
    const res = await api.get('/orders/pos-eligible', { params: { branchId } })
    return res.data.data as Order[]
  },
  checkoutPosOrder: async (id: string, branchId: string, payload: PosOrderCheckoutInput) => {
    const res = await api.post(`/orders/${id}/checkout`, payload, { params: { branchId } })
    return res.data.data
  },
  create: async (payload: Omit<Partial<Order>, 'items'> & { items?: OrderItemInput[] }) => {
    const res = await api.post('/orders', payload)
    return res.data.data as Order
  },
  update: async (id: string, payload: Partial<Order>) => {
    const res = await api.put(`/orders/${id}`, payload)
    return res.data.data as Order
  },
  updateStatus: async (id: string, status: string) => {
    const res = await api.put(`/orders/${id}/status`, { status })
    return res.data.data as Order
  },
  refund: async (id: string, payload?: { reason?: string }) => {
    const res = await api.post(`/orders/${id}/refund`, payload)
    return res.data.data as Order
  },
  markReady: async (id: string, payload?: { notes?: string }) => {
    const res = await api.post(`/orders/${id}/mark-ready`, payload)
    return res.data.data as Order
  },
  cancel: async (id: string, payload?: { reason?: string }) => {
    const res = await api.post(`/orders/${id}/cancel`, payload)
    return res.data.data as Order
  },
  printReceipt: async (id: string) => {
    const res = await api.post(`/orders/${id}/print-receipt`)
    return res.data.data
  },
  remove: async (id: string) => {
    await api.delete(`/orders/${id}`)
  },
}

export default orderService