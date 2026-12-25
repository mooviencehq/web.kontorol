'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, Eye, EyeOff, LoaderCircle, ShieldCheck, UserRound } from 'lucide-react'
import { shopperService } from '@/services/shopper.service'
import { saveSession } from './account-store'
import './customer-account.css'

type Mode = 'signin' | 'signup'

export function CustomerAuth({ storeSlug, storeName, onSignedIn }: {
  storeSlug: string
  storeName: string
  onSignedIn: () => void
}) {
  const [mode, setMode] = useState<Mode>('signin')
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function set(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) { setError('Enter a valid email address'); return }
    if (!form.password) { setError('Enter your password'); return }
    if (mode === 'signup' && !form.name.trim()) { setError('Enter your name'); return }
    if (mode === 'signup' && form.password.length < 8) { setError('Use at least 8 characters for your password'); return }
    setBusy(true)
    try {
      const result = mode === 'signup'
        ? await shopperService.register(storeSlug, {
          name: form.name, email: form.email, phone: form.phone, password: form.password,
        })
        : await shopperService.login(storeSlug, { email: form.email, password: form.password })
      saveSession(storeSlug, result.accessToken, result.account)
      onSignedIn()
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Could not continue')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="ca-auth">
      <div className="ca-auth-card">
        <Link href={`/store/${storeSlug}`} className="ca-auth-back"><ArrowLeft size={15} /> Back to {storeName}</Link>
        <span className="ca-auth-mark"><UserRound size={22} /></span>
        <h1>{mode === 'signin' ? 'Welcome back' : 'Create your account'}</h1>
        <p>{mode === 'signin'
          ? `Sign in to track your orders and saved items at ${storeName}.`
          : `Track orders, save favourites, and check out faster at ${storeName}.`}</p>

        <form className="ca-form" onSubmit={submit} noValidate>
          {mode === 'signup' && (
            <label className="ca-field">
              <span>Full name</span>
              <input value={form.name} onChange={(event) => set('name', event.target.value)} autoComplete="name" placeholder="Ada Okafor" />
            </label>
          )}
          <label className="ca-field">
            <span>Email</span>
            <input value={form.email} onChange={(event) => set('email', event.target.value)} type="email" autoComplete="email" placeholder="you@example.com" />
          </label>
          {mode === 'signup' && (
            <label className="ca-field">
              <span>Phone</span>
              <input value={form.phone} onChange={(event) => set('phone', event.target.value)} type="tel" autoComplete="tel" placeholder="080…" />
            </label>
          )}
          <label className="ca-field">
            <span>Password</span>
            <span className="ca-field-password">
              <input
                value={form.password}
                onChange={(event) => set('password', event.target.value)}
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
              />
              <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((value) => !value)}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </span>
          </label>

          {error && <p className="ca-error" role="alert">{error}</p>}

          <button type="submit" className="ca-submit" disabled={busy}>
            {busy ? <LoaderCircle size={17} className="ca-spin" /> : null}
            {mode === 'signin' ? 'Sign in' : 'Create account'}
            {!busy && <ArrowRight size={16} />}
          </button>
        </form>

        <p className="ca-switch">
          {mode === 'signin' ? 'New here?' : 'Already have an account?'}
          <button
            type="button"
            onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError('') }}
          >
            {mode === 'signin' ? 'Create an account' : 'Sign in'}
          </button>
        </p>
        <small className="ca-note"><ShieldCheck size={13} /> Your account works on any device.</small>
      </div>
    </main>
  )
}
