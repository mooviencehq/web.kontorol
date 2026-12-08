'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { ArrowRight } from 'lucide-react'
import AuthShell from '../components/auth-shell'
import { authService } from '@/services/auth.service'
import { useAuthStore } from '@/store/auth.store'
import { handleSuccess } from '@/lib/error-handler'
import { workspaceHome } from '../redirect'

const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/

export default function ChangePasswordPage() {
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const logout = useAuthStore((s) => s.logout)

  const [currentPassword, setCurrentPassword] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const forced = Boolean(user?.mustChangePassword)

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
    if (password === currentPassword) {
      setError('Choose a password different from your current one.')
      return
    }

    setLoading(true)
    try {
      await authService.changePassword(currentPassword, password)
      const refreshed = await authService.me().catch(() => null)
      if (refreshed) setUser(refreshed)
      handleSuccess('Password updated')
      router.replace(workspaceHome(refreshed || user))
    } catch (err: any) {
      setError(err?.message || 'Could not update your password.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      eyebrow={forced ? 'SET A NEW PASSWORD' : 'CHANGE PASSWORD'}
      title={forced ? <>Your turn to<br />choose.</> : <>Keep your<br />account fresh.</>}
      intro={
        forced
          ? 'Your account was created with a temporary password. Choose your own to continue.'
          : 'Changing your password signs out every other device.'
      }
      quote={['Stronger keys.', 'Calmer nights.']}
      copy="Use a password you do not reuse anywhere else."
    >
      <form className="login-form" onSubmit={handleSubmit}>
        <label htmlFor="currentPassword">Current password</label>
        <input
          id="currentPassword"
          name="currentPassword"
          type="password"
          placeholder="Your current password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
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
          {loading ? 'Saving...' : 'Update password'} <ArrowRight size={16} />
        </button>
      </form>
      {error ? <p className="auth-form-error">{error}</p> : null}
      {forced ? (
        <button className="auth-secondary-action" type="button" onClick={() => void logout().then(() => router.replace('/auth/login'))}>
          Sign out instead
        </button>
      ) : (
        <p className="auth-signup">Prefer your security centre? <Link href="/auth/security">Manage account</Link></p>
      )}
    </AuthShell>
  )
}
