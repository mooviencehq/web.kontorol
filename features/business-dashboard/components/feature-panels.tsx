'use client'
import { useConfirm } from '@/components/ui/app-dialog'

import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Copy, Globe, KeyRound, RefreshCw, Send, ShieldCheck } from 'lucide-react'
import { marketplaceService } from '@/services/marketplace.service'
import { onlineStoreService } from '@/services/online-store.service'
import { reportsService } from '@/services/reports.service'
import { handleError, handleSuccess } from '@/lib/error-handler'

const naira = (value: unknown) => `₦${Number(value || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`
const label = (key: string) => key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())

function copy(text: string) {
  void navigator.clipboard?.writeText(text).then(() => handleSuccess('Copied'))
}

function CopyField({ value, mono = true }: { value: string; mono?: boolean }) {
  return (
    <span className={`copy-field ${mono ? 'mono' : ''}`}>
      <span>{value}</span>
      <button type="button" aria-label="Copy" onClick={() => copy(value)}><Copy size={13} /></button>
    </span>
  )
}

// ─── Marketplace webhooks ─────────────────────────────────────────────

export function MarketplaceWebhooksPanel({ canManage }: { canManage: boolean }) {
  const [confirmAction, confirmDialog] = useConfirm()
  const [items, setItems] = useState<any[]>([])
  const [secrets, setSecrets] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const data = await marketplaceService.list({ limit: 50 })
      setItems(data?.items || [])
    } catch {
      setItems([])
    }
  }, [])

  useEffect(() => {
    void load()
    const connected = (event: Event) => {
      const record = (event as CustomEvent).detail
      if (record?.id && record.webhookSecret) setSecrets((s) => ({ ...s, [record.id]: record.webhookSecret }))
      void load()
    }
    window.addEventListener('kontorol:marketplace-connected', connected)
    return () => window.removeEventListener('kontorol:marketplace-connected', connected)
  }, [load])

  async function rotate(item: any) {
    if (!(await confirmAction({ title: `Generate a new secret for ${item.platform}?`, text: 'The old secret stops working immediately. Update it in the marketplace dashboard straight away.', confirmLabel: 'Generate new secret', tone: 'danger' }))) return
    setBusy(item.id)
    try {
      const data = await marketplaceService.rotateWebhookSecret(item.id)
      const secret = data?.record?.webhookSecret
      if (secret) setSecrets((s) => ({ ...s, [item.id]: secret }))
      handleSuccess('New webhook secret generated')
    } catch (error) {
      handleError(error, 'Could not rotate the secret')
    } finally {
      setBusy(null)
    }
  }

  async function sync(item: any) {
    setBusy(item.id)
    try {
      const data = await marketplaceService.sync(item.id)
      handleSuccess(data?.message || `Prepared ${data?.productsPrepared ?? 0} products`)
      await load()
    } catch (error) {
      handleError(error, 'Sync failed')
    } finally {
      setBusy(null)
    }
  }

  if (!items.length) return null
  return (
    <section className="panel section-panel feature-panel">
      <div className="feature-panel-head">
        <div><h2>Order webhooks</h2><p>Paste the webhook URL and secret into each delivery platform so new orders land in Kontorol automatically. Requests are signed with HMAC-SHA256.</p></div>
      </div>
      <div className="feature-cards">
        {items.map((item) => (
          <article className="feature-card" key={item.id}>
            <header>
              <b>{String(item.platform).replace(/_/g, ' ')}</b>
              <span className={`status-pill ${item.status === 'active' ? 'green' : 'amber'}`}>{item.status}</span>
            </header>
            <dl>
              <dt>Webhook URL</dt><dd><CopyField value={item.webhookUrl} /></dd>
              <dt>Signing secret</dt>
              <dd>{secrets[item.id] ? <><CopyField value={secrets[item.id]} /><small className="warn">Copy it now. It won&apos;t be shown again.</small></> : <span className="muted">Hidden. Rotate to get a new one.</span>}</dd>
              <dt>API key</dt><dd className="mono">{item.apiKeyMasked || 'Not set'}</dd>
              <dt>Last sync</dt><dd>{item.lastSyncAt ? new Date(item.lastSyncAt).toLocaleString() : 'Never'}{item.lastError ? <small className="warn">{item.lastError}</small> : null}</dd>
            </dl>
            {canManage && (
              <footer>
                <button className="outline-button" type="button" disabled={busy === item.id} onClick={() => void sync(item)}><RefreshCw size={14} /> Sync menu</button>
                <button className="outline-button" type="button" disabled={busy === item.id} onClick={() => void rotate(item)}><KeyRound size={14} /> Rotate secret</button>
              </footer>
            )}
          </article>
        ))}
      </div>
      {confirmDialog}
    </section>
  )
}

