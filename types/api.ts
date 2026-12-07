export type ApiStatus = 'success' | 'error'

export interface PaginationMeta {
  page: number
  limit: number
  totalItems: number
  totalPages: number
}

export interface ApiResponseMeta {
  requestId: string
  timestamp: string
  pagination?: PaginationMeta
}

export interface ApiResponse<T = unknown> {
  status: ApiStatus
  message: string
  data?: T
  errors?: Record<string, string[]>
  meta?: ApiResponseMeta
}

export interface PaginatedQuery {
  page?: number
  limit?: number
  search?: string
  sortBy?: string
  sortOrder?: 'ASC' | 'DESC'
}

export interface ApiErrorShape {
  status?: number
  message: string
  errors?: Record<string, string[]>
  requestId?: string
}