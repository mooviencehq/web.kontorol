import Link from 'next/link'
import { ArrowLeft, ArrowRight, Check, ShieldCheck } from 'lucide-react'

export default function SignupPage() {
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
          <p className="auth-intro">Create your business workspace.</p>
          <div className="auth-preview-notice" role="note">
            Workspace registration is unavailable until the authentication and tenant-management APIs are connected.
          </div>
          <form className="login-form">
            <label htmlFor="name">Your name</label>
            <input id="name" name="name" placeholder="e.g. Amara Okafor" autoComplete="name" />
            <label htmlFor="business">Business name</label>
            <input id="business" name="business" placeholder="e.g. FreshMart Stores" autoComplete="organization" />
            <label htmlFor="email">Work email</label>
            <input id="email" name="email" type="email" placeholder="you@business.com" autoComplete="email" />
            <label htmlFor="password">Create a password</label>
            <input id="password" name="password" type="password" placeholder="At least 8 characters" autoComplete="new-password" />
            <label className="terms-check"><input type="checkbox" /> <span>I agree to the <a href="#terms">Terms of Service</a> and <a href="#privacy">Privacy Policy</a>.</span></label>
            <button className="button-primary auth-submit" type="button" disabled>
              Connect registration to continue <ArrowRight size={16} />
            </button>
          </form>
          <p className="auth-signup">Already have an account? <Link href="/auth/login">Log in</Link></p>
        </div>
        <div className="auth-legal"><span>© 2024 Kontorol</span><span><a href="#help">Help center</a><a href="#privacy">Privacy</a></span></div>
      </section>
    </main>
  )
}
