'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CircleAlert, Sparkles, X } from 'lucide-react'
import { useAuthStore } from '@/store/auth.store'
import { authService } from '@/services/auth.service'
import { workspaceHome } from '../redirect'

type Step = 'credentials' | 'otp' | 'mfa'

export default function LoginPage() {
  const router = useRouter()
  const login = useAuthStore((s) => s.login)
  const completeMfa = useAuthStore((s) => s.completeMfa)
  const setUser = useAuthStore((s) => s.setUser)
  const setAccessToken = useAuthStore((s) => s.setAccessToken)
  const isLoading = useAuthStore((s) => s.isLoading)

  const [step, setStep] = useState<Step>('credentials')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [mfaCode, setMfaCode] = useState('')
  const [mfaToken, setMfaToken] = useState<string | null>(null)
  const [pendingEmail, setPendingEmail] = useState<string | null>(null)
  const [toast, setToast] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(() => setToast(''), 3000)
    return () => window.clearTimeout(timeout)
  }, [toast])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    if (params.get('reset')) setNotice('Password updated. Sign in with your new password.')
    else if (params.get('verified')) setNotice('Email verified. You can sign in now.')
  }, [])

  function showToast(message: string) {
    setToast(message)
  }

  function resetToCredentials() {
    setStep('credentials')
    setPendingEmail(null)
    setMfaToken(null)
    setOtp('')
    setMfaCode('')
    setToast('')
  }

  async function handleCredentialsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    try {
      const user = await login({ email: email.trim().toLowerCase(), password })
      if (user) router.push(workspaceHome(user))
    } catch (error: any) {
      if (error?.requiresOtp) {
        setPendingEmail(error.email || email.trim().toLowerCase())
        setToast('')
        setStep('otp')
        return
      }
      if (error?.requiresMfa) {
        setMfaToken(error.mfaToken || null)
        setPendingEmail(error.email || email.trim().toLowerCase())
        setStep('mfa')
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
      if (data.requiresMfa && data.mfaToken) {
        setMfaToken(data.mfaToken)
        setStep('mfa')
        return
      }
      if (data.accessToken) {
        setAccessToken(data.accessToken)
        if (data.user) setUser(data.user)
        router.push(workspaceHome(data.user))
      }
    } catch (error: any) {
      showToast(error?.message || 'That verification code is incorrect. Please try again.')
    }
  }

  async function handleMfaSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!mfaToken) return
    try {
      const user = await completeMfa(mfaToken, mfaCode.trim())
      if (user) router.push(workspaceHome(user))
    } catch (error: any) {
      showToast(error?.message || 'That authentication code is incorrect. Please try again.')
    }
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
              {notice ? <p className="auth-form-notice">{notice}</p> : null}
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
                <div className="field-row">
                  <label htmlFor="password">Password</label>
                  <Link href="/auth/forgot-password" className="field-link">Forgot password?</Link>
                </div>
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
          ) : step === 'otp' ? (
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
              <button className="auth-secondary-action" type="button" onClick={resetToCredentials}>
                <ArrowLeft size={14} /> Use a different email
              </button>
            </>
          ) : (
            <>
              <span className="eyebrow">TWO-FACTOR AUTHENTICATION</span>
              <h1>Prove it&apos;s<br />you.</h1>
              <p className="auth-intro">
                Enter the 6-digit code from your authenticator app, or one of your recovery codes.
              </p>
              <form className="login-form" onSubmit={handleMfaSubmit}>
                <label htmlFor="mfaCode">Authentication code</label>
                <input
                  id="mfaCode"
                  name="mfaCode"
                  type="text"
                  inputMode="text"
                  autoComplete="one-time-code"
                  maxLength={12}
                  placeholder="Enter your code"
                  value={mfaCode}
                  onChange={(event) => setMfaCode(event.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 12))}
                  required
                />
                <button className="button-primary auth-submit" type="submit" disabled={isLoading}>
                  {isLoading ? 'Verifying...' : 'Verify and sign in'} <ArrowRight size={16} />
                </button>
              </form>
              <button className="auth-secondary-action" type="button" onClick={resetToCredentials}>
                <ArrowLeft size={14} /> Start over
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
