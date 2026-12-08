'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import AuthShell from '../components/auth-shell'
import { authService } from '@/services/auth.service'

const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/

export default function ResetPasswordPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    setEmail(params.get('email') || '')
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (!PASSWORD_RULE.test(password)) {
      setError('Use at least 8 characters with an uppercase letter, a lowercase letter, and a number.')
      return
    }
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }

    setLoading(true)
    try {
      await authService.resetPassword(otp, password)
      router.push('/auth/login?reset=1')
    } catch (err: any) {
      setError(err?.message || 'That code is invalid or has expired.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      eyebrow="CHOOSE A NEW PASSWORD"
      title={<>Almost<br />there.</>}
      intro={email ? <>We sent a reset code to <strong>{email}</strong>.</> : 'Enter the reset code from your email and pick a new password.'}
      quote={['A fresh start,', 'securely done.']}
      copy="Reset codes are single use and expire after ten minutes."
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
        <label htmlFor="otp">Reset code</label>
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
        <label htmlFor="password">New password</label>
        <input
          id="password"
          name="password"
          type="password"
          placeholder="At least 8 characters"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
          minLength={8}
        />
        <label htmlFor="confirm">Confirm new password</label>
        <input
          id="confirm"
          name="confirm"
          type="password"
          placeholder="Repeat your new password"
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          required
          minLength={8}
        />
        <button className="button-primary auth-submit" type="submit" disabled={loading}>
          {loading ? 'Resetting...' : 'Reset password'} <ArrowRight size={16} />
        </button>
      </form>
      {error ? <p className="auth-form-error">{error}</p> : null}
      <p className="auth-signup">Need a new code? <Link href="/auth/forgot-password">Request another</Link></p>
    </AuthShell>
  )
}
