import { create } from 'zustand'
import type { AuthUser, LoginCredentials, LoginResponse, RegisterPayload } from '@/types'
import { authService } from '@/services/auth.service'
import { useToastStore } from './toast.store'
import { handleSuccess } from '@/lib/error-handler'

interface AuthState {
  user: AuthUser | null
  accessToken: string | null
  isAuthenticated: boolean
  isLoading: boolean
  /** True while the silent-refresh bootstrap is in flight. */
  initializing: boolean
  /** True once the silent-refresh bootstrap has finished (success or not). */
  initialized: boolean
  error: string | null
  initialize: () => Promise<void>
  login: (credentials: LoginCredentials) => Promise<AuthUser | null>
  completeMfa: (mfaToken: string, code: string) => Promise<AuthUser | null>
  register: (payload: RegisterPayload) => Promise<{ userId: string; email: string; requiresEmailVerification: boolean; tenantId?: string; emailSent?: boolean; emailDeliveryError?: string }>
  logout: () => Promise<void>
  setAccessToken: (token: string | null) => void
  setUser: (user: AuthUser | null) => void
  clearError: () => void
}

/**
 * The access token is deliberately kept in memory only. The refresh token lives
 * in an httpOnly cookie, and a page reload restores the session through
 * `initialize()` — so an XSS bug cannot read a long-lived credential.
 */
export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,
  isLoading: false,
  initializing: false,
  initialized: false,
  error: null,

  initialize: async () => {
    // Guard against double-invocation (Strict Mode, layout + page effects):
    // two concurrent refreshes would rotate the token twice and sign out.
    if (get().initialized || get().initializing) return

    // Already authenticated in this tab (client-side navigation).
    if (get().accessToken) {
      set({ initialized: true })
      return
    }

    set({ initializing: true })
    try {
      const { accessToken } = await authService.refresh()
      // Store the token before /auth/me: otherwise the request goes out without
      // an Authorization header, 401s, and the interceptor rotates the refresh
      // token a second time on every page load.
      set({ accessToken, isAuthenticated: true })
      const user = await authService.me()
      set({ user, isAuthenticated: true })
    } catch {
      set({ accessToken: null, user: null, isAuthenticated: false })
    } finally {
      set({ initializing: false, initialized: true })
    }
  },

  login: async (credentials) => {
    set({ isLoading: true, error: null })
    try {
      const data = await authService.login(credentials)
      return await applyLoginResult(data, credentials.email, set)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Login failed'
      set({ isLoading: false, error: message })
      throw error
    }
  },

  completeMfa: async (mfaToken, code) => {
    set({ isLoading: true, error: null })
    try {
      const data = await authService.verifyMfa(mfaToken, code)
      return await applyLoginResult(data, undefined, set)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Verification failed'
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
      // The local session is cleared regardless of the network result.
    }
    set({ user: null, accessToken: null, isAuthenticated: false, error: null, initializing: false, initialized: true })
    useToastStore.getState().push('Logged out', 'info')
  },

  setAccessToken: (token) => {
    set({ accessToken: token, isAuthenticated: Boolean(token) })
  },

  setUser: (user) => set({ user, isAuthenticated: Boolean(user) }),

  clearError: () => set({ error: null }),
}))

async function applyLoginResult(
  data: LoginResponse,
  fallbackEmail: string | undefined,
  set: (partial: Partial<AuthState>) => void,
): Promise<AuthUser | null> {
  if (data.requiresOtp) {
    set({ isLoading: false })
    const err: any = new Error('Verification code required')
    err.requiresOtp = true
    err.email = data.email || fallbackEmail
    throw err
  }

  if (data.requiresMfa) {
    set({ isLoading: false })
    const err: any = new Error('Authenticator code required')
    err.requiresMfa = true
    err.mfaToken = data.mfaToken
    err.email = data.email || fallbackEmail
    throw err
  }

  if (!data.accessToken || !data.user) {
    set({ isLoading: false })
    throw new Error('Login failed')
  }

  set({
    user: data.user,
    accessToken: data.accessToken,
    isAuthenticated: true,
    isLoading: false,
    initializing: false,
    initialized: true,
  })
  handleSuccess('Welcome back!')
  return data.user
}
