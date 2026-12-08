'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth.store'

const PLATFORM_ROLES = ['platform_admin', 'support_agent', 'billing_admin']

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const initialized = useAuthStore((s) => s.initialized)
  const initializing = useAuthStore((s) => s.initializing)
  const accessToken = useAuthStore((s) => s.accessToken)
  const user = useAuthStore((s) => s.user)
  const initialize = useAuthStore((s) => s.initialize)

  useEffect(() => {
    void initialize()
  }, [initialize])

  useEffect(() => {
    if (!initialized) return

    if (!accessToken) {
      router.replace('/auth/login')
      return
    }

    if (user?.mustChangePassword) {
      if (pathname !== '/auth/change-password') router.replace('/auth/change-password')
      return
    }

    const isPlatform = Array.isArray(user?.roles) && user!.roles.some((role) => PLATFORM_ROLES.includes(role))
    if (user?.roles?.includes('business_owner') && user.onboardingCompleted === false) {
      if (pathname !== '/onboarding/business') router.replace('/onboarding/business')
      return
    }
    if (user && !isPlatform && (!user.firstName || !user.lastName || !user.businessName)) {
      if (pathname !== '/auth/profile') router.replace('/auth/profile')
    }
  }, [initialized, accessToken, user, pathname, router])

  if (!initialized || initializing || !accessToken) return null
  return <>{children}</>
}
