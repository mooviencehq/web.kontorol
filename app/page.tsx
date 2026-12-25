import Link from 'next/link'
import Image from 'next/image'
import { ArrowRight, ArrowUpRight, BarChart3, Boxes, Check, ChevronRight, CircleDollarSign, PackageCheck, ShieldCheck, ShoppingBag, Store, Truck } from 'lucide-react'
import { MarketingPageLayout } from '@/features/marketing/site-chrome'

const modules = [
  { icon: Boxes, title: 'Inventory, without the guesswork', text: 'Know what is in stock, what is moving, and what needs attention across every branch.' },
  { icon: ShoppingBag, title: 'A checkout that keeps up', text: 'A fast, intuitive POS built for busy counters, barcode scanning, and offline moments.' },
  { icon: BarChart3, title: 'Your business, in focus', text: 'Turn everyday sales and stock activity into clear, confident decisions.' },
  { icon: Store, title: 'Your store, always open', text: 'Take your best-selling products online with live stock, pickup, and delivery.' },
  { icon: Truck, title: 'Purchases that stay organized', text: 'Manage suppliers, orders, receiving, and payments in one connected workflow.' },
  { icon: ShieldCheck, title: 'Every team, the right access', text: 'Give each person the tools they need, with permissions that protect the rest.' },
]

const businessScenes = [
  {
    image: '/images/retail-checkout.webp',
    alt: 'A shop owner helping a customer at the checkout counter',
    category: 'POINT OF SALE',
    title: 'A smoother sale, from first scan to receipt.',
    description: 'Keep checkout moving while every sale stays connected to your stock.',
    href: '/platform',
    detail: 'Built for the counter',
    className: 'scene-checkout',
  },
  {
    image: '/images/pharmacy.webp',
    alt: 'Bright, well-organized shelves in a neighborhood pharmacy',
    category: 'PHARMACIES',
    title: 'Stay close to every detail.',
    description: 'Keep products, stock, and daily activity organized in one view.',
    href: '/industries',
    detail: 'Organized by outlet',
    className: 'scene-pharmacy',
  },
  {
    image: '/images/produce-stock.webp',
    alt: 'Colorful fresh produce arranged in a grocery store',
    category: 'GROCERY & WHOLESALE',
    title: 'Know what is moving.',
    description: 'See what is on hand and what needs replenishing across your outlets.',
    href: '/industries',
    detail: 'Stock, in clear view',
    className: 'scene-grocery',
  },
  {
    image: '/images/fashion-store.webp',
    alt: 'A shopper browsing clothing in a fashion store',
    category: 'FASHION & LIFESTYLE',
    title: 'Make room for the next sale.',
    description: 'Bring product variants, in-store sales, and online orders together.',
    href: '/industries',
    detail: 'Made to grow with you',
    className: 'scene-fashion',
  },
]

