import type { BusinessRole } from '@/features/business-dashboard/roles'

export interface AuthUser {
  id: string
  email: string
  firstName?: string
  lastName?: string
  roles: string[]
  permissions: string[]
  tenantId?: string
  tenantSlug?: string
  businessName?: string
  mfaEnabled?: boolean
}

export interface LoginCredentials {
  email: string
  password: string
  mfaCode?: string
}

export interface RegisterPayload {
  email: string
  password: string
  firstName: string
  lastName: string
  businessName?: string
  tenantSlug?: string
  role?: BusinessRole | string
  plan?: 'Starter' | 'Essentials' | 'Growth' | 'Enterprise'
}

export interface AuthTokens {
  accessToken: string
  expiresIn: number
}

export interface LoginResponse {
  accessToken?: string
  expiresIn?: number
  user?: AuthUser
  requiresOtp?: boolean
  email?: string
  requiresMfa?: boolean
}

export interface RegisterResponse {
  userId: string
  email: string
  requiresEmailVerification: boolean
  tenantId?: string
}

export interface MfaChallengeResponse {
  requiresMfa: true
}

export type AuthResponse =
  | { status: 'success'; message: string; data: LoginResponse }
  | { status: 'error'; message: string; data?: { requiresMfa: true }; errors?: Record<string, string[]> }