import Link from 'next/link'
import { ArrowRight, Boxes } from 'lucide-react'

export type MarketingPage = 'home' | 'platform' | 'industries' | 'integrations' | 'how-it-works' | 'pricing'

const links: { href: string; label: string; page: Exclude<MarketingPage, 'home'> }[] = [
  { href: '/platform', label: 'Platform', page: 'platform' },
  { href: '/industries', label: 'Industries', page: 'industries' },
  { href: '/integrations', label: 'Integrations', page: 'integrations' },
  { href: '/how-it-works', label: 'How it works', page: 'how-it-works' },
  { href: '/pricing', label: 'Pricing', page: 'pricing' },
]

export function SiteHeader({ activePage = 'home' }: { activePage?: MarketingPage }) {
  return (
    <header className="marketing-header">
      <nav className="site-nav" aria-label="Main navigation">
        <Link href="/" className="brand"><span className="brand-mark"><Boxes size={19} /></span>kontorol</Link>
        <div className="nav-links">
          {links.map(({ href, label, page }) => (
            <Link href={href} key={page} className={activePage === page ? 'nav-current' : undefined} aria-current={activePage === page ? 'page' : undefined}>
              {label}
            </Link>
          ))}
        </div>
        <div className="nav-actions">
          <Link href="/auth/login" className="nav-login">Log in</Link>
          <Link href="/auth/signup" className="button-primary nav-cta">Get started <ArrowRight size={16} /></Link>
        </div>
        <details className="mobile-nav">
          <summary aria-label="Open navigation menu">Menu</summary>
          <div className="mobile-nav-panel">
            {links.map(({ href, label, page }) => (
              <Link href={href} key={page} aria-current={activePage === page ? 'page' : undefined}>{label}</Link>
            ))}
            <Link href="/auth/login">Log in</Link>
            <Link href="/auth/signup">Get started</Link>
          </div>
        </details>
      </nav>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <Link href="/" className="brand"><span className="brand-mark"><Boxes size={18} /></span>kontorol</Link>
      <p>Good business, made clearer.</p>
      <div>
        {links.map(({ href, label, page }) => <Link href={href} key={page}>{label}</Link>)}
        <Link href="/auth/login">Log in</Link>
        <a href="mailto:hello@kontorol.com">Contact</a>
      </div>
      <span>© 2024 Kontorol Technologies</span>
    </footer>
  )
}

export function MarketingPageLayout({
  activePage,
  children,
}: {
  activePage: MarketingPage
  children: React.ReactNode
}) {
  return (
    <main className="marketing">
      <SiteHeader activePage={activePage} />
      {children}
      <SiteFooter />
    </main>
  )
}
