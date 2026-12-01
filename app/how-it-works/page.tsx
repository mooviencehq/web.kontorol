import Link from 'next/link'
import { ArrowRight, Boxes, Check, CircleHelp, PackageCheck, ShoppingBag, Users } from 'lucide-react'
import { MarketingPageLayout } from '@/features/marketing/site-chrome'

const steps = [
  {
    number: '01',
    icon: Users,
    title: 'Set up your business and team',
    description: 'Add your business profile, outlets, products, and the people who keep the day moving. Assign each team member a role that fits their responsibilities.',
    detail: ['Create your business workspace', 'Add branches and fulfilment outlets', 'Invite staff and set role access'],
  },
  {
    number: '02',
    icon: Boxes,
    title: 'Bring your products and stock in',
    description: 'Build your catalogue with the details your team needs at the counter. Record opening stock, set reorder points, and organize products by category.',
    detail: ['Add SKU, barcode, and pricing details', 'Record stock by outlet', 'Set low-stock thresholds'],
  },
  {
    number: '03',
    icon: ShoppingBag,
    title: 'Sell wherever your customers are',
    description: 'Record in-store sales at the POS and bring orders from online and marketplace channels into the same business workflow.',
    detail: ['Build a sale and record payment', 'Track order status and fulfilment', 'Keep stock movement connected to sales'],
  },
  {
    number: '04',
    icon: PackageCheck,
    title: 'Review, replenish, and grow',
    description: 'Use daily sales, stock, purchasing, and finance views to spot the work that needs attention and plan what comes next.',
    detail: ['Review sales and inventory reports', 'Receive and transfer stock', 'Track income, expenses, and cash movement'],
  },
]

export default function HowItWorksPage() {
  return (
    <MarketingPageLayout activePage="how-it-works">
      <section className="marketing-subhero how-hero">
        <div className="marketing-subhero-inner">
          <span className="eyebrow"><span className="eyebrow-dot" /> GET STARTED WITH CLARITY</span>
          <h1>From first setup<br />to <em>everyday rhythm.</em></h1>
          <p>Kontorol is designed to bring your products, team, sales, and stock into one practical flow—without asking you to change what makes your business yours.</p>
          <div className="marketing-subhero-actions">
            <Link href="/auth/signup" className="button-primary">Create your workspace <ArrowRight size={16} /></Link>
            <Link href="/platform" className="button-secondary">Explore the platform <ArrowRight size={15} /></Link>
          </div>
        </div>
        <div className="how-hero-card">
          <span className="eyebrow">YOUR DAY, CONNECTED</span>
          <div><i><Users size={16} /></i><span><b>Your team is ready</b><small>Roles and outlets set up</small></span><Check size={16} /></div>
          <div><i><Boxes size={16} /></i><span><b>Stock is in view</b><small>Products and movements together</small></span><Check size={16} /></div>
          <div><i><ShoppingBag size={16} /></i><span><b>Sales keep flowing</b><small>Counter, online, and marketplace</small></span><Check size={16} /></div>
          <div className="how-hero-progress"><span><i /></span><small>A clearer view, one step at a time</small></div>
        </div>
      </section>

      <section className="how-steps-section">
        <div className="marketing-section-heading">
          <span className="eyebrow">A PRACTICAL PLACE TO BEGIN</span>
          <h2>Four steps to a<br /><em>more connected day.</em></h2>
          <p>Start with the essentials. Add more outlets, workflows, and channels as your needs grow.</p>
        </div>
        <div className="how-step-list">
          {steps.map(({ number, icon: Icon, title, description, detail }, index) => (
            <article className="how-step-card" key={number}>
              <div className="how-step-number">{number}<span /></div>
              <div className="how-step-icon"><Icon size={20} /></div>
              <div className="how-step-copy"><span>STEP {number}</span><h3>{title}</h3><p>{description}</p><ul>{detail.map((item) => <li key={item}><Check size={14} />{item}</li>)}</ul></div>
              <div className="how-step-index">0{index + 1}</div>
            </article>
          ))}
        </div>
      </section>

      <section className="how-team-section" id="team">
        <div className="how-team-copy">
          <span className="eyebrow">MADE FOR THE WHOLE TEAM</span>
          <h2>Everyone knows<br /><em>what to do next.</em></h2>
          <p>Give staff a role and outlet so they can focus on the tasks in front of them. Owners and managers keep broader visibility, while specialist teams get the operational tools they need.</p>
          <Link href="/platform" className="panel-link">See roles and modules <ArrowRight size={14} /></Link>
        </div>
        <div className="how-team-card">
          <div><span className="how-avatar">AO</span><span><b>Amara Okafor</b><small>Business owner · All outlets</small></span><span className="how-access-pill">Full view</span></div>
          <div><span className="how-avatar blue">TB</span><span><b>Tunde Bakare</b><small>Branch manager · Ikeja Main</small></span><span className="how-access-pill">Outlet view</span></div>
          <div><span className="how-avatar green">BA</span><span><b>Bisi Adeyemi</b><small>Cashier · Lekki Outlet</small></span><span className="how-access-pill">POS view</span></div>
        </div>
      </section>

      <section className="how-faq-section">
        <div><span className="eyebrow"><CircleHelp size={13} /> BEFORE YOU BEGIN</span><h2>Good to know.</h2><p>Kontorol is being presented as a frontend product preview. Live integrations and secure business operations require backend services.</p></div>
        <div className="home-faq-list">
          <details><summary>Can I start with one outlet?</summary><p>Yes. The experience is designed to start with one outlet and grow into multiple branches when you need them.</p></details>
          <details><summary>Can I import products or use barcodes?</summary><p>The catalogue and inventory workflows are designed around SKU and barcode information. File import and scanner integrations need to be connected to production services.</p></details>
          <details><summary>Can my employees see different parts of the workspace?</summary><p>Role-aware navigation is included in the frontend preview. Production permissions must be validated by an authenticated backend.</p></details>
        </div>
      </section>

      <section className="marketing-bottom-cta">
        <span className="eyebrow">START WITH THE ESSENTIALS</span>
        <h2>Make your next business day clearer.</h2>
        <p>Set up your workspace and see how your operations fit together.</p>
        <Link href="/auth/signup" className="button-white">Get started <ArrowRight size={16} /></Link>
      </section>
    </MarketingPageLayout>
  )
}
