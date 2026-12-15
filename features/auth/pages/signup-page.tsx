'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, ShieldCheck } from 'lucide-react'
import { useAuthStore } from '@/store/auth.store'
import { authService } from '@/services/auth.service'

export default function SignupPage() {
  const router = useRouter()
  const register = useAuthStore((s) => s.register)
  const isLoading = useAuthStore((s) => s.isLoading)

  const [step, setStep] = useState<'details' | 'otp'>('details')
  const [fullName, setFullName] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [otp, setOtp] = useState('')
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [resending, setResending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    const [firstName, ...rest] = fullName.trim().split(/\s+/)
    const lastName = rest.join(' ') || firstName
    try {
      const result = await register({
        email: email.trim().toLowerCase(),
        password,
        firstName: firstName || 'User',
        lastName,
        businessName: businessName.trim() || undefined,
      })
      setRegisteredEmail(email.trim().toLowerCase())
      setStep('otp')
      if (result.emailSent === false) {
        setError(result.emailDeliveryError || 'Account created, but the verification email could not be sent.')
      } else {
        setNotice('A verification code has been sent to your email.')
      }
    } catch (err: any) {
      setError(err?.message || 'Could not create your account.')
    }
  }

  async function handleOtpSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    try {
      await authService.verifyEmail(otp)
      router.push('/auth/login?verified=1')
    } catch (err: any) {
      setError(err?.message || 'That verification code is incorrect. Please try again.')
    }
  }

  async function resend() {
    if (!registeredEmail) return
    setError('')
    setNotice('')
    setResending(true)
    try {
      const result = await authService.resendVerification(registeredEmail)
      if (result.emailSent) setNotice('A new verification code is on its way.')
      else setError(result.emailDeliveryError || 'The verification code was created, but the email could not be sent.')
    } catch (err: any) {
      setError(err?.message || 'Could not resend the code.')
    } finally {
      setResending(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-art-panel">
        <Link href="/" className="brand auth-brand"><span className="brand-mark" />kontorol</Link>
        <div className="auth-art-content">
          <div className="auth-quote-mark">✳</div>
          <blockquote>One clear view.<br /><em>Every possibility.</em></blockquote>
          <p>Everything you need to run a more connected business, from day one.</p>
          <div className="signup-perks">
            <div><span><Check size={14} /></span><div><b>Free for 30 days</b><small>Explore every essential feature.</small></div></div>
            <div><span><Check size={14} /></span><div><b>Set up in minutes</b><small>Bring your team and products along.</small></div></div>
            <div><span><Check size={14} /></span><div><b>Your data stays yours</b><small>Secure, private, and always accessible.</small></div></div>
          </div>
        </div>
        <div className="auth-art-footer"><span><ShieldCheck size={14} /> Secure by design</span><span>02 / 03</span></div>
        <div className="auth-decor decor-one" /><div className="auth-decor decor-two" />
      </section>
      <section className="auth-form-panel">
        <Link href="/" className="auth-back"><ArrowLeft size={15} /> Back to home</Link>
        <div className="auth-form-wrap signup-form-wrap">
          <div className="auth-mobile-brand"><Link href="/" className="brand"><span className="brand-mark" />kontorol</Link></div>
          <span className="eyebrow">LET&apos;S GET YOU STARTED</span>
          <h1>Your business,<br />in better focus.</h1>
          <p className="auth-intro">
            {step === 'details'
              ? 'Create your business workspace.'
              : `Enter the verification code sent to ${registeredEmail}.`}
          </p>
          {step === 'details' ? (
            <form className="login-form" onSubmit={handleSubmit}>
              <label htmlFor="name">Your name</label>
              <input id="name" name="name" placeholder="e.g. Amara Okafor" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              <label htmlFor="business">Business name</label>
              <input id="business" name="business" placeholder="e.g. FreshMart Stores" autoComplete="organization" value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
              <label htmlFor="email">Work email</label>
              <input id="email" name="email" type="email" placeholder="you@business.com" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <label htmlFor="password">Create a password</label>
              <input id="password" name="password" type="password" placeholder="At least 8 characters" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
              <label className="terms-check"><input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} required /> <span>I agree to the <a href="#terms">Terms of Service</a> and <a href="#privacy">Privacy Policy</a>.</span></label>
              <button className="button-primary auth-submit" type="submit" disabled={isLoading || !accepted}>
                {isLoading ? 'Creating account...' : 'Create account'} <ArrowRight size={16} />
              </button>
            </form>
          ) : (
            <form className="login-form" onSubmit={handleOtpSubmit}>
              <label htmlFor="otp">One-time password</label>
              <input id="otp" name="otp" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="Enter 6-digit code" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} required />
              <button className="button-primary auth-submit" type="submit" disabled={isLoading}>
                {isLoading ? 'Verifying...' : 'Verify email'} <ArrowRight size={16} />
              </button>
            </form>
          )}
          {step === 'otp' ? (
            <button className="auth-secondary-action" type="button" onClick={resend} disabled={resending}>
              {resending ? 'Sending a new code...' : 'Resend verification code'}
            </button>
          ) : null}
          {error ? <p className="auth-form-error">{error}</p> : null}
          {notice ? <p className="auth-form-notice">{notice}</p> : null}
          <p className="auth-signup">Already have an account? <Link href="/auth/login">Log in</Link></p>
        </div>
        <div className="auth-legal"><span>© {new Date().getFullYear()} Kontorol Limited</span><span><a href="#help">Help center</a><a href="#privacy">Privacy</a></span></div>
      </section>
    </main>
  )
}
