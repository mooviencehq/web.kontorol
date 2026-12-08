'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { ArrowRight, MailCheck } from 'lucide-react'
import AuthShell from '../components/auth-shell'
import { authService } from '@/services/auth.service'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const result = await authService.forgotPassword(email.trim().toLowerCase())
      setMessage(result)
      setSent(true)
    } catch (err: any) {
      setError(err?.message || 'Could not send a reset code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      eyebrow="PASSWORD RECOVERY"
      title={<>Let&apos;s get you<br />back in.</>}
      intro="Enter the email on your account and we'll send a six-digit reset code."
      quote={['Locked out?', 'Not for long.']}
      copy="A one-time code gets you back to your workspace without ever exposing your old password."
    >
      {sent ? (
        <>
          <div className="auth-success">
            <span><MailCheck size={18} /></span>
            <div>
              <b>Check your inbox</b>
              <p>{message}</p>
            </div>
          </div>
          <Link
            className="button-primary auth-submit"
            href={`/auth/reset-password?email=${encodeURIComponent(email.trim().toLowerCase())}`}
          >
            I have a code <ArrowRight size={16} />
          </Link>
          <button className="auth-secondary-action" type="button" onClick={() => setSent(false)}>
            Use a different email
          </button>
        </>
      ) : (
        <>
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
            <button className="button-primary auth-submit" type="submit" disabled={loading}>
              {loading ? 'Sending code...' : 'Send reset code'} <ArrowRight size={16} />
            </button>
          </form>
          {error ? <p className="auth-form-error">{error}</p> : null}
          <p className="auth-signup">Remembered it? <Link href="/auth/login">Back to sign in</Link></p>
        </>
      )}
    </AuthShell>
  )
}
