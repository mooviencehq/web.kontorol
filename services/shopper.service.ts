import axios from 'axios'
import { API_BASE_URL, default as api } from './api'
import { ApiError } from '@/lib/api-error'

export type ShopperAccount = {
  id: string
  storeSlug: string
  name: string
  email: string
  phone: string
  address: string
  city: string
  status: 'active' | 'blocked'
  notifications: { orderUpdates: boolean; offers: boolean }
  createdAt: string
  lastLoginAt: string | null
}

export type ShopperOrderItem = { productId?: string; productName: string; quantity: number; unitPrice: number; total: number }

export type ShopperOrder = {
  id: string
  orderNumber?: string
  status?: string
  paymentStatus?: string
  paymentMethod?: string
  currency?: string
  subtotal?: number
  deliveryFee?: number
  tax?: number
  total?: number
  createdAt: string
  updatedAt?: string
  customerName?: string
  deliveryMode?: string | null
  deliveryZone?: string | null
  items: ShopperOrderItem[]
}

export type TenantShopperAccount = ShopperAccount & { orderCount: number; spent: number; lastOrderAt: string | null }

/** Fired after the shopper token or cached account changes. */
export const SHOPPER_EVENT = 'kontorol:shopper-changed'

const tokenKey = (storeSlug: string) => `kontorol.shopper-token.${storeSlug}`
const cacheKey = (storeSlug: string) => `kontorol.shopper-account.${storeSlug}`

export function getShopperToken(storeSlug: string): string | null {
  if (typeof window === 'undefined') return null
  try { return window.localStorage.getItem(tokenKey(storeSlug)) } catch { return null }
}

export function setShopperToken(storeSlug: string, token: string | null) {
  if (typeof window === 'undefined') return
  try {
    if (token) window.localStorage.setItem(tokenKey(storeSlug), token)
    else window.localStorage.removeItem(tokenKey(storeSlug))
  } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(SHOPPER_EVENT))
}

export function readCachedShopper(storeSlug: string): ShopperAccount | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(cacheKey(storeSlug))
    return raw ? (JSON.parse(raw) as ShopperAccount) : null
  } catch { return null }
}

export function cacheShopper(storeSlug: string, account: ShopperAccount | null) {
  if (typeof window === 'undefined') return
  try {
    if (account) window.localStorage.setItem(cacheKey(storeSlug), JSON.stringify(account))
    else window.localStorage.removeItem(cacheKey(storeSlug))
  } catch { /* storage blocked */ }
  window.dispatchEvent(new Event(SHOPPER_EVENT))
}

/** Shopper calls use their own client so a 401 never triggers the business refresh flow. */
const shopperApi = axios.create({ baseURL: API_BASE_URL, timeout: 30000 })

function unwrap<T>(response: { data?: { data?: T } }): T {
  return (response.data?.data ?? null) as T
}

function toApiError(error: any): ApiError {
  const data = error?.response?.data
  return new ApiError(data?.message || error?.message || 'Something went wrong', {
    status: error?.response?.status,
    errors: data?.errors,
    requestId: data?.meta?.requestId,
  })
}

async function call<T>(request: () => Promise<{ data?: { data?: T } }>): Promise<T> {
  try {
    return unwrap<T>(await request())
  } catch (error) {
    throw toApiError(error)
  }
}

function auth(storeSlug: string) {
  const token = getShopperToken(storeSlug)
  return token ? { headers: { Authorization: `Bearer ${token}` } } : {}
}

export const shopperService = {
  register: (storeSlug: string, payload: { name: string; email: string; phone?: string; password: string }) =>
    call<{ accessToken: string; account: ShopperAccount }>(() =>
      shopperApi.post(`/shopper/public/${encodeURIComponent(storeSlug)}/register`, payload)),

  login: (storeSlug: string, payload: { email: string; password: string }) =>
    call<{ accessToken: string; account: ShopperAccount }>(() =>
      shopperApi.post(`/shopper/public/${encodeURIComponent(storeSlug)}/login`, payload)),

  me: (storeSlug: string) =>
    call<ShopperAccount>(() => shopperApi.get('/shopper/me', auth(storeSlug))),

  updateProfile: (storeSlug: string, payload: {
    name?: string; phone?: string; address?: string; city?: string
    notifications?: { orderUpdates?: boolean; offers?: boolean }
  }) => call<ShopperAccount>(() => shopperApi.put('/shopper/me', payload, auth(storeSlug))),

  changePassword: (storeSlug: string, payload: { currentPassword: string; newPassword: string }) =>
    call<{ updated: boolean }>(() => shopperApi.post('/shopper/me/password', payload, auth(storeSlug))),

  myOrders: (storeSlug: string) =>
    call<ShopperOrder[]>(() => shopperApi.get('/shopper/me/orders', auth(storeSlug))),

  linkOrder: (storeSlug: string, orderId: string) =>
    call<{ linked: boolean; orderId: string }>(() =>
      shopperApi.post('/shopper/me/orders', { orderId }, auth(storeSlug))),

  removeMe: (storeSlug: string) =>
    call<{ deleted: boolean }>(() => shopperApi.delete('/shopper/me', auth(storeSlug))),

  // Business-side management uses the signed-in business session.
  tenantAccounts: async (params?: { search?: string; status?: string }) => {
    const response = await api.get('/shopper/tenant/accounts', { params })
    return (response.data.data || []) as TenantShopperAccount[]
  },

  setAccountStatus: async (id: string, status: 'active' | 'blocked') => {
    const response = await api.patch(`/shopper/tenant/accounts/${id}/status`, { status })
    return response.data.data as ShopperAccount
  },

  removeAccount: async (id: string) => {
    const response = await api.delete(`/shopper/tenant/accounts/${id}`)
    return response.data.data as { deleted: boolean }
  },
}

export default shopperService
