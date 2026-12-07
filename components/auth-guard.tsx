'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth.store'
import { authService } from '@/services/auth.service'

export default function AuthGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const accessToken = useAuthStore((s) => s.accessToken)
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const setAccessToken = useAuthStore((s) => s.setAccessToken)
  const [hydrated, setHydrated] = useState(false)
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    const persist = (useAuthStore as any).persist
    if (persist?.hasHydrated?.()) {
      setHydrated(true)
      return
    }
    const unsub = persist?.onFinishHydration?.(() => setHydrated(true))
    return () => {
      if (typeof unsub === 'function') unsub()
    }
  }, [])

  useEffect(() => {
    if (!hydrated) return
    // If we have a token but no user, fetch the profile.
    if (accessToken && !user && !checking) {
      setChecking(true)
      authService
        .me()
        .then((u) => {
          setUser(u)
          useAuthStore.setState({ isAuthenticated: true })
          const isPlatform = Array.isArray(u.roles) && (u.roles.includes('platform_admin') || u.roles.includes('support_agent') || u.roles.includes('billing_admin'))
          if (!isPlatform && (!u.firstName || !u.lastName || !u.businessName)) {
            router.replace('/auth/profile')
          }
        })
        .catch(() => {
          setAccessToken(null)
          setUser(null)
          if (typeof window !== 'undefined') localStorage.removeItem('kontorol_access_token')
          router.replace('/auth/login')
        })
        .finally(() => setChecking(false))
      return
    }
    if (!accessToken && !isAuthenticated) {
      router.replace('/auth/login')
    }
  }, [hydrated, accessToken, user, isAuthenticated, checking, router, setUser, setAccessToken])

  useEffect(() => {
    if (!hydrated || !user || checking) return
    const isPlatform = Array.isArray(user.roles) && (user.roles.includes('platform_admin') || user.roles.includes('support_agent') || user.roles.includes('billing_admin'))
    if (!isPlatform && (!user.firstName || !user.lastName || !user.businessName)) {
      router.replace('/auth/profile')
    }
  }, [hydrated, user, checking, router])

  if (!hydrated || checking) return null
  if (!accessToken && !isAuthenticated) return null
  return <>{children}</>
}