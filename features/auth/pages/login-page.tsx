'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CircleAlert, Sparkles, X } from 'lucide-react'
import { mockOtp, mockUsers, type MockAccount } from '@/features/auth/mock-users'

export default function LoginPage() {
  const router = useRouter()
  const [step, setStep] = useState<'credentials' | 'otp'>('credentials')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')
  const [pendingAccount, setPendingAccount] = useState<MockAccount | null>(null)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(() => setToast(''), 3000)
    return () => window.clearTimeout(timeout)
  }, [toast])

  function showToast(message: string) {
    setToast(message)
  }

  function handleCredentialsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const account = mockUsers.find(
      (user) => user.email === email.trim().toLowerCase() && user.password === password,
    )

    if (!account) {
      showToast('Email or password is incorrect. Check MOCK-DATA.md for demo accounts.')
      return
    }

    setPendingAccount(account)
    setToast('')
    setStep('otp')
  }

  function handleOtpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (otp !== mockOtp || !pendingAccount) {
      showToast('That verification code is incorrect. Please try again.')
      return
    }

    if (pendingAccount.role === 'platform_admin') {
      router.push('/platform-admin')
      return
    }

    router.push(
      `/workspace/${encodeURIComponent(pendingAccount.tenantSlug)}/dashboard?role=${pendingAccount.role}`,
    )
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
              <p className="auth-demo-note">Use a demo account listed in MOCK-DATA.md.</p>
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
                <button className="button-primary auth-submit" type="submit">
                  Connect authentication to sign in <ArrowRight size={16} />
                </button>
              </form>
              <p className="auth-signup">New to Kontorol? <Link href="/auth/signup">Create your account</Link></p>
            </>
          ) : (
            <>
              <span className="eyebrow">VERIFY YOUR EMAIL</span>
              <h1>One more<br />step.</h1>
              <p className="auth-intro">Enter the verification code for <strong>{pendingAccount?.email}</strong>.</p>
              <p className="auth-demo-note">Use the demo OTP listed in MOCK-DATA.md.</p>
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
                <button className="button-primary auth-submit" type="submit">
                  Verify OTP and sign in <ArrowRight size={16} />
                </button>
              </form>
              <button
                className="auth-secondary-action"
                type="button"
                onClick={() => {
                  setStep('credentials')
                  setPendingAccount(null)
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
