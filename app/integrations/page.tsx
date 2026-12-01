import Link from 'next/link'
import type { Metadata } from 'next'
import { ArrowRight, Boxes, CircleDollarSign, Globe2, ShoppingBag, Truck, Wifi } from 'lucide-react'
import { MarketingPageLayout } from '@/features/marketing/site-chrome'

export const metadata: Metadata = {
  title: 'Integrations | Kontorol',
  description: 'Explore the payment, marketplace, storefront, delivery, and point-of-sale connections planned for the Kontorol retail platform.',
}

const connections = [
  {
    icon: ShoppingBag,
    category: 'MARKETPLACE',
    name: 'Chowdeck',
    description: 'A planned marketplace workflow for product and stock updates, incoming orders, and pickup readiness.',
    detail: 'Orders · Catalogue · Stock',
  },
  {
    icon: CircleDollarSign,
    category: 'PAYMENTS',
    name: 'Monnify',
    description: 'A planned payment connection for online checkout and settlement to a business bank account.',
    detail: 'Online payments · Settlement',
  },
  {
    icon: CircleDollarSign,
    category: 'PAYMENTS',
    name: 'Paystack',
    description: 'A planned payment option for recording card and other supported payment methods.',
    detail: 'Payment methods · Transactions',
  },
  {
    icon: Globe2,
    category: 'ONLINE STORE',
    name: 'Your own storefront',
    description: 'A planned online catalogue with outlet-based availability, pickup, delivery, and order status workflows.',
    detail: 'Products · Pickup · Delivery',
  },
  {
    icon: Truck,
    category: 'FULFILMENT',
    name: 'Delivery partners',
    description: 'Keep delivery choices and fulfilment steps in view as you coordinate orders from your outlets.',
    detail: 'Delivery zones · Order progress',
  },
  {
    icon: Wifi,
    category: 'POINT OF SALE',
    name: 'Offline-ready workflows',
    description: 'The product direction includes keeping counter workflows moving when connectivity is unreliable.',
    detail: 'Counter sales · Sync direction',
  },
]

export default function IntegrationsPage() {
  return (
    <MarketingPageLayout activePage="integrations">
      <section className="marketing-subhero integrations-hero">
        <div className="marketing-subhero-inner">
          <span className="eyebrow"><span className="eyebrow-dot" /> CONNECTED COMMERCE, WITH ROOM TO GROW</span>
          <h1>Your business.<br />Your channels.<br /><em>One clearer view.</em></h1>
          <p>Bring orders, payments, storefronts, and outlet workflows together around the way your business serves customers.</p>
          <div className="marketing-subhero-actions">
            <Link href="/platform" className="button-primary">Explore the platform <ArrowRight size={16} /></Link>
            <Link href="/how-it-works" className="button-secondary">How it works <ArrowRight size={15} /></Link>
          </div>
        </div>
        <aside className="integration-preview-card">
          <div className="integration-preview-header"><span><span className="integration-preview-dot" /> CONNECTION MAP</span><small>PRODUCT DIRECTION</small></div>
          <div className="integration-hub"><span className="integration-hub-mark"><Boxes size={21} /></span><b>kontorol</b><small>Your business workspace</small></div>
          <div className="integration-spokes"><i /><i /><i /><i /></div>
          <div className="integration-preview-nodes">
            <span><ShoppingBag size={15} />Orders</span><span><CircleDollarSign size={15} />Payments</span>
            <span><Globe2 size={15} />Online store</span><span><Truck size={15} />Fulfilment</span>
          </div>
        </aside>
      </section>

      <section className="integration-list-section">
        <div className="marketing-section-heading">
          <span className="eyebrow">A CONNECTED BUSINESS, BUILT STEP BY STEP</span>
          <h2>Keep every channel<br /><em>in the conversation.</em></h2>
          <p>These are the services and workflows the platform is designed to connect. Provider access and production integrations are not active in this frontend preview.</p>
        </div>
        <div className="integration-grid">
          {connections.map(({ icon: Icon, category, name, description, detail }, index) => (
            <article className="integration-card" key={name}>
              <div className="integration-card-top"><span className="integration-card-icon"><Icon size={18} /></span><span className="integration-card-index">0{index + 1}</span></div>
              <span className="integration-category">{category}</span>
              <h3>{name}</h3>
              <p>{description}</p>
              <div className="integration-card-detail"><span />{detail}</div>
            </article>
          ))}
        </div>
      </section>

      <section className="integration-callout">
        <div className="integration-callout-icon"><Boxes size={19} /></div>
        <div><span className="eyebrow">ONE WORKSPACE, CLEARER HANDOFFS</span><h2>Connect each step of the sale.</h2><p>Product availability informs an order. The order guides fulfilment. The sale comes back into your business view.</p></div>
        <Link href="/platform" className="panel-link">Explore the platform <ArrowRight size={14} /></Link>
      </section>

      <section className="marketing-bottom-cta">
        <span className="eyebrow">MADE FOR YOUR NEXT CHAPTER</span>
        <h2>Build on a connected foundation.</h2>
        <p>See how Kontorol brings everyday business operations into focus.</p>
        <Link href="/auth/signup" className="button-white">Explore Kontorol <ArrowRight size={16} /></Link>
      </section>
    </MarketingPageLayout>
  )
}
