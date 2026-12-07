'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Check } from 'lucide-react'
import { useAuthStore } from '@/store/auth.store'
import { authService } from '@/services/auth.service'
import { handleSuccess, handleError } from '@/lib/error-handler'

export default function ProfilePage() {
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const [firstName, setFirstName] = useState(user?.firstName || '')
  const [lastName, setLastName] = useState(user?.lastName || '')
  const [businessName, setBusinessName] = useState(user?.businessName || '')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName || '')
      setLastName(user.lastName || '')
      setBusinessName(user.businessName || '')
    }
  }, [user])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    try {
      const updated = await authService.updateProfile({
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim() || undefined,
        businessName: businessName.trim() || undefined,
      })
      setUser(updated)
      handleSuccess('Profile updated')
      const slug = updated.tenantSlug || user?.tenantSlug
      const role = (updated.roles && updated.roles[0]) || 'business_owner'
      if (slug) {
        router.push(`/workspace/${encodeURIComponent(slug)}/dashboard?role=${encodeURIComponent(role)}`)
      } else {
        router.push('/')
      }
    } catch (error: any) {
      handleError(error?.message || 'Failed to update profile')
    } finally {
      setLoading(false)
    }
  }

  function skip() {
    const slug = user?.tenantSlug
    const role = (user?.roles && user.roles[0]) || 'business_owner'
    if (slug) {
      router.push(`/workspace/${encodeURIComponent(slug)}/dashboard?role=${encodeURIComponent(role)}`)
    } else {
      router.push('/auth/login')
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-art-panel">
        <Link href="/" className="brand auth-brand"><span className="brand-mark" />kontorol</Link>
        <div className="auth-art-content">
          <div className="auth-quote-mark">✳</div>
          <blockquote>Almost there.<br /><em>Let&apos;s finish your profile.</em></blockquote>
        </div>
      </section>
      <section className="auth-form-panel">
        <div className="auth-form-wrap">
          <span className="eyebrow">COMPLETE YOUR PROFILE</span>
          <h1>Your business,<br />in better focus.</h1>
          <p className="auth-intro">Confirm your details before entering your workspace.</p>
          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="firstName">First name</label>
            <input id="firstName" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
            <label htmlFor="lastName">Last name</label>
            <input id="lastName" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
            <label htmlFor="businessName">Business name</label>
            <input id="businessName" value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
            <button className="button-primary auth-submit" type="submit" disabled={loading}>
              {loading ? 'Saving...' : 'Continue to dashboard'} <ArrowRight size={16} />
            </button>
          </form>
          <button className="auth-secondary-action" type="button" onClick={skip}>
            Skip for now
          </button>
        </div>
      </section>
    </main>
  )
}
