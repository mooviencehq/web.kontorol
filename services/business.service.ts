import api from './api'
import type { PlanOverview, Tenant } from '@/types'

export const businessService = {
  list: async (params?: any) => { const res = await api.get('/businesses', { params }); return res.data.data },
  get: async (id: string) => { const res = await api.get(`/businesses/${id}`); return res.data.data as Tenant },
  getBySlug: async (slug: string) => { const res = await api.get(`/businesses/slug/${slug}`); return res.data.data as Tenant },
  create: async (payload: any) => { const res = await api.post('/businesses', payload); return res.data.data },
  update: async (id: string, payload: any) => { const res = await api.patch(`/businesses/${id}`, payload); return res.data.data },
  remove: async (id: string) => { await api.delete(`/businesses/${id}`) },

  plan: async (): Promise<PlanOverview> => {
    const res = await api.get('/businesses/plan')
    return res.data.data as PlanOverview
  },

  onboarding: async () => {
    const res = await api.get('/businesses/me/onboarding')
    return res.data.data
  },

  receiptBrand: async () => {
    const res = await api.get('/businesses/me/receipt-brand')
    return res.data.data
  },

  completeOnboarding: async (payload: Record<string, unknown>) => {
    const res = await api.put('/businesses/me/onboarding', payload)
    return res.data.data
  },

  /**
   * Free plans apply at once. Paid plans return `requiresPayment` and a
   * Paystack `checkout`; the plan changes only after verifyPlanPayment.
   */
  changePlan: async (plan: string): Promise<PlanOverview & { requiresPayment?: boolean; checkout?: { authorizationUrl: string; reference: string; plan: string; amount: number } }> => {
    const res = await api.patch('/businesses/plan', { plan })
    return res.data.data
  },
  verifyPlanPayment: async (reference: string): Promise<PlanOverview & { paymentStatus?: string }> => {
    const res = await api.post('/businesses/plan/verify', { reference })
    return res.data.data
  },
}

export default businessService
