'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Ban, CheckCircle2, Eye, EyeOff, RefreshCw, Save, Search } from 'lucide-react'
import { platformAdminService } from '@/services/platform-admin.service'
import { handleError, handleSuccess } from '@/lib/error-handler'
import { TableRowsSkeleton } from '@/features/business-dashboard/components/dashboard-skeleton'

const naira = (value: unknown) => `₦${Number(value || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`
const when = (value?: string) => (value ? new Date(value).toLocaleString() : '—')

function Heading({ eyebrow, title, text, children }: { eyebrow: string; title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="dash-page-heading admin-panel-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{text}</p>
      </div>
      {children}
    </div>
  )
}

function Pager({ page, total, limit, onPage }: { page: number; total: number; limit: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit))
  if (pages <= 1) return null
  return (
    <div className="admin-pager">
      <button className="outline-button" type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="outline-button" type="button" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </div>
  )
}

// ─── Business directory ───────────────────────────────────────────────

export function TenantDirectoryPanel() {
  const [rows, setRows] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await platformAdminService.tenants({ page, limit: 20, search: search || undefined, status: status || undefined })
      setRows(data?.items || [])
      setTotal(Number(data?.total || 0))
    } catch (error) {
      handleError(error, 'Could not load businesses')
    } finally {
      setLoading(false)
    }
  }, [page, search, status])

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), search ? 300 : 0)
    return () => window.clearTimeout(timer)
  }, [load, search])

  async function toggle(row: any) {
    const suspended = row.active === false || String(row.status).toLowerCase() === 'suspended'
    const reason = suspended ? null : window.prompt(`Suspend ${row.name}? Their team will be signed out. Reason:`, 'Non-payment')
    if (!suspended && reason === null) return
    setBusyId(row.id)
    try {
      if (suspended) await platformAdminService.activateTenant(row.id)
      else await platformAdminService.suspendTenant(row.id, reason || undefined)
      handleSuccess(suspended ? `${row.name} reactivated` : `${row.name} suspended`)
      await load()
    } catch (error) {
      handleError(error, 'Could not update the business')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="panel section-panel admin-panel">
      <Heading eyebrow="PLATFORM OPERATIONS" title="Business directory" text="Every business on Kontorol, its plan and status. Suspending signs its team out immediately." />
      <div className="admin-toolbar">
        <label className="table-search"><Search size={15} /><input value={search} placeholder="Search name, slug or email" onChange={(e) => { setPage(1); setSearch(e.target.value) }} /></label>
        <select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value) }} aria-label="Filter by status">
          <option value="">All statuses</option>
          <option value="Active">Active</option>
          <option value="Trial">Trial</option>
          <option value="Suspended">Suspended</option>
        </select>
      </div>
      <div className="table-wrap">
        <table className="data-table admin-table">
          <thead><tr><th>Business</th><th>Plan</th><th>Status</th><th>Wallet</th><th>Created</th><th aria-label="Actions" /></tr></thead>
          <tbody>
            {loading && !rows.length ? <TableRowsSkeleton columns={6} rows={6} /> : rows.length ? rows.map((row) => {
              const suspended = row.active === false || String(row.status).toLowerCase() === 'suspended'
              return (
                <tr key={row.id}>
                  <td><b>{row.name}</b><small>{row.slug} · {row.email || 'no email'}</small></td>
                  <td>{row.plan}{row.trial ? <small>Trial until {row.trialEndsAt ? new Date(row.trialEndsAt).toLocaleDateString() : '—'}</small> : null}</td>
                  <td><span className={`status-pill ${suspended ? 'red' : row.trial ? 'amber' : 'green'}`}>{suspended ? 'Suspended' : row.status || 'Active'}</span></td>
                  <td>{naira(row.balance)}{Number(row.clearingBalance) ? <small>{naira(row.clearingBalance)} clearing</small> : null}</td>
                  <td>{row.createdAt ? new Date(row.createdAt).toLocaleDateString() : '—'}</td>
                  <td className="admin-actions">
                    <button className={suspended ? 'outline-button' : 'outline-button danger'} type="button" disabled={busyId === row.id} onClick={() => void toggle(row)}>
                      {suspended ? <><CheckCircle2 size={14} /> Reactivate</> : <><Ban size={14} /> Suspend</>}
                    </button>
                  </td>
                </tr>
              )
            }) : <tr><td colSpan={6} className="admin-empty">No businesses match.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} total={total} limit={20} onPage={setPage} />
    </section>
  )
}

