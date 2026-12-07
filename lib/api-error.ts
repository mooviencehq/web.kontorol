import type { ApiErrorShape } from '@/types'

export class ApiError extends Error implements ApiErrorShape {
  status?: number
  errors?: Record<string, string[]>
  requestId?: string

  constructor(message: string, init?: Partial<ApiErrorShape>) {
    super(message)
    this.name = 'ApiError'
    if (init) {
      this.status = init.status
      this.errors = init.errors
      this.requestId = init.requestId
    }
  }
}