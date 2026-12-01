import Link from 'next/link'
import { ArrowRight, Check, CircleHelp, ShieldCheck, Sparkles } from 'lucide-react'
import { MarketingPageLayout } from '@/features/marketing/site-chrome'

const included = [
  'Point of sale and sales records',
  'Product catalogue and inventory workflows',
  'Business workspace with multiple outlets',
  'Role-aware team navigation',
  'Orders, purchasing, and supplier records',
  'Sales insights and reporting views',
  'Online store and marketplace workflow previews',
]

const futurePlanAreas = [
  ['Workspace size', 'Outlets, team members, and product capacity'],
  ['Business tools', 'Inventory, POS, finance, and reporting modules'],
  ['Connected channels', 'Online-store and marketplace capabilities'],
  ['Support', 'Onboarding and support options for growing teams'],
]

export default function PricingPage() {
  return (
    <MarketingPageLayout activePage="pricing">
      <section className="marketing-subhero pricing-hero">
        <div className="marketing-subhero-inner">
          <span className="eyebrow"><span className="eyebrow-dot" /> SIMPLE START, ROOM TO GROW</span>
          <h1>Know what you’re<br /><em>getting into.</em></h1>
          <p>Start exploring the Kontorol experience with a 30-day early-access preview. Final subscription plans and payment collection will be confirmed before production launch.</p>
          <div className="marketing-subhero-actions">
            <Link href="/auth/signup" className="button-primary">Start your free trial <ArrowRight size={16} /></Link>
            <Link href="/platform" className="button-secondary">Review what’s included <ArrowRight size={15} /></Link>
          </div>
        </div>
        <aside className="pricing-hero-note">
          <span className="pricing-note-icon"><ShieldCheck size={18} /></span>
          <b>Clear expectations</b>
          <p>The website currently demonstrates frontend workflows. No card is collected and no paid subscription is activated by this preview.</p>
        </aside>
      </section>

      <section className="pricing-detail-section">
        <div className="pricing-detail-intro">
          <span className="eyebrow">EARLY ACCESS PREVIEW</span>
          <h2>Start with the essentials.</h2>
          <p>Explore the core business workspace and decide what would help your team bring its daily work together.</p>
        </div>
        <article className="pricing-detail-card">
          <div className="pricing-detail-top"><span className="plan-tag"><Sparkles size={13} /> EARLY ACCESS</span><span className="pricing-status">Preview offer</span></div>
          <h3>Kontorol Essentials</h3>
          <p>Core tools for a clearer view of your business operations.</p>
          <div className="pricing-detail-price"><strong>₦0</strong><span>for the first 30 days<br />during early access</span></div>
          <Link href="/auth/signup" className="button-primary price-cta">Start your free trial <ArrowRight size={16} /></Link>
          <small className="pricing-no-card">No card required for the frontend preview</small>
          <div className="pricing-included-list">
            <b>Included in the preview</b>
            {included.map((item) => <span key={item}><Check size={14} />{item}</span>)}
          </div>
        </article>
      </section>

      <section className="pricing-future-section">
        <div className="marketing-section-heading">
          <span className="eyebrow">DESIGNED TO SCALE WITH YOUR BUSINESS</span>
          <h2>Plans should match<br /><em>how you grow.</em></h2>
          <p>Production pricing will be confirmed when billing, plan limits, and support operations are connected.</p>
        </div>
        <div className="pricing-future-grid">
          {futurePlanAreas.map(([title, detail], index) => (
            <article key={title}><span>0{index + 1}</span><h3>{title}</h3><p>{detail}</p></article>
          ))}
        </div>
      </section>

      <section className="pricing-faq-section">
        <div><span className="eyebrow"><CircleHelp size={13} /> PRICING QUESTIONS</span><h2>Clear answers.<br /><em>No surprises.</em></h2></div>
        <div className="home-faq-list">
          <details><summary>Will I be charged after 30 days?</summary><p>No payment is collected in this frontend preview. Production billing and subscription terms must be published before any paid plan is activated.</p></details>
          <details><summary>Do I need a payment card to try the preview?</summary><p>No. The current sign-up and dashboard experiences are mock frontend interactions and do not collect payment details.</p></details>
          <details><summary>Are integrations and support included already?</summary><p>The product pages describe intended workflows. Payment, marketplace, email, and support integrations need production services and any associated terms will be communicated before launch.</p></details>
        </div>
      </section>

      <section className="marketing-bottom-cta">
        <span className="eyebrow">YOUR BUSINESS, IN BETTER FOCUS</span>
        <h2>Explore the preview at your pace.</h2>
        <p>Get a closer look at the connected business workspace.</p>
        <Link href="/auth/signup" className="button-white">Start your free trial <ArrowRight size={16} /></Link>
      </section>
    </MarketingPageLayout>
  )
}
