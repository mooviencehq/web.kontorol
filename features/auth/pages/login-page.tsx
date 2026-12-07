'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CircleAlert, Sparkles, X } from 'lucide-react'
import { useAuthStore } from '@/store/auth.store'
import { authService } from '@/services/auth.service'

export default function LoginPage() {
  const router = useRouter()
  const login = useAuthStore((s) => s.login)
  const setUser = useAuthStore((s) => s.setUser)
  const setAccessToken = useAuthStore((s) => s.setAccessToken)
  const isLoading = useAuthStore((s) => s.isLoading)

  const [step, setStep] = useState<'credentials' | 'otp'>('credentials')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [pendingEmail, setPendingEmail] = useState<string | null>(null)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(() => setToast(''), 3000)
    return () => window.clearTimeout(timeout)
  }, [toast])

  function showToast(message: string) {
    setToast(message)
  }

  async function handleCredentialsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      const user = await login({ email: email.trim().toLowerCase(), password })
      if (user) redirectByUser(user)
    } catch (error: any) {
      if (error?.requiresOtp) {
        setPendingEmail(error.email || email.trim().toLowerCase())
        setToast('')
        setStep('otp')
        return
      }
      showToast(error?.message || 'Email or password is incorrect.')
    }
  }

  async function handleOtpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!pendingEmail) return
    try {
      const data = await authService.verifyLoginOtp(pendingEmail, otp)
      if (data.accessToken) {
        setAccessToken(data.accessToken)
        if (data.user) setUser(data.user)
      }
      if (data.user) redirectByUser(data.user)
    } catch (error: any) {
      showToast(error?.message || 'That verification code is incorrect. Please try again.')
    }
  }

  function redirectByUser(user: { roles: string[]; tenantSlug?: string } | null) {
    if (!user) return
    const roles = user.roles || []
    if (roles.includes('platform_admin') || roles.includes('support_agent') || roles.includes('billing_admin')) {
      router.push('/platform-admin')
      return
    }
    const slug = user.tenantSlug
    const role = roles[0] || 'business_owner'
    if (!slug) {
      router.push('/')
      return
    }
    router.push(`/workspace/${encodeURIComponent(slug)}/dashboard?role=${encodeURIComponent(role)}`)
  }

  return (
    <main className="auth-page">
      <section className="auth-art-panel">
        <Link href="/" className="brand auth-brand"><span className="brand-mark" />kontorol</Link>
        <div className="auth-art-content">
          <div className="auth-quote-mark">“</div>
          <blockquote>Good business isn&apos;t<br />about doing more.<br /><em>It&apos;s about seeing more.</em></blockquote>
          <p>Bring every part of your business into focus, and find room to grow.</p>
          <div className="auth-art-metrics">
            <div><small>SALES THIS WEEK</small><b>₦4,826,500 <span>↗ 18.4%</span></b></div>
            <div className="metric-bars"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
          </div>
        </div>
        <div className="auth-art-footer"><span><Sparkles size={14} /> Built for business in motion</span><span>01 / 03</span></div>
        <div className="auth-decor decor-one" /><div className="auth-decor decor-two" />
      </section>
      <section className="auth-form-panel">
        <Link href="/" className="auth-back"><ArrowLeft size={15} /> Back to home</Link>
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand"><Link href="/" className="brand"><span className="brand-mark" />kontorol</Link></div>
          {step === 'credentials' ? (
            <>
              <span className="eyebrow">WELCOME BACK</span>
              <h1>Good to see you<br />again.</h1>
              <p className="auth-intro">Sign in to your Kontorol workspace.</p>
              <form className="login-form" onSubmit={handleCredentialsSubmit}>
                <label htmlFor="email">Email</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@business.com"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <button className="button-primary auth-submit" type="submit" disabled={isLoading}>
                  {isLoading ? 'Signing in...' : 'Sign in'} <ArrowRight size={16} />
                </button>
              </form>
              <p className="auth-signup">New to Kontorol? <Link href="/auth/signup">Create your account</Link></p>
            </>
          ) : (
            <>
              <span className="eyebrow">VERIFY YOUR IDENTITY</span>
              <h1>One more<br />step.</h1>
              <p className="auth-intro">Enter the verification code for <strong>{pendingEmail}</strong>.</p>
              <form className="login-form" onSubmit={handleOtpSubmit}>
                <label htmlFor="otp">One-time password</label>
                <input
                  id="otp"
                  name="otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  placeholder="Enter 6-digit code"
                  value={otp}
                  onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                />
                <button className="button-primary auth-submit" type="submit" disabled={isLoading}>
                  {isLoading ? 'Verifying...' : 'Verify and sign in'} <ArrowRight size={16} />
                </button>
              </form>
              <button
                className="auth-secondary-action"
                type="button"
                onClick={() => {
                  setStep('credentials')
                  setPendingEmail(null)
                  setOtp('')
                  setToast('')
                }}
              >
                <ArrowLeft size={14} /> Use a different email
              </button>
            </>
          )}
        </div>
        <div className="auth-legal"><span>© 2024 Kontorol</span><span><a href="#help">Help center</a><a href="#privacy">Privacy</a></span></div>
      </section>
      {toast && (
        <div className="toast-message toast-error" role="status">
          <span><CircleAlert size={14} /></span>
          {toast}
          <button aria-label="Dismiss notification" onClick={() => setToast('')}><X size={14} /></button>
        </div>
      )}
    </main>
  )
}