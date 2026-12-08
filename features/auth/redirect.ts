import type { AuthUser } from '@/types'

export const PLATFORM_ROLES = ['platform_admin', 'support_agent', 'billing_admin']

export function isPlatformUser(user: AuthUser | null | undefined): boolean {
  return Boolean(user?.roles?.some((role) => PLATFORM_ROLES.includes(role)))
}

/** Where a signed-in user should land after authentication. */
export function workspaceHome(user: AuthUser | null | undefined): string {
  if (!user) return '/'
  if (isPlatformUser(user)) return '/platform-admin'
  if (!user.tenantSlug) return '/'
  if (user.roles?.includes('business_owner') && user.onboardingCompleted === false) {
    return '/onboarding/business'
  }
  return `/workspace/${encodeURIComponent(user.tenantSlug)}/dashboard`
}
