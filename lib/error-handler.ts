import { AxiosError } from 'axios'
import type { ApiResponse } from '@/types'
import { ApiError } from './api-error'
import { useToastStore } from '@/store/toast.store'

export function extractErrorMessage(error: unknown, fallback = 'Something went wrong'): string {
  if (error instanceof ApiError) return error.message || fallback
  if (error instanceof AxiosError) {
    const data = error.response?.data as ApiResponse | undefined
    if (data?.message) return data.message
    if (error.message) return error.message
  }
  if (error instanceof Error) return error.message || fallback
  if (typeof error === 'string') return error
  return fallback
}

export function normalizeError(error: unknown, fallback?: string): ApiError {
  if (error instanceof ApiError) return error

  if (error instanceof AxiosError) {
    const data = error.response?.data as ApiResponse | undefined
    return new ApiError(data?.message || error.message || fallback || 'Something went wrong', {
      status: error.response?.status,
      errors: data?.errors,
      requestId: data?.meta?.requestId,
    })
  }

  if (error instanceof Error) {
    return new ApiError(error.message || fallback || 'Something went wrong')
  }

  return new ApiError(fallback || 'Something went wrong')
}

export function handleError(error: unknown, fallback?: string): string {
  const apiError = normalizeError(error, fallback)
  const message = apiError.message
  try {
    useToastStore.getState().push(message, 'error')
  } catch {
    // store may not be available during SSR
  }
  return message
}

export function handleSuccess(message: string): void {
  try {
    useToastStore.getState().push(message, 'success')
  } catch {
    // ignore
  }
}