// ─── Payouts ──────────────────────────────────────────────────────────

export function WithdrawalsPanel() {
  const [rows, setRows] = useState<any[]>([])
  const [status, setStatus] = useState('pending')
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await platformAdminService.withdrawals({ status: status || undefined, limit: 50 })
      setRows(data?.items || [])
    } catch (error) {
      handleError(error, 'Could not load withdrawals')
    } finally {
      setLoading(false)
    }
  }, [status])

  useEffect(() => { void load() }, [load])

  async function move(row: any, next: 'approved' | 'processing' | 'paid' | 'rejected') {
    let payoutReference: string | undefined
    let note: string | undefined
    if (next === 'paid') {
      const ref = window.prompt(`Bank transfer reference for ${naira(row.amount)} to ${row.accountName}:`)
      if (!ref) return
      payoutReference = ref
    }
    if (next === 'rejected') {
      const reason = window.prompt('Reason for rejecting (shown to the business):')
      if (reason === null) return
      note = reason
    }
    setBusyId(row.id)
    try {
      await platformAdminService.processWithdrawal(row.id, { status: next, payoutReference, note })
      handleSuccess(`Withdrawal ${next}`)
      await load()
    } catch (error) {
      handleError(error, 'Could not update the withdrawal')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <section className="panel section-panel admin-panel">
      <Heading eyebrow="FINANCE" title="Payouts" text="Withdrawal requests from business wallets. Approve, pay out by bank transfer, then record the transfer reference." />
      <div className="admin-tabs" role="tablist">
        {['pending', 'approved', 'processing', 'paid', 'rejected', ''].map((value) => (
          <button key={value || 'all'} type="button" role="tab" aria-selected={status === value} className={status === value ? 'active' : ''} onClick={() => setStatus(value)}>
            {value ? value[0].toUpperCase() + value.slice(1) : 'All'}
          </button>
        ))}
      </div>
      <div className="table-wrap">
        <table className="data-table admin-table">
          <thead><tr><th>Business</th><th>Amount</th><th>Bank account</th><th>Requested</th><th>Status</th><th aria-label="Actions" /></tr></thead>
          <tbody>
            {loading && !rows.length ? <TableRowsSkeleton columns={6} rows={4} /> : rows.length ? rows.map((row) => (
              <tr key={row.id}>
                <td><b>{row.businessName || '—'}</b><small>{row.businessSlug}</small></td>
                <td><b>{naira(row.amount)}</b></td>
                <td>{row.accountName}<small>{row.bankName} · {row.accountNumber}</small></td>
                <td>{when(row.createdAt)}{row.note ? <small>{row.note}</small> : null}</td>
                <td><span className={`status-pill ${row.status === 'paid' ? 'green' : row.status === 'rejected' || row.status === 'cancelled' ? 'red' : row.status === 'pending' ? 'amber' : 'blue'}`}>{row.status}</span>{row.payoutReference ? <small>Ref {row.payoutReference}</small> : null}</td>
                <td className="admin-actions">
                  {row.status === 'pending' && <button className="outline-button" type="button" disabled={busyId === row.id} onClick={() => void move(row, 'approved')}>Approve</button>}
                  {(row.status === 'approved' || row.status === 'processing') && <button className="primary-button" type="button" disabled={busyId === row.id} onClick={() => void move(row, 'paid')}>Mark paid</button>}
                  {['pending', 'approved', 'processing'].includes(row.status) && <button className="outline-button danger" type="button" disabled={busyId === row.id} onClick={() => void move(row, 'rejected')}>Reject</button>}
                </td>
              </tr>
            )) : <tr><td colSpan={6} className="admin-empty">Nothing here.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  )
}

// ─── Global settings ──────────────────────────────────────────────────

const CATEGORY_LABELS: Record<string, string> = {
  general: 'General',
  billing: 'Billing',
  wallet: 'Wallet and fees',
  payments: 'Payment providers',
  email: 'Email',
  marketplace: 'Marketplaces',
  storefront: 'Storefront domains',
}

export function PlatformSettingsPanel() {
  const [settings, setSettings] = useState<any[]>([])
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [reveal, setReveal] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await platformAdminService.settings()
      setSettings(data || [])
      setDraft({})
    } catch (error) {
      handleError(error, 'Could not load platform settings')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  const grouped = useMemo(() => {
    const groups: Record<string, any[]> = {}
    for (const item of settings) (groups[item.category] ||= []).push(item)
    return groups
  }, [settings])

  async function save() {
    if (!Object.keys(draft).length) return
    setSaving(true)
    try {
      const data = await platformAdminService.updateSettings(draft)
      setSettings(data || [])
      setDraft({})
      handleSuccess('Settings saved')
    } catch (error) {
      handleError(error, 'Could not save settings')
    } finally {
      setSaving(false)
    }
  }

  const dirty = Object.keys(draft).length

  return (
    <section className="panel section-panel admin-panel">
      <Heading eyebrow="CONFIGURATION" title="Global settings" text="Platform-wide values. Secrets are stored encrypted and only the last 4 characters are shown.">
        <button className="primary-button" type="button" disabled={!dirty || saving} onClick={() => void save()}>
          <Save size={15} /> {saving ? 'Saving…' : dirty ? `Save ${dirty} change${dirty > 1 ? 's' : ''}` : 'Saved'}
        </button>
      </Heading>
      {loading ? <p role="status" className="admin-empty">Loading settings…</p> : Object.entries(grouped).map(([category, items]) => (
        <fieldset className="admin-settings-group" key={category}>
          <legend>{CATEGORY_LABELS[category] || category}</legend>
          {items.map((item) => {
            const value = draft[item.key] ?? (item.secret ? '' : item.value ?? '')
            return (
              <label key={item.key} className="admin-setting">
                <span>
                  <b>{item.key.replace(/_/g, ' ').toLowerCase().replace(/^./, (c: string) => c.toUpperCase())}</b>
                  <small>{item.description}{item.source ? ` · from ${item.source}` : ''}</small>
                </span>
                <span className="admin-setting-input">
                  <input
                    type={item.secret && !reveal[item.key] ? 'password' : 'text'}
                    value={value}
                    placeholder={item.secret ? (item.value ? `Set (${item.value}). Type to replace` : 'Not set') : ''}
                    onChange={(e) => setDraft({ ...draft, [item.key]: e.target.value })}
                    autoComplete="off"
                  />
                  {item.secret && (
                    <button type="button" className="icon-button" aria-label={reveal[item.key] ? 'Hide' : 'Show'} onClick={() => setReveal({ ...reveal, [item.key]: !reveal[item.key] })}>
                      {reveal[item.key] ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  )}
                </span>
              </label>
            )
          })}
        </fieldset>
      ))}
    </section>
  )
}

// ─── Audit ────────────────────────────────────────────────────────────

export function AuditLogPanel() {
  const [rows, setRows] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await platformAdminService.auditLogs({ page, limit: 25, search: search || undefined })
      setRows(data?.items || [])
      setTotal(Number(data?.total || 0))
    } catch (error) {
      handleError(error, 'Could not load the audit log')
    } finally {
      setLoading(false)
    }
  }, [page, search])

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), search ? 300 : 0)
    return () => window.clearTimeout(timer)
  }, [load, search])

  return (
    <section className="panel section-panel admin-panel">
      <Heading eyebrow="SECURITY" title="Activity & audit" text="Every change made by a signed-in user across all businesses: who, what, when and from where.">
        <button className="outline-button" type="button" onClick={() => void load()}><RefreshCw size={14} /> Refresh</button>
      </Heading>
      <div className="admin-toolbar">
        <label className="table-search"><Search size={15} /><input value={search} placeholder="Search action, description or email" onChange={(e) => { setPage(1); setSearch(e.target.value) }} /></label>
      </div>
      <div className="table-wrap">
        <table className="data-table admin-table">
          <thead><tr><th>When</th><th>Who</th><th>Business</th><th>Action</th><th>Result</th></tr></thead>
          <tbody>
            {loading && !rows.length ? <TableRowsSkeleton columns={5} rows={8} /> : rows.length ? rows.map((row) => (
              <tr key={row.id}>
                <td>{when(row.createdAt)}<small>{row.ipAddress || ''}</small></td>
                <td>{row.userName || '—'}<small>{row.userEmail || ''}</small></td>
                <td>{row.businessName || 'Platform'}</td>
                <td><code className="admin-code">{row.action}</code><small>{row.description}</small></td>
                <td><span className={`status-pill ${row.success ? 'green' : 'red'}`}>{row.success ? 'OK' : 'Failed'}</span></td>
              </tr>
            )) : <tr><td colSpan={5} className="admin-empty">No activity recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} total={total} limit={25} onPage={setPage} />
    </section>
  )
}
