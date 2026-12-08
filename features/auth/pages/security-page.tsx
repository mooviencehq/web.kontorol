'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import * as QRCode from 'qrcode'
import { Check, Copy, KeyRound, Laptop, LogOut, ShieldCheck, Smartphone, Tablet, Trash2 } from 'lucide-react'
import AuthGuard from '@/components/auth-guard'
import { authService } from '@/services/auth.service'
import { useAuthStore } from '@/store/auth.store'
import { handleError, handleSuccess } from '@/lib/error-handler'
import { workspaceHome } from '../redirect'
import type { AuthSession, MfaEnrollment } from '@/types'

const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/

function DeviceIcon({ type }: { type: AuthSession['deviceType'] }) {
  if (type === 'mobile') return <Smartphone size={16} />
  if (type === 'tablet') return <Tablet size={16} />
  return <Laptop size={16} />
}

function SecurityCenter() {
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)
  const logout = useAuthStore((s) => s.logout)

  const [sessions, setSessions] = useState<AuthSession[]>([])
  const [loadingSessions, setLoadingSessions] = useState(true)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)

  const [enrollment, setEnrollment] = useState<MfaEnrollment | null>(null)
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [mfaCode, setMfaCode] = useState('')
  const [mfaBusy, setMfaBusy] = useState(false)
  const [disablePassword, setDisablePassword] = useState('')
  const [disableBusy, setDisableBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true)
    try {
      setSessions(await authService.sessions())
    } catch (error: any) {
      handleError(error?.message || 'Could not load your sessions')
    } finally {
      setLoadingSessions(false)
    }
  }, [])

  useEffect(() => {
    void loadSessions()
  }, [loadSessions])

  useEffect(() => {
    if (!enrollment?.qrCodeUri) {
      setQrDataUrl('')
      return
    }
    QRCode.toDataURL(enrollment.qrCodeUri, { margin: 1, width: 260 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''))
  }, [enrollment])

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!PASSWORD_RULE.test(newPassword)) {
      handleError('Use at least 8 characters with an uppercase letter, a lowercase letter, and a number.')
      return
    }
    if (newPassword !== confirmPassword) {
      handleError('The two passwords do not match.')
      return
    }
    setPasswordBusy(true)
    try {
      await authService.changePassword(currentPassword, newPassword)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      await loadSessions()
      handleSuccess('Password updated. Other devices were signed out.')
    } catch (error: any) {
      handleError(error?.message || 'Could not update your password')
    } finally {
      setPasswordBusy(false)
    }
  }

  async function startMfaSetup() {
    setMfaBusy(true)
    try {
      const result = await authService.mfaEnable()
      setEnrollment(result)
    } catch (error: any) {
      handleError(error?.message || 'Could not start MFA setup')
    } finally {
      setMfaBusy(false)
    }
  }

  async function confirmMfa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setMfaBusy(true)
    try {
      const result = await authService.mfaEnable(mfaCode.trim())
      if (result.enabled && user) {
        setUser({ ...user, mfaEnabled: true })
        setEnrollment(null)
        setMfaCode('')
        handleSuccess('Two-factor authentication is on')
      }
    } catch (error: any) {
      handleError(error?.message || 'That code did not match')
    } finally {
      setMfaBusy(false)
    }
  }

  async function disableMfa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setDisableBusy(true)
    try {
      await authService.mfaDisable(disablePassword)
      if (user) setUser({ ...user, mfaEnabled: false })
      setDisablePassword('')
      handleSuccess('Two-factor authentication is off')
    } catch (error: any) {
      handleError(error?.message || 'Could not disable MFA')
    } finally {
      setDisableBusy(false)
    }
  }

  async function revokeSession(session: AuthSession) {
    try {
      await authService.revokeSession(session.id)
      if (session.current) {
        await logout()
        router.replace('/auth/login')
        return
      }
      await loadSessions()
      handleSuccess('Device signed out')
    } catch (error: any) {
      handleError(error?.message || 'Could not revoke that session')
    }
  }

  async function revokeOthers() {
    try {
      const revoked = await authService.revokeAllSessions()
      await loadSessions()
      handleSuccess(revoked > 0 ? `Signed out ${revoked} other device${revoked === 1 ? '' : 's'}` : 'No other devices were signed in')
    } catch (error: any) {
      handleError(error?.message || 'Could not sign out other devices')
    }
  }

  async function copySecret() {
    if (!enrollment?.secret) return
    try {
      await navigator.clipboard.writeText(enrollment.secret)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      handleError('Could not copy the secret. Select it manually.')
    }
  }

  async function signOut() {
    await logout()
    router.replace('/auth/login')
  }

  const mfaEnabled = Boolean(user?.mfaEnabled)

  return (
    <main className="account-page">
      <header className="account-header">
        <Link href="/" className="brand"><span className="brand-mark" />kontorol</Link>
        <div className="account-header-actions">
          <Link href={workspaceHome(user)} className="outline-button">Back to workspace</Link>
          <button className="outline-button" type="button" onClick={signOut}><LogOut size={14} /> Sign out</button>
        </div>
      </header>

      <div className="account-container">
        <div className="account-hero">
          <span className="eyebrow">ACCOUNT SECURITY</span>
          <h1>Security &amp; sessions</h1>
          <p>Manage your password, two-factor authentication, and every device signed in to your account.</p>
        </div>

        <div className="security-grid">
          <section className="security-card">
            <h2>Password</h2>
            <p>Changing your password signs out every other device.</p>
            <form className="security-form" onSubmit={handlePasswordSubmit}>
              <label htmlFor="currentPassword">Current password</label>
              <input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                required
              />
              <label htmlFor="newPassword">New password</label>
              <input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
              />
              <label htmlFor="confirmPassword">Confirm new password</label>
              <input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={8}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
              />
              <div className="security-actions">
                <button className="button-primary" type="submit" disabled={passwordBusy}>
                  <KeyRound size={14} /> {passwordBusy ? 'Saving...' : 'Update password'}
                </button>
              </div>
            </form>
          </section>

          <section className="security-card">
            <h2>
              Two-factor authentication{' '}
              <span className={`security-badge ${mfaEnabled ? 'on' : 'off'}`}>
                {mfaEnabled ? <><Check size={11} /> ON</> : 'OFF'}
              </span>
            </h2>
            <p>
              {mfaEnabled
                ? 'A code from your authenticator app is required at every sign-in.'
                : 'Add a second step to sign-in using any authenticator app.'}
            </p>

            {mfaEnabled ? (
              <form className="security-form" onSubmit={disableMfa}>
                <label htmlFor="disablePassword">Confirm with your password</label>
                <input
                  id="disablePassword"
                  type="password"
                  autoComplete="current-password"
                  value={disablePassword}
                  onChange={(event) => setDisablePassword(event.target.value)}
                  required
                />
                <div className="security-actions">
                  <button className="outline-button" type="submit" disabled={disableBusy}>
                    {disableBusy ? 'Disabling...' : 'Turn off two-factor'}
                  </button>
                </div>
              </form>
            ) : enrollment?.secret ? (
              <>
                <div className="mfa-setup">
                  <div className="mfa-qr">
                    {qrDataUrl ? <img src={qrDataUrl} alt="Two-factor authentication QR code" /> : null}
                  </div>
                  <div className="mfa-secret">
                    <span className="security-form-label">Or enter this key manually</span>
                    <code>{enrollment.secret}</code>
                    <div className="security-actions">
                      <button className="outline-button" type="button" onClick={copySecret}>
                        <Copy size={13} /> {copied ? 'Copied' : 'Copy key'}
                      </button>
                    </div>
                  </div>
                </div>
                {enrollment.recoveryCodes?.length ? (
                  <>
                    <p className="security-form-label">Save these recovery codes somewhere safe — each works once.</p>
                    <ul className="recovery-codes">
                      {enrollment.recoveryCodes.map((code) => (
                        <li key={code}>{code}</li>
                      ))}
                    </ul>
                  </>
                ) : null}
                <form className="security-form" onSubmit={confirmMfa}>
                  <label htmlFor="mfaCode">Enter the 6-digit code from your app</label>
                  <input
                    id="mfaCode"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={mfaCode}
                    onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    required
                  />
                  <div className="security-actions">
                    <button className="button-primary" type="submit" disabled={mfaBusy}>
                      <ShieldCheck size={14} /> {mfaBusy ? 'Verifying...' : 'Turn on two-factor'}
                    </button>
                    <button className="outline-button" type="button" onClick={() => setEnrollment(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="security-actions">
                <button className="button-primary" type="button" onClick={startMfaSetup} disabled={mfaBusy}>
                  <ShieldCheck size={14} /> {mfaBusy ? 'Preparing...' : 'Set up two-factor'}
                </button>
              </div>
            )}
          </section>

          <section className="security-card security-card-wide">
            <h2>Devices &amp; sessions</h2>
            <p>Every browser and device currently signed in to your account.</p>
            {loadingSessions ? (
              <p className="account-empty">Loading sessions...</p>
            ) : sessions.length === 0 ? (
              <p className="account-empty">No other sessions found.</p>
            ) : (
              <div className="session-list">
                {sessions.map((session) => (
                  <div className="session-row" key={session.id}>
                    <span className="session-icon"><DeviceIcon type={session.deviceType} /></span>
                    <div className="session-info">
                      <b>{session.label}</b>
                      <small>
                        {session.ipAddress || 'Unknown IP'} · signed in {new Date(session.createdAt).toLocaleString()}
                      </small>
                    </div>
                    {session.current ? <span className="session-current">THIS DEVICE</span> : null}
                    <button
                      className="session-revoke"
                      type="button"
                      aria-label={`Sign out ${session.label}`}
                      onClick={() => revokeSession(session)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="security-actions">
              <button className="outline-button" type="button" onClick={revokeOthers}>
                <LogOut size={14} /> Sign out other devices
              </button>
              <button className="outline-button" type="button" onClick={loadSessions}>
                Refresh
              </button>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}

export default function SecurityPage() {
  return (
    <AuthGuard>
      <SecurityCenter />
    </AuthGuard>
  )
}
