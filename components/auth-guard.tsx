'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth.store'
import { needsBusinessProfileSetup } from '@/features/auth/redirect'

type AuthGuardProps = {
  children: React.ReactNode
  /** Shown while the session bootstraps, instead of a blank page. */
  fallback?: React.ReactNode
}

export default function AuthGuard({ children, fallback = null }: AuthGuardProps) {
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

    if (needsBusinessProfileSetup(user)) {
      if (pathname !== '/onboarding/business') router.replace('/onboarding/business')
      return
    }
  }, [initialized, accessToken, user, pathname, router])

  if (!initialized || initializing || !accessToken) return <>{fallback}</>
  return <>{children}</>
}
