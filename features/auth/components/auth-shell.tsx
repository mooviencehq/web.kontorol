'use client'

import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowLeft, ShieldCheck, Sparkles } from 'lucide-react'

type AuthShellProps = {
  eyebrow: string
  title: ReactNode
  intro?: ReactNode
  children: ReactNode
  quote?: [string, string]
  copy?: string
  step?: string
}

export default function AuthShell({
  eyebrow,
  title,
  intro,
  children,
  quote = ['One account.', 'Every safeguard.'],
  copy = 'Verify who you are, protect what you have built, and get back to business.',
  step = '03 / 03',
}: AuthShellProps) {
  return (
    <main className="auth-page">
      <section className="auth-art-panel">
        <Link href="/" className="brand auth-brand"><span className="brand-mark" />kontorol</Link>
        <div className="auth-art-content">
          <div className="auth-quote-mark">✳</div>
          <blockquote>{quote[0]}<br /><em>{quote[1]}</em></blockquote>
          <p>{copy}</p>
        </div>
        <div className="auth-art-footer">
          <span><ShieldCheck size={14} /> Secure by design</span>
          <span>{step}</span>
        </div>
        <div className="auth-decor decor-one" />
        <div className="auth-decor decor-two" />
      </section>
      <section className="auth-form-panel">
        <Link href="/auth/login" className="auth-back"><ArrowLeft size={15} /> Back to sign in</Link>
        <div className="auth-form-wrap">
          <div className="auth-mobile-brand">
            <Link href="/" className="brand"><span className="brand-mark" />kontorol</Link>
          </div>
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          {intro ? <p className="auth-intro">{intro}</p> : null}
          {children}
        </div>
        <div className="auth-legal">
          <span>© {new Date().getFullYear()} Kontorol Limited</span>
          <span><a href="#help">Help center</a><a href="#privacy">Privacy</a></span>
        </div>
      </section>
      <span className="auth-shell-hint"><Sparkles size={13} /> Built for business in motion</span>
    </main>
  )
}
