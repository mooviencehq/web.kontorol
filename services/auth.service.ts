import api from './api'
import type {
  AuthSession,
  AuthUser,
  LoginCredentials,
  LoginResponse,
  MfaEnrollment,
  RegisterPayload,
  RegisterResponse,
} from '@/types'

function unwrapLogin(body: any): LoginResponse {
  if (body?.status === 'error') {
    const err: any = new Error(body.message || 'Request failed')
    err.errors = body.errors
    if (body.data?.requiresMfa) err.requiresMfa = true
    throw err
  }
  return body.data as LoginResponse
}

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
    return unwrapLogin(res.data)
  },

  async verifyLoginOtp(email: string, otp: string): Promise<LoginResponse> {
    const res = await api.post('/auth/verify-login-otp', { email, otp })
    return unwrapLogin(res.data)
  },

  async verifyMfa(mfaToken: string, code: string): Promise<LoginResponse> {
    const res = await api.post('/auth/verify-mfa', { mfaToken, code })
    return unwrapLogin(res.data)
  },

  async register(payload: RegisterPayload): Promise<RegisterResponse> {
    const res = await api.post('/auth/register', payload)
    return res.data.data as RegisterResponse
  },

  async refresh(): Promise<{ accessToken: string; expiresIn: number }> {
    const res = await api.post('/auth/refresh')
    const body = res.data
    if (body?.status === 'error' || !body?.data?.accessToken) {
      const err: any = new Error(body?.message || 'No active session')
      err.status = res.status
      throw err
    }
    return body.data
  },

  async logout(): Promise<void> {
    await api.post('/auth/logout')
  },

  async forgotPassword(email: string): Promise<string> {
    const res = await api.post('/auth/forgot-password', { email })
    return res.data?.message || 'If the email exists, a reset code has been sent.'
  },

  async resetPassword(otp: string, newPassword: string): Promise<void> {
    const res = await api.post('/auth/reset-password', { otp, newPassword })
    if (res.data?.status === 'error') {
      const err: any = new Error(res.data.message || 'Reset failed')
      err.errors = res.data.errors
      throw err
    }
  },

  async verifyEmail(otp: string): Promise<void> {
    const res = await api.post('/auth/verify-email', { otp })
    if (res.data?.status === 'error') {
      const err: any = new Error(res.data.message || 'Verification failed')
      err.errors = res.data.errors
      throw err
    }
  },

  async resendVerification(email: string): Promise<{ emailSent: boolean; emailDeliveryError?: string }> {
    const res = await api.post('/auth/resend-verification', { email })
    if (res.data?.status === 'error') {
      const err: any = new Error(res.data.message || 'Could not resend the verification code')
      err.errors = res.data.errors
      throw err
    }
    return {
      emailSent: Boolean(res.data?.data?.emailSent),
      emailDeliveryError: res.data?.data?.emailDeliveryError,
    }
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const res = await api.post('/auth/change-password', { currentPassword, newPassword })
    if (res.data?.status === 'error') {
      const err: any = new Error(res.data.message || 'Password change failed')
      err.errors = res.data.errors
      throw err
    }
  },

  async mfaEnable(code?: string): Promise<MfaEnrollment> {
    const res = await api.post('/auth/mfa/enable', code ? { code } : {})
    if (res.data?.status === 'error') {
      const err: any = new Error(res.data.message || 'Could not update MFA')
      err.errors = res.data.errors
      throw err
    }
    return res.data.data as MfaEnrollment
  },

  async mfaDisable(password: string): Promise<void> {
    const res = await api.post('/auth/mfa/disable', { password })
    if (res.data?.status === 'error') {
      const err: any = new Error(res.data.message || 'Could not disable MFA')
      err.errors = res.data.errors
      throw err
    }
  },

  async sessions(): Promise<AuthSession[]> {
    const res = await api.get('/auth/sessions')
    return (res.data?.data?.items ?? []) as AuthSession[]
  },

  async revokeSession(id: string): Promise<void> {
    await api.delete(`/auth/sessions/${encodeURIComponent(id)}`)
  },

  async revokeAllSessions(): Promise<number> {
    const res = await api.post('/auth/sessions/revoke-all')
    return Number(res.data?.data?.revoked ?? 0)
  },
}

export default authService