export default function Home() {
  return <MarketingPageLayout activePage="home">
    <section className="hero-section">
      <div className="hero-copy">
        <div className="eyebrow"><span className="eyebrow-dot"/> THE OPERATING SYSTEM FOR RETAIL</div>
        <h1>Run your business.<br/><span>Not around it.</span></h1>
        <p className="hero-subtitle">Inventory, sales, and every moving part—together at last. Meet the calmer way to manage your business.</p>
        <div className="hero-actions">
          <Link href="/auth/signup" className="button-primary">Start free today <ArrowRight size={17}/></Link>
          <a href="#platform" className="button-secondary">Explore the platform <ChevronRight size={16}/></a>
        </div>
        <div className="trust-row">
          <div className="avatar-stack"><span>AO</span><span>BK</span><span>NE</span><span>+</span></div>
          <div><div className="trust-stars">★★★★★</div><p>Built for the people who keep business moving</p></div>
        </div>
      </div>
      <div className="hero-visual">
        <div className="visual-orbit orbit-one"/>
        <div className="visual-orbit orbit-two"/>
        <div className="hero-dashboard">
          <div className="mock-topbar">
            <div className="mock-logo"><span className="brand-mark small"><Boxes size={12}/></span>kontorol</div>
            <div className="mock-profile"><span className="mock-branch">Landmarks &nbsp;Lagos · Ikeja</span><span className="profile-dot">AO</span></div>
          </div>
          <div className="mock-content">
            <div className="mock-heading">
              <div>
                <span className="mock-kicker">MONDAY, 14 DECEMBER 2026</span>
                <h3>Good morning, Amara <span>*</span></h3>
                <p>Here's what's happening with your business today.</p>
              </div>
              <span className="mock-period">This week▼</span>
            </div>
            <div className="mock-stats">
              <div className="mock-stat"><span>Total sales</span><b>NGN 2,458,000</b><small>up 12.8 percent vs last week</small></div>
              <div className="mock-stat"><span>Orders</span><b>1,284</b><small>up 8.2 percent vs last week</small></div>
              <div className="mock-stat"><span>Low stock</span><b>08 items</b><small className="warning-text">Needs attention</small></div>
            </div>
            <div className="mock-chart-card">
              <div className="mock-chart-head">
                <div><b>Sales overview</b><small>Track your revenue over time</small></div>
                <span>Weekly▼</span>
              </div>
              <div className="mock-chart">
                <div className="chart-y"><span>NGN 800k</span><span>NGN 600k</span><span>NGN 400k</span><span>NGN 200k</span></div>
                <div className="chart-graph"><div className="chart-lines"><i className="chart-line"/><i className="chart-line"/><i className="chart-line"/><i className="chart-line"/></div>
                <svg viewBox="0 0 500 155" preserveAspectRatio="none" aria-label="Sales revenue chart">
                  <defs>
                    <linearGradient id="area" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#8053d4" stopOpacity=".23"/>
                      <stop offset="100%" stopColor="#8053d4" stopOpacity="0"/>
                    </linearGradient>
                  </defs>
                  <path d="M0 125 C35 118 42 78 80 91 S132 112 164 82 S210 99 245 61 S302 83 335 53 S381 72 413 42 S464 59 500 16 L500 155 L0 155Z" fill="url(#area)"/>
                  <path d="M0 125 C35 118 42 78 80 91 S132 112 164 82 S210 99 245 61 S302 83 335 53 S381 72 413 42 S464 59 500 16 L500 155 L0 155Z" fill="url(#area)"/>
                </svg>
              </div>
              </div>
            </div>
          </div>
          <div className="mock-float"/>
        </div>
      </div>
    </section>
    <section className="logo-strip">
      <p>MADE FOR THE EVERYDAY MOMENTUM OF</p>
      <div>
        <span>corner<span className="logo-lite">shop</span></span>
        <span className="market-word"><Store size={18}/> MARKETPLACE</span>
        <span className="daily-word">daily<span>goods</span></span>
        <span className="fresh-word">✳ freshmart</span>
        <span className="stock-word">STOCK<span>ROOM</span></span>
      </div>
    </section>
    <section className="home-scenes-section" id="industries">
      <div className="home-scenes-inner">
        <div className="home-scenes-heading">
          <div>
            <span className="eyebrow">MADE FOR THE WORK BEHIND EVERY SALE</span>
            <h2>Built for your kind<br />of <em>business.</em></h2>
          </div>
          <div>
            <p>From the neighborhood shop to a growing group of outlets, bring your everyday operations into better focus.</p>
            <Link href="/industries" className="panel-link">Explore industries <ArrowRight size={14}/></Link>
          </div>
        </div>
        <div className="home-scenes-grid">
          {businessScenes.map(({ image, alt, category, title, description, href, detail, className }, index) => (
            <Link href={href} className={`home-scene-card ${className}`} key={category} style={{ animationDelay: `${index * 100}ms` }}>
              <Image src={image} alt={alt} fill sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 680px" className="home-scene-image" />
              <span className="home-scene-shade" />
              <span className="home-scene-topline"><span className="home-scene-dot" />{category}</span>
              <span className="home-scene-copy">
                <span className="home-scene-detail">{detail}</span>
                <span className="home-scene-title">{title}</span>
                <span className="home-scene-description">{description}</span>
                <span className="home-scene-action">Explore the platform <ArrowUpRight size={15}/></span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
    <section className="platform-section" id="platform"><div className="section-intro"><span className="eyebrow">ONE PLATFORM. A BETTER-RUN BUSINESS.</span><h2>All the moving parts,<br/>moving <em>together.</em></h2><p>From the first scan at the counter to the end-of-day numbers, Kontorol connects the work behind every sale.</p></div><div className="module-grid">{modules.map(({icon:Icon,title,text},i)=><article className="module-card" key={title}><div className="module-icon"><Icon size={19}/></div><span className="module-index">0{i+1}</span><h3>{title}</h3><p>{text}</p><Link href="/platform">Explore module <ArrowUpRight size={14}/></Link></article>)}</div><div className="home-section-link"><p>Explore inventory, POS, finance, customer management, online sales, and more.</p><Link href="/platform" className="panel-link">See the full platform <ArrowRight size={14}/></Link></div></section>
    <section className="workflow-section" id="how-it-works"><div className="workflow-copy"><span className="eyebrow">MADE FOR THE WAY YOU WORK</span><h2>More connected.<br/><em>Less complicated.</em></h2><p>Start with one outlet and bring the rest of your business together as you grow. Your branches, products, people, and numbers all stay in sync.</p><div className="workflow-list"><div><span>01</span><p><b>Set up your business</b><small>Add your outlet, products, and team in minutes.</small></p><Check size={17}/></div><div><span>02</span><p><b>Bring every sale together</b><small>Sell in-store, online, or at the counter.</small></p><Check size={17}/></div><div><span>03</span><p><b>Grow with clarity</b><small>Spot opportunities and act with confidence.</small></p><Check size={17}/></div></div><Link href="/how-it-works" className="panel-link how-it-works-link">See how it works <ArrowRight size={14}/></Link></div><div className="workflow-art"><div className="art-bg-circle"/><div className="art-window"><div className="art-window-head"><span/> <span/> <span/><div>Business overview</div></div><div className="art-window-body"><div className="art-side"><i className="chart-line"/><i className="chart-line"/><i className="chart-line"/><i className="chart-line"/></div><div className="art-main"><div className="art-greeting">Your business is in a good place.</div><div className="art-cards"><span/><span/><span/></div><div className="art-graph"><i className="chart-line"/><i className="chart-line"/><i className="chart-line"/><i className="chart-line"/><i className="chart-line"/><i className="chart-line"/><i className="chart-line"/></div><div className="art-orders"><b/><b/><b/></div></div></div></div><div className="art-chip chip-sales"><span>up </span><div><small>SALES TODAY</small><b>NGN 486,200</b></div></div><div className="art-chip chip-sync"><span><Check size={14}/></span><div><small>ALL OUTLETS</small><b>In sync</b></div></div></div></section>
    <section className="home-details-section"><div className="home-details-inner"><div className="section-intro"><span className="eyebrow">BUILT FOR THE WHOLE DAY</span><h2>From opening up<br/>to <em>closing out.</em></h2><p>One connected workflow keeps your team and numbers moving in the same direction.</p></div><div className="home-detail-grid"><article><span>01 · SELL</span><h3>Keep checkout moving</h3><p>Find products quickly, apply discounts, accept different payment types, and keep the queue moving at busy hours.</p></article><article><span>02 · STAY IN STOCK</span><h3>Know what needs attention</h3><p>See stock across outlets, receive supplier deliveries, transfer items, and catch low-stock issues earlier.</p></article><article><span>03 · UNDERSTAND</span><h3>Make decisions with context</h3><p>Bring sales, purchases, cash movements, and performance reports together in a clearer daily view.</p></article></div></div></section>
    <section className="pricing-section" id="pricing"><div className="pricing-inner"><div><span className="eyebrow">A FRESH START FOR YOUR BUSINESS</span><h2>Everything you need<br/>to <em>get moving.</em></h2><p>One simple plan to start. No complicated setup, no hidden extras.</p><Link href="/pricing" className="panel-link pricing-details-link">Explore plans and pricing <ArrowRight size={14}/></Link></div><div className="pricing-card"><div className="plan-tag">EARLY ACCESS</div><h3>Kontorol Essentials</h3><p>Everything to bring your business into focus.</p><div className="price"><strong>NGN 0</strong><span>/ for your first 30 days</span></div><ul><li><Check size={15}/> Point of sale & inventory</li><li><Check size={15}/> One business, multiple outlets</li><li><Check size={15}/> Sales insights & reports</li><li><Check size={15}/> Your team, your permissions</li></ul><Link href="/auth/signup" className="button-primary price-cta">Start your free trial <ArrowRight size={16}/></Link><small>No card required to get started</small></div></div></section>
    <section className="home-faq-section"><div className="section-intro"><span className="eyebrow">GOOD QUESTIONS</span><h2>A few things to<br/><em>know up front.</em></h2></div><div className="home-faq-list"><fieldset><legend>Can I manage more than one outlet?</legend><p>Yes. Kontorol is designed for businesses that need a shared view across branches while managing each outlet’s daily activity.</p></fieldset><fieldset><legend>Can my team have different levels of access?</legend><p>Yes. The workspace includes roles for owners, managers, cashiers, inventory, finance, procurement, sales, and audit teams.</p></fieldset><fieldset><legend>Does Kontorol support online and in-store sales?</legend><p>The product is designed to bring point-of-sale, online-store, and marketplace order workflows into one business view.</p></fieldset><fieldset><legend>Is my business data kept private?</legend><p>Yes. Each business has its own secure workspace, and team members only see the outlets and records their role allows.</p></fieldset></div><div className="home-faq-link"><Link href="/how-it-works" className="panel-link">Explore the setup guide <ArrowRight size={14}/></Link></div></section>
    <section className="final-cta"><div className="cta-orb orb-a"/><div className="cta-orb orb-b"/><span className="eyebrow">YOUR NEXT CHAPTER STARTS HERE</span><h2>Make room to grow.</h2><p>Bring your business into focus—and get back to what you do best.</p><Link href="/auth/signup" className="button-white">Get started with Kontorol <ArrowRight size={16}/></Link><small>Free to try. Ready when you are.</small></section>
  </MarketingPageLayout>
}
