import Link from 'next/link'
import {
  Activity,
  ArrowRight,
  BarChart3,
  Boxes,
  CircleDollarSign,
  Globe,
  PackageCheck,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  Store,
  Users,
} from 'lucide-react'
import { MarketingPageLayout } from '@/features/marketing/site-chrome'

const modules = [
  {
    icon: ShoppingBag,
    category: 'SELL',
    title: 'Point of sale',
    description: 'Move checkout along with product lookup, barcode-ready item flows, flexible payments, held sales, receipts, and shift close.',
    features: ['Fast cart building', 'Cash, card, and transfer records', 'Returns and refund workflows', 'Cash drawer reconciliation'],
  },
  {
    icon: Boxes,
    category: 'CONTROL',
    title: 'Inventory management',
    description: 'Know what is on hand and where. Keep stock movements visible across branches, from receiving to transfer and stock count.',
    features: ['Stock in and stock out', 'Branch transfers and adjustments', 'Low-stock and expiry review', 'Inventory valuation'],
  },
  {
    icon: PackageCheck,
    category: 'ORGANIZE',
    title: 'Product catalogue',
    description: 'Keep product details, pricing, categories, variants, barcodes, and online selling preferences organized together.',
    features: ['SKU and barcode fields', 'Categories, brands, and variants', 'Bundles and product visibility', 'Import-ready catalogue workflows'],
  },
  {
    icon: Receipt,
    category: 'REPLENISH',
    title: 'Purchasing & suppliers',
    description: 'Connect purchase requests, supplier orders, goods receiving, returns, and supplier payment records.',
    features: ['Supplier directory', 'Purchase requests and approvals', 'Goods receiving', 'Supplier balances and statements'],
  },
  {
    icon: Users,
    category: 'CONNECT',
    title: 'Customers & team',
    description: 'Keep customer context close to sales and give employees access that matches their day-to-day responsibilities.',
    features: ['Customer profiles and groups', 'Loyalty and purchase history', 'Role-based navigation', 'Outlet assignment and team access'],
  },
  {
    icon: CircleDollarSign,
    category: 'UNDERSTAND',
    title: 'Finance & reporting',
    description: 'Bring income, expenses, cash movement, and business performance into clear, useful views.',
    features: ['Income and expense records', 'Cash flow and profit views', 'Sales and inventory reports', 'Tax and reconciliation workflows'],
  },
  {
    icon: Globe,
    category: 'GROW',
    title: 'Online store',
    description: 'Extend your catalogue beyond the counter with storefront order, delivery, and pickup workflows.',
    features: ['Product availability controls', 'Delivery zones and pickup', 'Online order status tracking', 'Payment workflow placeholders'],
  },
  {
    icon: Store,
    category: 'EXTEND',
    title: 'Marketplace & missed sales',
    description: 'Review marketplace activity and turn searches that did not find a product into useful stock signals.',
    features: ['Marketplace connection records', 'Product and stock sync workflows', 'Missed search register', 'Product matching and replenishment actions'],
  },
]

export default function PlatformPage() {
  return (
    <MarketingPageLayout activePage="platform">
      <section className="marketing-subhero">
        <div className="marketing-subhero-inner">
          <span className="eyebrow"><span className="eyebrow-dot" /> THE KONTOROL PLATFORM</span>
          <h1>One business.<br /><em>One connected view.</em></h1>
          <p>Bring checkout, stock, purchasing, people, finance, and online orders into a workspace that helps your whole business move together.</p>
          <div className="marketing-subhero-actions">
            <Link href="/auth/signup" className="button-primary">Start your free trial <ArrowRight size={16} /></Link>
            <Link href="/how-it-works" className="button-secondary">See how it works <ArrowRight size={15} /></Link>
          </div>
          <div className="platform-proof-row">
            <span><Boxes size={15} /> Multi-outlet ready</span>
            <span><ShieldCheck size={15} /> Role-aware workspace</span>
            <span><Activity size={15} /> Connected operations</span>
          </div>
        </div>
        <div className="platform-hero-card">
          <div className="platform-hero-card-top"><span><span className="online-dot" /> BUSINESS PULSE</span><small>THIS WEEK</small></div>
          <div className="platform-hero-metrics">
            <div><small>Sales</small><b>₦2.46m</b><span>Across 3 outlets</span></div>
            <div><small>Orders</small><b>1,284</b><span>In-store + online</span></div>
            <div><small>Stock alerts</small><b>08</b><span>Need a closer look</span></div>
          </div>
          <div className="platform-hero-flow">
            <span><ShoppingBag size={15} /> Sale recorded</span><i /><span><Boxes size={15} /> Stock updated</span><i /><span><BarChart3 size={15} /> Reports refreshed</span>
          </div>
        </div>
      </section>

      <section className="platform-module-section">
        <div className="marketing-section-heading">
          <span className="eyebrow">ONE WORKSPACE, CONNECTED MODULES</span>
          <h2>Built around the<br /><em>work you already do.</em></h2>
          <p>Start with everyday sales and stock, then bring more operations into the same clear view as your business grows.</p>
        </div>
        <div className="platform-module-grid">
          {modules.map(({ icon: Icon, category, title, description, features }, index) => (
            <article className="platform-module-card" key={title}>
              <div className="platform-module-card-top"><span className="module-icon"><Icon size={18} /></span><small>0{index + 1} · {category}</small></div>
              <h3>{title}</h3>
              <p>{description}</p>
              <ul>{features.map((feature) => <li key={feature}><span>✓</span>{feature}</li>)}</ul>
            </article>
          ))}
        </div>
      </section>

      <section className="platform-roles-section">
        <div>
          <span className="eyebrow">THE RIGHT VIEW FOR EVERY ROLE</span>
          <h2>Give your people<br /><em>room to do their best.</em></h2>
          <p>Owners, managers, cashiers, inventory teams, accountants, procurement, sales, and auditors each have different work to do. Kontorol’s role-aware workspace is designed to keep everyday tasks clear.</p>
          <Link href="/how-it-works#team" className="panel-link">Explore team setup <ArrowRight size={14} /></Link>
        </div>
        <div className="platform-role-list">
          {[
            ['Business owner', 'A connected view of performance and operations'],
            ['Branch manager', 'Daily oversight of people, orders, and stock'],
            ['Cashier', 'A focused counter and register workflow'],
            ['Inventory & procurement', 'Movement, receiving, and replenishment tools'],
            ['Finance & auditor', 'Clear financial records and read-only review'],
          ].map(([role, description]) => (
            <article key={role}><span><Users size={15} /></span><div><b>{role}</b><small>{description}</small></div><ArrowRight size={14} /></article>
          ))}
        </div>
      </section>

      <section className="platform-integrations-section">
        <div className="platform-integration-icon"><Globe size={20} /></div>
        <div><span className="eyebrow">READY TO EXTEND</span><h2>Room for the next channel.</h2><p>Online storefronts, delivery and pickup, marketplace providers, payment partners, and additional branches are part of the platform direction.</p></div>
        <Link href="/how-it-works" className="panel-link">Explore the workflow <ArrowRight size={14} /></Link>
      </section>

      <section className="marketing-bottom-cta">
        <span className="eyebrow">A CLEARER WAY TO RUN YOUR BUSINESS</span>
        <h2>Bring your moving parts together.</h2>
        <p>See how Kontorol can fit into your business day.</p>
        <Link href="/auth/signup" className="button-white">Get started <ArrowRight size={16} /></Link>
      </section>
    </MarketingPageLayout>
  )
}
