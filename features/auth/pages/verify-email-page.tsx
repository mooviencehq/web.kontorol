'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import AuthShell from '../components/auth-shell'
import { authService } from '@/services/auth.service'

export default function VerifyEmailPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    setEmail(params.get('email') || '')
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      await authService.verifyEmail(otp)
      router.push('/auth/login?verified=1')
    } catch (err: any) {
      setError(err?.message || 'That code is invalid or has expired.')
    } finally {
      setLoading(false)
    }
  }

  async function resend() {
    if (!email.trim()) {
      setError('Enter the email address you registered with.')
      return
    }
    setError('')
    setNotice('')
    setResending(true)
    try {
      const result = await authService.resendVerification(email.trim().toLowerCase())
      if (result.emailSent) setNotice('A new verification code is on its way.')
      else setError(result.emailDeliveryError || 'The verification code was created, but the email could not be sent.')
    } catch (err: any) {
      setError(err?.message || 'Could not resend the code.')
    } finally {
      setResending(false)
    }
  }

  return (
    <AuthShell
      eyebrow="VERIFY YOUR EMAIL"
      title={<>Confirm it&apos;s<br />really you.</>}
      intro={email ? <>Enter the six-digit code sent to <strong>{email}</strong>.</> : 'Enter your email and the verification code we sent you.'}
      quote={['One quick check.', 'Then you are in.']}
      copy="Verification keeps your workspace and your team's data tied to the right person."
    >
      <form className="login-form" onSubmit={handleSubmit}>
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
        <label htmlFor="otp">Verification code</label>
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
        <button className="button-primary auth-submit" type="submit" disabled={loading}>
          {loading ? 'Verifying...' : 'Verify email'} <ArrowRight size={16} />
        </button>
      </form>
      {error ? <p className="auth-form-error">{error}</p> : null}
      {notice ? <p className="auth-form-notice">{notice}</p> : null}
      <button className="auth-secondary-action" type="button" onClick={resend} disabled={resending}>
        {resending ? 'Sending a new code...' : 'Resend verification code'}
      </button>
      <p className="auth-signup">Already verified? <Link href="/auth/login">Sign in</Link></p>
    </AuthShell>
  )
}
