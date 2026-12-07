import api from './api'
import type {
  LoginCredentials,
  RegisterPayload,
  LoginResponse,
  RegisterResponse,
  AuthUser,
} from '@/types'

export const authService = {
  async updateProfile(payload: { firstName?: string; lastName?: string; businessName?: string }): Promise<AuthUser> {
    const res = await api.put('/auth/profile', payload)
    const body = res.data
    if (body?.status === 'error') {
      const err: any = new Error(body.message || 'Update failed')
      err.status = res.status
      throw err
    }
    return body.data.user as AuthUser
  },

  async me(): Promise<AuthUser> {
    const res = await api.get('/auth/me')
    const body = res.data
    if (body?.status === 'error') {
      const err: any = new Error(body.message || 'Not authenticated')
      err.status = res.status
      throw err
    }
    return body.data.user as AuthUser
  },

  async login(credentials: LoginCredentials): Promise<LoginResponse> {
    const res = await api.post('/auth/login', credentials)
    const body = res.data
    if (body?.status === 'error') {
      const err: any = new Error(body.message || 'Login failed')
      err.status = res.status
      err.errors = body.errors
      if (body.data?.requiresMfa) err.requiresMfa = true
      throw err
    }
    return body.data as LoginResponse
  },

  async verifyLoginOtp(email: string, otp: string): Promise<LoginResponse> {
    const res = await api.post('/auth/verify-login-otp', { email, otp })
    const body = res.data
    if (body?.status === 'error') {
      const err: any = new Error(body.message || 'Verification failed')
      err.status = res.status
      err.errors = body.errors
      throw err
    }
    return body.data as LoginResponse
  },

  async register(payload: RegisterPayload): Promise<RegisterResponse> {
    const res = await api.post('/auth/register', payload)
    return res.data.data as RegisterResponse
  },

  async refresh(): Promise<{ accessToken: string; expiresIn: number }> {
    const res = await api.post('/auth/refresh')
    return res.data.data
  },

  async logout(): Promise<void> {
    await api.post('/auth/logout')
  },

  async forgotPassword(email: string): Promise<void> {
    await api.post('/auth/forgot-password', { email })
  },

  async resetPassword(otp: string, newPassword: string): Promise<void> {
    await api.post('/auth/reset-password', { otp, newPassword })
  },

  async verifyEmail(otp: string): Promise<void> {
    await api.post('/auth/verify-email', { otp })
  },

  async resendVerification(email: string): Promise<void> {
    await api.post('/auth/resend-verification', { email })
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await api.post('/auth/change-password', { currentPassword, newPassword })
  },
}

export default authService