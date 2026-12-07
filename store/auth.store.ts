import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { AuthUser, LoginCredentials, RegisterPayload } from '@/types'
import { authService } from '@/services/auth.service'
import { useToastStore } from './toast.store'
import { handleSuccess } from '@/lib/error-handler'

interface AuthState {
  user: AuthUser | null
  accessToken: string | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null
  login: (credentials: LoginCredentials) => Promise<AuthUser | null>
  register: (payload: RegisterPayload) => Promise<{ userId: string; email: string; requiresEmailVerification: boolean; tenantId?: string }>
  logout: () => Promise<void>
  setAccessToken: (token: string | null) => void
  setUser: (user: AuthUser | null) => void
  clearError: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      login: async (credentials) => {
        set({ isLoading: true, error: null })
        try {
          const data = await authService.login(credentials)
          if (data.requiresOtp) {
            set({ isLoading: false })
            const err: any = new Error('Verification code required')
            err.requiresOtp = true
            err.email = data.email || credentials.email
            throw err
          }
          set({
            user: data.user ?? null,
            accessToken: data.accessToken ?? null,
            isAuthenticated: true,
            isLoading: false,
          })
          if (typeof window !== 'undefined' && data.accessToken) {
            localStorage.setItem('kontorol_access_token', data.accessToken)
          }
          handleSuccess('Welcome back!')
          return data.user ?? null
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Login failed'
          set({ isLoading: false, error: message })
          throw error
        }
      },

      register: async (payload) => {
        set({ isLoading: true, error: null })
        try {
          const data = await authService.register(payload)
          set({ isLoading: false })
          handleSuccess('Account created. Please verify your email.')
          return data
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Registration failed'
          set({ isLoading: false, error: message })
          throw error
        }
      },

      logout: async () => {
        try {
          await authService.logout()
        } catch {
          // ignore
        }
        set({ user: null, accessToken: null, isAuthenticated: false, error: null })
        if (typeof window !== 'undefined') {
          localStorage.removeItem('kontorol_access_token')
        }
        useToastStore.getState().push('Logged out', 'info')
      },

      setAccessToken: (token) => {
        set({ accessToken: token, isAuthenticated: Boolean(token) })
        if (typeof window !== 'undefined') {
          if (token) localStorage.setItem('kontorol_access_token', token)
          else localStorage.removeItem('kontorol_access_token')
        }
      },

      setUser: (user) => set({ user, isAuthenticated: Boolean(user) }),

      clearError: () => set({ error: null }),
    }),
    {
      name: 'kontorol-auth',
      partialize: (state) => ({ user: state.user, accessToken: state.accessToken, isAuthenticated: state.isAuthenticated }),
    },
  ),
)