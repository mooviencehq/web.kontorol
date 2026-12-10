'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { ArrowRight, LayoutDashboard } from 'lucide-react'
import { useAuthStore } from '@/store/auth.store'
import { workspaceHome } from '@/features/auth/redirect'

/** Restores the session (refresh cookie) so marketing pages can tell whether
 * a visitor is already signed in. */
function useMarketingSession() {
  const user = useAuthStore((s) => s.user)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  const initialized = useAuthStore((s) => s.initialized)
  const initialize = useAuthStore((s) => s.initialize)

  useEffect(() => {
    void initialize()
  }, [initialize])

  return { user, ready: initialized, signedIn: initialized && isAuthenticated && Boolean(user) }
}

export function MarketingNavActions() {
  const { user, ready, signedIn } = useMarketingSession()

  return (
    <div className="nav-actions">
      {!ready ? (
        <span className="nav-auth-placeholder" aria-hidden="true" />
      ) : signedIn ? (
        <Link href={workspaceHome(user)} className="button-primary nav-cta">
          Dashboard <LayoutDashboard size={16} />
        </Link>
      ) : (
        <>
          <Link href="/auth/login" className="nav-login">Log in</Link>
          <Link href="/auth/signup" className="button-primary nav-cta">Get started <ArrowRight size={16} /></Link>
        </>
      )}
    </div>
  )
}

export function MarketingMobileAuthLinks() {
  const { user, ready, signedIn } = useMarketingSession()

  if (!ready) return null
  if (signedIn) {
    return <Link href={workspaceHome(user)}>Dashboard</Link>
  }

  return (
    <>
      <Link href="/auth/login">Log in</Link>
      <Link href="/auth/signup">Get started</Link>
    </>
  )
}
