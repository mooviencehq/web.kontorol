import Image from 'next/image'
import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowRight, Boxes, PackageCheck, ShoppingBag, Store } from 'lucide-react'
import { MarketingPageLayout } from '@/features/marketing/site-chrome'

export const metadata: Metadata = {
  title: 'Industries | Kontorol',
  description: 'See how Kontorol brings point of sale, stock, and everyday retail workflows together for grocery, pharmacy, fashion, and multi-outlet businesses.',
}

const industries = [
  {
    icon: Store,
    image: '/images/produce-stock.webp',
    alt: 'Fresh produce on display in a grocery store',
    category: 'GROCERY & SUPERMARKETS',
    title: 'Keep shelves and stock in step.',
    description: 'Bring fast-moving products, counter sales, supplier deliveries, and outlet stock into one clearer daily view.',
    features: ['Quick counter sales', 'Stock by outlet', 'Replenishment workflows'],
  },
  {
    icon: PackageCheck,
    image: '/images/pharmacy.webp',
    alt: 'Clean, well-stocked shelves in a pharmacy',
    category: 'PHARMACIES',
    title: 'Stay organized, down to the detail.',
    description: 'Keep product information, stock availability, and everyday sales easier for your team to follow.',
    features: ['Product catalogue', 'Stock visibility', 'Expiry review workflows'],
  },
  {
    icon: ShoppingBag,
    image: '/images/fashion-store.webp',
    alt: 'A customer shopping for clothes in a fashion boutique',
    category: 'FASHION & LIFESTYLE',
    title: 'Make every collection count.',
    description: 'Keep your product options, shop-floor sales, and online selling plans connected as your store grows.',
    features: ['Product variants', 'In-store checkout', 'Online store workflows'],
  },
  {
    icon: Boxes,
    image: '/images/retail-checkout.webp',
    alt: 'A shop owner serving a customer at the point of sale',
    category: 'WHOLESALE & MULTI-OUTLET',
    title: 'See the bigger picture.',
    description: 'Coordinate daily activity across outlets, keep stock movements visible, and give every role a useful view.',
    features: ['Multiple outlet workflows', 'Stock transfers', 'Role-aware workspace'],
  },
]

export default function IndustriesPage() {
  return (
    <MarketingPageLayout activePage="industries">
      <section className="marketing-subhero industry-hero">
        <div className="marketing-subhero-inner">
          <span className="eyebrow"><span className="eyebrow-dot" /> MADE FOR THE WAY RETAIL WORKS</span>
          <h1>Your business has<br />its own <em>rhythm.</em></h1>
          <p>Kontorol brings the everyday work behind retail together—from the first scan at the counter to the next stock delivery.</p>
          <div className="marketing-subhero-actions">
            <Link href="/auth/signup" className="button-primary">Explore the workspace <ArrowRight size={16} /></Link>
            <Link href="/platform" className="button-secondary">See the platform <ArrowRight size={15} /></Link>
          </div>
        </div>
        <aside className="industry-hero-card">
          <div className="industry-hero-image">
            <Image src="/images/retail-checkout.webp" alt="A small-business owner at the checkout counter" fill sizes="(max-width: 800px) 100vw, 42vw" priority />
            <span className="industry-image-shade" />
            <span className="industry-image-label">BUILT AROUND YOUR BUSINESS DAY</span>
          </div>
          <div className="industry-hero-summary">
            <span><i /> One connected workspace</span>
            <b>From your counter to every outlet.</b>
          </div>
        </aside>
      </section>

      <section className="industry-list-section">
        <div className="marketing-section-heading">
          <span className="eyebrow">ONE CLEARER VIEW, MANY WAYS TO WORK</span>
          <h2>For the business<br /><em>you’re building.</em></h2>
          <p>Explore how a connected view of checkout, products, and stock can support the work your team does every day.</p>
        </div>
        <div className="industry-grid">
          {industries.map(({ icon: Icon, image, alt, category, title, description, features }, index) => (
            <article className="industry-card" key={category}>
              <div className="industry-card-image">
                <Image src={image} alt={alt} fill sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 560px" />
                <span className="industry-card-number">0{index + 1}</span>
              </div>
              <div className="industry-card-body">
                <span className="industry-card-category"><Icon size={14} />{category}</span>
                <h3>{title}</h3>
                <p>{description}</p>
                <ul>{features.map((feature) => <li key={feature}><span>✓</span>{feature}</li>)}</ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="industry-note-section">
        <div><span className="eyebrow">START WITH WHAT MATTERS</span><h2>One outlet today.<br /><em>More room tomorrow.</em></h2><p>Begin with the workflows your team needs most, then bring more branches and business operations into the same view as you grow.</p></div>
        <Link href="/how-it-works" className="button-primary">See how it works <ArrowRight size={16} /></Link>
      </section>

      <section className="marketing-bottom-cta">
        <span className="eyebrow">GOOD BUSINESS, MADE CLEARER</span>
        <h2>Bring your day-to-day together.</h2>
        <p>Get a closer look at the Kontorol business workspace.</p>
        <Link href="/auth/signup" className="button-white">Explore Kontorol <ArrowRight size={16} /></Link>
      </section>
    </MarketingPageLayout>
  )
}