// ─── Custom domain ────────────────────────────────────────────────────

export function StoreDomainPanel({ canManage }: { canManage: boolean }) {
  const [status, setStatus] = useState<any>(null)
  const [domain, setDomain] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const load = useCallback(async () => {
    try {
      const data = await onlineStoreService.domainStatus()
      setStatus(data)
      setDomain(data?.domain || '')
    } catch {
      setStatus(null)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  async function save(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      setStatus(await onlineStoreService.setDomain(domain.trim()))
      handleSuccess(domain.trim() ? 'Domain saved. Add the DNS records below.' : 'Custom domain removed')
    } catch (error) {
      handleError(error, 'Could not save the domain')
    } finally {
      setBusy(false)
    }
  }

  async function verify() {
    setBusy(true)
    try {
      const data = await onlineStoreService.verifyDomain()
      setStatus(data)
      setMessage(data?.message || '')
      if (data?.verified) handleSuccess('Domain verified')
    } catch (error) {
      handleError(error, 'Verification failed')
    } finally {
      setBusy(false)
    }
  }

  if (!status) return null
  return (
    <section className="panel section-panel feature-panel">
      <div className="feature-panel-head">
        <div><h2><Globe size={17} /> Store address</h2><p>Your store is always live on its Kontorol address. Connect your own domain to use your brand.</p></div>
      </div>
      <div className="domain-grid">
        <div>
          <span className="feature-label">Kontorol address</span>
          {status.subdomain ? <CopyField value={`https://${status.subdomain}`} /> : <span className="muted">Not available</span>}
        </div>
        <form onSubmit={save}>
          <span className="feature-label">Custom domain {status.domain && (status.verified
            ? <span className="status-pill green"><ShieldCheck size={12} /> Verified</span>
            : <span className="status-pill amber">Awaiting DNS</span>)}</span>
          <div className="domain-input">
            <input value={domain} disabled={!canManage || busy} placeholder="shop.yourbrand.com" onChange={(e) => setDomain(e.target.value)} />
            {canManage && <button className="primary-button" type="submit" disabled={busy || domain.trim() === (status.domain || '')}>Save</button>}
          </div>
        </form>
      </div>
      {status.dnsRecords?.length > 0 && !status.verified && (
        <>
          <p className="feature-hint">Add these records at your domain provider, then press Verify. DNS changes can take up to an hour to show.</p>
          <div className="table-wrap">
            <table className="admin-table">
              <thead><tr><th>Type</th><th>Host / name</th><th>Value</th><th>Why</th></tr></thead>
              <tbody>
                {status.dnsRecords.map((r: any) => (
                  <tr key={r.type}><td><b>{r.type}</b></td><td><CopyField value={r.host} /></td><td><CopyField value={r.value} /></td><td>{r.purpose}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          {canManage && <button className="outline-button" type="button" disabled={busy} onClick={() => void verify()}><CheckCircle2 size={14} /> {busy ? 'Checking…' : 'Verify DNS'}</button>}
          {message && <p className="feature-hint" role="status">{message}</p>}
        </>
      )}
    </section>
  )
}

// ─── Financial statements and scheduled delivery ──────────────────────

function Statement({ title, rows, total }: { title: string; rows: [string, number][]; total: [string, number] }) {
  return (
    <div className="statement">
      <h3>{title}</h3>
      {rows.map(([name, value]) => <div className="statement-row" key={name}><span>{name}</span><span>{naira(value)}</span></div>)}
      <div className="statement-row total"><span>{total[0]}</span><span>{naira(total[1])}</span></div>
    </div>
  )
}

export function FinancialStatementsPanel({ canView }: { canView: boolean }) {
  const today = new Date().toISOString().slice(0, 10)
  const monthStart = today.slice(0, 8) + '01'
  const [from, setFrom] = useState(monthStart)
  const [to, setTo] = useState(today)
  const [sheet, setSheet] = useState<any>(null)
  const [flow, setFlow] = useState<any>(null)
  const [schedules, setSchedules] = useState<any[]>([])
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!canView) return
    setLoading(true)
    try {
      const [bs, cf, sc] = await Promise.all([
        reportsService.balanceSheet({ to }),
        reportsService.cashFlow({ from, to }),
        reportsService.schedules().catch(() => []),
      ])
      setSheet(bs)
      setFlow(cf)
      setSchedules(Array.isArray(sc) ? sc : [])
    } catch (error) {
      handleError(error, 'Could not load statements')
    } finally {
      setLoading(false)
    }
  }, [canView, from, to])

  useEffect(() => { void load() }, [load])

  async function sendNow(schedule: any) {
    setSending(schedule.id)
    try {
      const res = await reportsService.sendScheduleNow(schedule.id)
      if (res?.data?.deliveryStatus === 'failed') handleError(new Error(res?.message), res?.message)
      else handleSuccess(res?.message || 'Report sent')
      await load()
    } catch (error) {
      handleError(error, 'Could not send the report')
    } finally {
      setSending(null)
    }
  }

  if (!canView) return null
  return (
    <section className="panel section-panel feature-panel">
      <div className="feature-panel-head">
        <div><h2>Financial statements</h2><p>Balance sheet as of the end date and cash flow for the period, built from your sales, expenses, stock, customers, suppliers and wallet.</p></div>
        <div className="statement-range">
          <label>From <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
          <label>To <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
        </div>
      </div>
      <div className={`statements ${loading ? 'is-loading' : ''}`}>
        {sheet && (
          <div className="statement-card">
            <Statement title="Assets" rows={[['Cash and bank', sheet.cashAndBank], ['Inventory at cost', sheet.inventoryAtCost], ['Customer receivables', sheet.customerReceivables], ['Kontorol wallet', sheet.kontorolWallet]]} total={['Total assets', sheet.totalAssets]} />
            <Statement title="Liabilities" rows={[['Supplier payables', sheet.supplierPayables], ['Tax collected', sheet.taxCollected]]} total={['Total liabilities', sheet.totalLiabilities]} />
            <div className="statement-row grand"><span>Owner&apos;s equity</span><span>{naira(sheet.equity)}</span></div>
          </div>
        )}
        {flow && (
          <div className="statement-card">
            <Statement title="Cash in" rows={[['Sales receipts', flow.salesReceipts], ['Customer credit payments', flow.customerCreditPayments], ['Other income', flow.otherIncome], ['Wallet payouts received', flow.walletPayoutsReceived]]} total={['Total in', flow.totalInflows]} />
            <Statement title="Cash out" rows={[['Expenses', flow.expenses], ['Supplier payments', flow.supplierPayments], ['Customer refunds', flow.customerRefunds]]} total={['Total out', flow.totalOutflows]} />
            <div className={`statement-row grand ${flow.netCashFlow < 0 ? 'negative' : ''}`}><span>Net cash flow</span><span>{naira(flow.netCashFlow)}</span></div>
          </div>
        )}
      </div>
      {schedules.length > 0 && (
        <>
          <h3 className="feature-subhead">Scheduled email reports</h3>
          <div className="table-wrap">
            <table className="admin-table">
              <thead><tr><th>Report</th><th>Sends</th><th>To</th><th>Last delivery</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                {schedules.map((s) => (
                  <tr key={s.id}>
                    <td><b>{s.name}</b><small>{label(String(s.reportType || '').replace(/-/g, ' '))}</small></td>
                    <td>{s.recurrence} at {s.localTime}</td>
                    <td>{(s.recipients || []).join(', ')}</td>
                    <td><span className={`status-pill ${s.deliveryStatus === 'delivered' ? 'green' : s.deliveryStatus === 'failed' ? 'red' : 'amber'}`}>{s.deliveryStatus}</span><small>{s.lastDeliveryAt ? new Date(s.lastDeliveryAt).toLocaleString() : 'Not sent yet'}</small></td>
                    <td className="admin-actions"><button className="outline-button" type="button" disabled={sending === s.id} onClick={() => void sendNow(s)}><Send size={13} /> {sending === s.id ? 'Sending…' : 'Send now'}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}
