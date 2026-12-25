import axios, { AxiosError, AxiosRequestConfig } from 'axios'
import { ApiError } from '@/lib/api-error'
import { useAuthStore } from '@/store/auth.store'
import { useToastStore } from '@/store/toast.store'
import type { ApiResponse } from '@/types'

export const API_BASE_URL =
  (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL) ||
  ''

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
})

// Request interceptor: attach bearer token (memory only; never persisted)
api.interceptors.request.use((config) => {
  // The instance defaults to JSON. If that stays on a FormData request axios
  // stringifies the form (the server then sees an empty `{file:{}}` body), so
  // drop it and let the browser set multipart/form-data with its boundary.
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    config.headers.delete('Content-Type')
  }

  const token = useAuthStore.getState().accessToken
  if (token && !config.headers?.Authorization) {
    config.headers = config.headers || {}
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Refresh queue
let isRefreshing = false
let refreshQueue: Array<(token: string | null) => void> = []

function processQueue(token: string | null) {
  refreshQueue.forEach((cb) => cb(token))
  refreshQueue = []
}

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiResponse>) => {
    const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean }

    // Attempt refresh on 401 (once)
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/refresh') &&
      !originalRequest.url?.includes('/auth/login')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          refreshQueue.push((token) => {
            if (token) {
              originalRequest.headers = originalRequest.headers || {}
              originalRequest.headers.Authorization = `Bearer ${token}`
              resolve(api(originalRequest))
            } else {
              reject(error)
            }
          })
        })
      }

      originalRequest._retry = true
      isRefreshing = true

      try {
        const res = await axios.post(
          `${API_BASE_URL}/auth/refresh`,
          {},
          { withCredentials: true },
        )
        const newToken = res.data?.data?.accessToken as string | undefined
        if (newToken) {
          useAuthStore.getState().setAccessToken(newToken)
          processQueue(newToken)
          originalRequest.headers = originalRequest.headers || {}
          originalRequest.headers.Authorization = `Bearer ${newToken}`
          return api(originalRequest)
        }
        processQueue(null)
        useAuthStore.getState().setUser(null)
        return Promise.reject(error)
      } catch (refreshError) {
        processQueue(null)
        useAuthStore.getState().setUser(null)
        useAuthStore.getState().setAccessToken(null)
        return Promise.reject(refreshError)
      } finally {
        isRefreshing = false
      }
    }

    // Normalize error
    const data = error.response?.data
    const apiError = new ApiError(data?.message || error.message || 'Something went wrong', {
      status: error.response?.status,
      errors: data?.errors,
      requestId: data?.meta?.requestId,
    })

    // Session bootstrap endpoints fail routinely when logged out; stay quiet.
    const silent = /\/auth\/(refresh|me)$/.test(originalRequest?.url || '')

    // Toast (avoid duplicate noise for 401 handled above)
    if (!silent) {
      try {
        useToastStore.getState().push(apiError.message, 'error')
      } catch {
        // ignore during SSR
      }
    }

    return Promise.reject(apiError)
  },
)

export default api