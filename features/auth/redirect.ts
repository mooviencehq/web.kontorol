import type { AuthUser } from '@/types'

export const PLATFORM_ROLES = ['platform_admin', 'support_agent', 'billing_admin']

export function isPlatformUser(user: AuthUser | null | undefined): boolean {
  return Boolean(user?.roles?.some((role) => PLATFORM_ROLES.includes(role)))
}

/**
 * A business owner still owes us the business details (address, phone, logo,
 * branding) collected during setup. Until then the workspace stays locked.
 */
export function needsBusinessProfileSetup(user: AuthUser | null | undefined): boolean {
  if (!user || isPlatformUser(user) || !user.roles?.includes('business_owner')) return false
  if (typeof user.businessProfileComplete === 'boolean') return !user.businessProfileComplete
  return user.onboardingCompleted === false
}

/** Where a signed-in user should land after authentication. */
export function workspaceHome(user: AuthUser | null | undefined): string {
  if (!user) return '/'
  if (isPlatformUser(user)) return '/platform-admin'
  if (!user.tenantSlug) return '/'
  if (needsBusinessProfileSetup(user)) return '/onboarding/business'
  return `/workspace/${encodeURIComponent(user.tenantSlug)}/dashboard`
}
