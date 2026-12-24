'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import { Printer, X } from 'lucide-react'
import { businessService, settingsService } from '@/services'

export type ReceiptBrand = {
  name: string
  legalName?: string
  logoUrl?: string
  email?: string
  phone?: string
  address?: string
  taxId?: string
  primaryColor?: string
  currency?: string
  receiptTemplate?: string
  receiptFooter?: string
  outletName?: string
}

export type ReceiptLine = {
  name: string
  sku?: string
  quantity: number
  unitPrice: number
  discount?: number
  total: number
}

export type ReceiptData = {
  title?: string
  reference: string
  date?: string
  customer?: string
  cashier?: string
  outlet?: string
  channel?: string
  paymentMethod?: string
  paymentStatus?: string
  status?: string
  lines: ReceiptLine[]
  subtotal?: number
  discount?: number
  tax?: number
  deliveryFee?: number
  total: number
  notes?: string
  currency?: string
}

function parseObject(value: unknown): Record<string, any> {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return parsed && typeof parsed === 'object' ? parsed : {}
    } catch {
      return {}
    }
  }
  return value && typeof value === 'object' ? value as Record<string, any> : {}
}

function num(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

export function formatReceiptMoney(value: number | undefined, currency = 'NGN'): string {
  const amount = num(value)
  try {
    return new Intl.NumberFormat('en-NG', { style: 'currency', currency: currency || 'NGN' }).format(amount)
  } catch {
    return `${currency || 'NGN'} ${amount.toLocaleString('en-NG')}`
  }
}

function formatReceiptDate(value?: string): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString('en-NG', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/** Loads the business details, logo, brand colour, template and footer used on receipts. */
export async function loadReceiptBrand(): Promise<ReceiptBrand> {
  try {
    const brand = await businessService.receiptBrand()
    if (brand && typeof brand === 'object') {
      return {
        name: String(brand.name || 'Your business'),
        legalName: brand.legalName || '',
        logoUrl: brand.logoUrl || '',
        email: brand.email || '',
        phone: brand.phone || '',
        address: brand.address || '',
        taxId: brand.taxId || '',
        primaryColor: brand.primaryColor || '#6642c2',
        currency: brand.currency || 'NGN',
        receiptTemplate: brand.receiptTemplate || '',
        receiptFooter: brand.receiptFooter || '',
        outletName: brand.outletName || '',
      }
    }
  } catch {
    // Older API or role without the receipt endpoint: fall back to the
    // business onboarding data and settings below.
  }
  const [onboarding, settings] = await Promise.all([
    businessService.onboarding().catch(() => null),
    settingsService.get().catch(() => null),
  ])
  const business = (onboarding as any)?.business || {}
  const profile = (onboarding as any)?.profile || {}
  const outlet = (onboarding as any)?.outlet || {}
  const branding = parseObject(business.branding)
  const metadata = parseObject(profile.metadata)
  const taxSettings = parseObject(metadata.taxSettings)
  const receiptSettings = parseObject(metadata.receiptSettings)
  const s = (settings || {}) as Record<string, any>
  return {
    name: business.name || profile.name || 'Your business',
    legalName: business.legalName || profile.legalName || '',
    logoUrl: business.logoUrl || profile.logoUrl || s.logoUrl || '',
    email: business.email || profile.email || s.email || '',
    phone: business.phone || profile.phone || '',
    address: [profile.address || outlet.address, profile.city || outlet.city, profile.state || outlet.state, profile.country || outlet.country, profile.postalCode || outlet.postalCode]
      .filter(Boolean).join(', '),
    taxId: taxSettings.taxId || '',
    primaryColor: branding.primaryColor || '#6642c2',
    currency: s.currency || business.currency || 'NGN',
    receiptTemplate: s.receiptTemplate || '',
    receiptFooter: s.receiptFooter || receiptSettings.footer || '',
    outletName: outlet.name || '',
  }
}

export function receiptFromOrder(order: any, fallbackOutlet?: string): ReceiptData {
  const rawLines = Array.isArray(order?.lines) ? order.lines : Array.isArray(order?.items) ? order.items : []
  return {
    title: 'Order receipt',
    reference: String(order?.orderNumber || order?.reference || order?.orderId || ''),
    date: order?.createdAt || order?.issuedAt || new Date().toISOString(),
    customer: order?.customerName || order?.customer || '',
    outlet: order?.outletName || order?.branchName || fallbackOutlet || '',
    channel: order?.channel || '',
    paymentMethod: order?.paymentMethod || '',
    paymentStatus: order?.paymentStatus || '',
    status: order?.status || '',
    lines: rawLines.map((line: any) => ({
      name: String(line.productName || line.name || 'Item'),
      sku: line.sku || '',
      quantity: num(line.quantity),
      unitPrice: num(line.unitPrice),
      discount: num(line.discount),
      total: num(line.total ?? (num(line.unitPrice) * num(line.quantity) - num(line.discount))),
    })),
    subtotal: num(order?.subtotal),
    discount: num(order?.discount),
    tax: num(order?.tax),
    deliveryFee: num(order?.deliveryFee),
    total: num(order?.total),
    notes: order?.notes || '',
    currency: order?.currency || '',
  }
}

export function receiptFromSale(sale: any, fallbackOutlet?: string): ReceiptData {
  const rawLines = Array.isArray(sale?.items) ? sale.items : []
  return {
    title: 'Sales receipt',
    reference: String(sale?.receiptNumber || sale?.reference || sale?.id || ''),
    date: sale?.createdAt || new Date().toISOString(),
    customer: sale?.customerName || sale?.customer?.name || '',
    cashier: sale?.cashierName || sale?.cashier?.name || '',
    outlet: sale?.branchName || sale?.outlet?.name || fallbackOutlet || '',
    paymentMethod: sale?.paymentMethod || '',
    paymentStatus: sale?.paymentStatus || '',
    status: sale?.status || '',
    lines: rawLines.map((line: any) => ({
      name: String(line.productName || line.name || 'Item'),
      sku: line.sku || '',
      quantity: num(line.quantity),
      unitPrice: num(line.unitPrice),
      discount: num(line.discount),
      total: num(line.total ?? (num(line.unitPrice) * num(line.quantity) - num(line.discount))),
    })),
    subtotal: num(sale?.subtotal),
    discount: num(sale?.discount),
    tax: num(sale?.tax),
    deliveryFee: num(sale?.deliveryFee),
    total: num(sale?.total),
    notes: sale?.notes || '',
    currency: sale?.currency || '',
  }
}

function clean(value?: string): string {
  return (value || '').trim()
}

function humanize(value?: string): string {
  const text = clean(value)
  return text ? text.replace(/_/g, ' ') : ''
}

/** The visual receipt card used both in the app and in the print window. */
export function ReceiptSheet({ brand, receipt }: { brand: ReceiptBrand; receipt: ReceiptData }) {
  const accent = brand.primaryColor || '#6642c2'
  const currency = receipt.currency || brand.currency || 'NGN'
  const money = (value?: number) => formatReceiptMoney(value, currency)
  const meta = [
    ['Receipt no.', clean(receipt.reference)],
    ['Date', formatReceiptDate(receipt.date)],
    ['Outlet', clean(receipt.outlet)],
    ['Cashier', clean(receipt.cashier)],
    ['Customer', clean(receipt.customer) || 'Walk-in customer'],
    ['Payment', humanize(receipt.paymentMethod)],
    ['Channel', humanize(receipt.channel)],
    ['Status', humanize(receipt.status || receipt.paymentStatus)],
  ].filter(([, value]) => value) as [string, string][]
  const contactLine = [clean(brand.phone), clean(brand.email)].filter(Boolean).join('  ·  ')
  const hasDiscount = num(receipt.discount) > 0
  const hasTax = num(receipt.tax) > 0
  const hasDelivery = num(receipt.deliveryFee) > 0
  const templateLines = clean(brand.receiptTemplate).split(/\r?\n/).filter((line) => line.trim())
  const footerLines = clean(brand.receiptFooter).split(/\r?\n/).filter((line) => line.trim())

  return (
    <article className="receipt-sheet" style={{ '--receipt-accent': accent } as CSSProperties}>
      <div className="receipt-accent" />
      <header className="receipt-head">
        <div className="receipt-logo">
          {brand.logoUrl ? <img src={brand.logoUrl} alt={`${brand.name} logo`} /> : <span>{brand.name.slice(0, 1).toUpperCase()}</span>}
        </div>
        <div className="receipt-business">
          <h3>{brand.name}</h3>
          {brand.legalName && brand.legalName !== brand.name && <p className="receipt-legal">{brand.legalName}</p>}
          {brand.address && <p>{brand.address}</p>}
          {contactLine && <p>{contactLine}</p>}
          {brand.taxId && <p>Tax ID: {brand.taxId}</p>}
        </div>
      </header>

      <div className="receipt-meta">
        {meta.map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <table className="receipt-items">
        <thead>
          <tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr>
        </thead>
        <tbody>
          {receipt.lines.length ? receipt.lines.map((line, index) => (
            <tr key={`${line.name}-${index}`}>
              <td>
                <strong>{line.name}</strong>
                {line.sku && <small>{line.sku}</small>}
              </td>
              <td>{line.quantity}</td>
              <td>{money(line.unitPrice)}</td>
              <td>{money(line.total)}</td>
            </tr>
          )) : (
            <tr><td colSpan={4} className="receipt-empty">No items on this receipt.</td></tr>
          )}
        </tbody>
      </table>

      <div className="receipt-totals">
        <div><span>Subtotal</span><b>{money(receipt.subtotal)}</b></div>
        {hasDiscount && <div><span>Discount</span><b>−{money(receipt.discount)}</b></div>}
        {hasTax && <div><span>Tax</span><b>{money(receipt.tax)}</b></div>}
        {hasDelivery && <div><span>Delivery</span><b>{money(receipt.deliveryFee)}</b></div>}
        <div className="receipt-total-row"><span>Total</span><b>{money(receipt.total)}</b></div>
        {clean(receipt.paymentStatus) && (
          <div className="receipt-pay-row"><span>Payment status</span><b>{humanize(receipt.paymentStatus)}</b></div>
        )}
      </div>

      {templateLines.length > 0 && (
        <div className="receipt-message">
          {templateLines.map((line, index) => <p key={index}>{line}</p>)}
        </div>
      )}

      <footer className="receipt-foot">
        {footerLines.length > 0
          ? footerLines.map((line, index) => <p key={index}>{line}</p>)
          : <p>Thank you for shopping with us!</p>}
        <small>{brand.name}{brand.legalName && brand.legalName !== brand.name ? ` · ${brand.legalName}` : ''}</small>
      </footer>
    </article>
  )
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Opens the browser print dialog with a clean, branded receipt page. */
export function printReceipt(brand: ReceiptBrand, receipt: ReceiptData) {
  const win = window.open('', '_blank', 'width=460,height=760,scrollbars=yes')
  if (!win) return false
  const accent = brand.primaryColor || '#6642c2'
  const currency = receipt.currency || brand.currency || 'NGN'
  const money = (value?: number) => escapeHtml(formatReceiptMoney(value, currency))
  const esc = (value?: string) => escapeHtml(clean(value))
  const meta: [string, string][] = [
    ['Receipt no.', clean(receipt.reference)],
    ['Date', formatReceiptDate(receipt.date)],
    ['Outlet', clean(receipt.outlet)],
    ['Cashier', clean(receipt.cashier)],
    ['Customer', clean(receipt.customer) || 'Walk-in customer'],
    ['Payment', humanize(receipt.paymentMethod)],
    ['Channel', humanize(receipt.channel)],
    ['Status', humanize(receipt.status || receipt.paymentStatus)],
  ].filter(([, value]) => value) as [string, string][]
  const contactLine = [clean(brand.phone), clean(brand.email)].filter(Boolean).join('  ·  ')
  const templateLines = clean(brand.receiptTemplate).split(/\r?\n/).filter((line) => line.trim())
  const footerLines = clean(brand.receiptFooter).split(/\r?\n/).filter((line) => line.trim())
  const hasDiscount = num(receipt.discount) > 0
  const hasTax = num(receipt.tax) > 0
  const hasDelivery = num(receipt.deliveryFee) > 0
  const logo = clean(brand.logoUrl)
    ? `<div class="logo"><img src="${escapeHtml(brand.logoUrl || '')}" alt="Logo" /></div>`
    : `<div class="logo placeholder">${escapeHtml((brand.name || 'B').slice(0, 1).toUpperCase())}</div>`

  const html = `<!doctype html>
<html><head><meta charset="utf-8" /><title>${esc(receipt.title || 'Receipt')} ${esc(receipt.reference)}</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 24px 16px; background: #f4f1f8; font-family: 'Segoe UI', system-ui, -apple-system, Arial, sans-serif; color: #2b2433; }
  .sheet { width: 100%; max-width: 380px; margin: 0 auto; background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 30px rgba(36, 24, 60, .12); }
  .accent { height: 7px; background: linear-gradient(90deg, ${accent}, #b79bea); }
  .head { display: flex; gap: 12px; align-items: center; padding: 18px 20px 12px; }
  .logo { flex: 0 0 56px; width: 56px; height: 56px; border: 1px solid #e8e2f0; border-radius: 12px; display: flex; align-items: center; justify-content: center; overflow: hidden; background: #faf8fd; color: ${accent}; font-size: 22px; font-weight: 800; }
  .logo img { max-width: 100%; max-height: 100%; object-fit: contain; padding: 4px; }
  .business h1 { margin: 0 0 3px; font-size: 17px; letter-spacing: .2px; }
  .business p { margin: 0 0 2px; font-size: 11.5px; color: #6f6a76; line-height: 1.45; }
  .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 8px 14px; padding: 12px 20px; margin: 0 12px; background: #faf8fd; border: 1px solid #f0edf4; border-radius: 12px; }
  .meta span { display: block; font-size: 9.5px; letter-spacing: .6px; text-transform: uppercase; color: #9a94a2; margin-bottom: 2px; }
  .meta strong { font-size: 11.5px; font-weight: 600; color: #2b2433; word-break: break-word; }
  table { width: 100%; border-collapse: collapse; margin-top: 14px; padding: 0 20px; }
  thead th { font-size: 9.5px; letter-spacing: .6px; text-transform: uppercase; color: #9a94a2; text-align: right; padding: 0 8px 8px; border-bottom: 1px dashed #e6e1ec; }
  thead th:first-child { text-align: left; }
  tbody td { font-size: 12px; padding: 9px 8px; border-bottom: 1px solid #f3f0f7; text-align: right; vertical-align: top; }
  tbody td:first-child { text-align: left; }
  tbody td strong { display: block; font-weight: 600; }
  tbody td small { display: block; color: #9a94a2; font-size: 10px; margin-top: 2px; }
  .totals { margin: 12px 20px 0; padding-top: 4px; }
  .totals div { display: flex; justify-content: space-between; font-size: 12px; padding: 4px 0; color: #6f6a76; }
  .totals b { color: #2b2433; }
  .total-row { margin-top: 8px; padding: 10px 12px !important; background: #f6f1fd; border: 1px solid #eadff9; border-radius: 10px; font-size: 15px !important; font-weight: 700; color: #2b2433 !important; }
  .total-row b { font-size: 16px; color: ${accent}; }
  .message { margin: 14px 20px 0; padding: 10px 12px; border-left: 3px solid ${accent}; background: #faf8fd; border-radius: 0 8px 8px 0; }
  .message p { margin: 0 0 3px; font-size: 11px; color: #5f5a66; line-height: 1.5; }
  .foot { margin-top: 16px; padding: 14px 20px 18px; border-top: 1px dashed #e6e1ec; text-align: center; }
  .foot p { margin: 0 0 3px; font-size: 11.5px; color: #5f5a66; line-height: 1.5; }
  .foot small { display: block; margin-top: 6px; font-size: 10px; color: #a39aae; }
  @media print { body { padding: 0; background: #fff; } .sheet { box-shadow: none; max-width: 100%; } }
</style></head>
<body>
  <div class="sheet">
    <div class="accent"></div>
    <div class="head">
      ${logo}
      <div class="business">
        <h1>${esc(brand.name)}</h1>
        ${brand.legalName && brand.legalName !== brand.name ? `<p>${esc(brand.legalName)}</p>` : ''}
        ${brand.address ? `<p>${esc(brand.address)}</p>` : ''}
        ${contactLine ? `<p>${esc(contactLine)}</p>` : ''}
        ${brand.taxId ? `<p>Tax ID: ${esc(brand.taxId)}</p>` : ''}
      </div>
    </div>
    <div class="meta">
      ${meta.map(([label, value]) => `<div><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`).join('')}
    </div>
    <table>
      <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr></thead>
      <tbody>
        ${receipt.lines.length ? receipt.lines.map((line) => `
          <tr>
            <td><strong>${esc(line.name)}</strong>${line.sku ? `<small>${esc(line.sku)}</small>` : ''}</td>
            <td>${line.quantity}</td>
            <td>${money(line.unitPrice)}</td>
            <td>${money(line.total)}</td>
          </tr>`).join('') : '<tr><td colspan="4">No items on this receipt.</td></tr>'}
      </tbody>
    </table>
    <div class="totals">
      <div><span>Subtotal</span><b>${money(receipt.subtotal)}</b></div>
      ${hasDiscount ? `<div><span>Discount</span><b>−${money(receipt.discount)}</b></div>` : ''}
      ${hasTax ? `<div><span>Tax</span><b>${money(receipt.tax)}</b></div>` : ''}
      ${hasDelivery ? `<div><span>Delivery</span><b>${money(receipt.deliveryFee)}</b></div>` : ''}
      <div class="total-row"><span>Total</span><b>${money(receipt.total)}</b></div>
    </div>
    ${templateLines.length ? `<div class="message">${templateLines.map((line) => `<p>${esc(line)}</p>`).join('')}</div>` : ''}
    <div class="foot">
      ${(footerLines.length ? footerLines : ['Thank you for shopping with us!']).map((line) => `<p>${esc(line)}</p>`).join('')}
      <small>${esc(brand.name)}${brand.legalName && brand.legalName !== brand.name ? ` · ${esc(brand.legalName)}` : ''}</small>
    </div>
  </div>
</body></html>`

  win.document.open()
  win.document.write(html)
  win.document.close()
  win.focus()
  window.setTimeout(() => {
    win.print()
  }, 300)
  return true
}

/** Modal wrapper with the receipt preview and a Print button. */
export function ReceiptModal({ brand, receipt, onClose }: { brand: ReceiptBrand; receipt: ReceiptData; onClose: () => void }) {
  const [printError, setPrintError] = useState('')

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function handlePrint() {
    const opened = printReceipt(brand, receipt)
    setPrintError(opened ? '' : 'Pop-up blocked. Allow pop-ups to print this receipt.')
  }

  return (
    <div className="modal-backdrop receipt-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="receipt-modal" role="dialog" aria-modal="true" aria-label={`${receipt.title || 'Receipt'} ${receipt.reference}`}>
        <div className="receipt-modal-bar">
          <div>
            <strong>{receipt.title || 'Receipt'}</strong>
            <span>{receipt.reference}</span>
          </div>
          <div className="receipt-modal-actions">
            <button type="button" className="primary-button" onClick={handlePrint}>
              <Printer size={14} /> Print receipt
            </button>
            <button type="button" className="receipt-modal-close" aria-label="Close receipt" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="receipt-modal-body">
          <ReceiptSheet brand={brand} receipt={receipt} />
          {printError && <p className="module-error" role="alert">{printError}</p>}
        </div>
      </section>
    </div>
  )
}
