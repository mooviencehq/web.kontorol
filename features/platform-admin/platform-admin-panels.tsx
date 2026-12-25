'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Ban, Banknote, Check, CheckCircle2, Eye, EyeOff, Pencil, RefreshCw, Save, Search, Trash2, X } from 'lucide-react'
import { ActionSheet, ConfirmDialog, DetailsDialog, RowActionsButton, type ConfirmSpec, type DetailItem } from '@/components/ui/app-dialog'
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
  const [viewing, setViewing] = useState<any | null>(null)
  const [acting, setActing] = useState<any | null>(null)
  const [editing, setEditing] = useState<any | null>(null)
  const [editForm, setEditForm] = useState<Record<string, string>>({})
  const [savingEdit, setSavingEdit] = useState(false)
  const [confirm, setConfirm] = useState<ConfirmSpec | null>(null)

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

  const isSuspended = (row: any) => row.active === false || String(row.status).toLowerCase() === 'suspended'

  function toggle(row: any) {
    setViewing(null)
    if (isSuspended(row)) {
      setConfirm({
        icon: CheckCircle2, title: `Reactivate ${row.name}?`, text: 'Their team will be able to sign in and trade again.', confirmLabel: 'Reactivate',
        run: async () => { await platformAdminService.activateTenant(row.id); handleSuccess(`${row.name} reactivated`); await load() },
      })
    } else {
      setConfirm({
        icon: Ban, tone: 'danger', title: `Suspend ${row.name}?`, text: 'Everyone on their team is signed out immediately and cannot sign back in until you reactivate the business.', confirmLabel: 'Suspend business',
        input: { label: 'Reason', placeholder: 'e.g. Non-payment', required: true, initial: 'Non-payment' },
        run: async (reason) => { await platformAdminService.suspendTenant(row.id, reason); handleSuccess(`${row.name} suspended`); await load() },
      })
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
              const suspended = isSuspended(row)
              return (
                <tr key={row.id}>
                  <td><b>{row.name}</b><small>{row.slug} · {row.email || 'no email'}</small></td>
                  <td>{row.plan}{row.trial ? <small>Trial until {row.trialEndsAt ? new Date(row.trialEndsAt).toLocaleDateString() : '—'}</small> : null}</td>
                  <td><span className={`status-pill ${suspended ? 'red' : row.trial ? 'amber' : 'green'}`}>{suspended ? 'Suspended' : row.status || 'Active'}</span></td>
                  <td>{naira(row.balance)}{Number(row.clearingBalance) ? <small>{naira(row.clearingBalance)} clearing</small> : null}</td>
                  <td>{row.createdAt ? new Date(row.createdAt).toLocaleDateString() : '—'}</td>
                  <td className="admin-actions">
                    <RowActionsButton label={row.name} onClick={() => setActing(row)} />
                  </td>
                </tr>
              )
            }) : <tr><td colSpan={6} className="admin-empty">No businesses match.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} total={total} limit={20} onPage={setPage} />
      {viewing && (
        <DetailsDialog
          title={viewing.name}
          subtitle={`${viewing.slug}.kontorol.com`}
          onClose={() => setViewing(null)}
          items={[
            ['Owner email', viewing.email],
            ['Phone', viewing.phone],
            ['Plan', viewing.plan],
            ['Status', <span key="s" className={`status-pill ${isSuspended(viewing) ? 'red' : viewing.trial ? 'amber' : 'green'}`}>{isSuspended(viewing) ? 'Suspended' : viewing.status || 'Active'}</span>],
            ['Trial ends', viewing.trialEndsAt ? new Date(viewing.trialEndsAt).toLocaleDateString() : null],
            ['Available balance', naira(viewing.balance)],
            ['Clearing balance', naira(viewing.clearingBalance)],
            ['Outlets', viewing.branchCount ?? viewing.branches?.length],
            ['Team members', viewing.userCount ?? viewing.users?.length],
            ['Suspension reason', viewing.suspensionReason || viewing.suspendedReason],
            ['Created', when(viewing.createdAt)],
            ['Business ID', <code key="id" className="admin-code">{viewing.id}</code>],
          ]}
          footer={isSuspended(viewing)
            ? <button className="outline-button" type="button" onClick={() => toggle(viewing)}><CheckCircle2 size={14} /> Reactivate</button>
            : <button className="outline-button danger" type="button" onClick={() => toggle(viewing)}><Ban size={14} /> Suspend</button>}
        />
      )}
      {editing && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setEditing(null) }}>
          <section className="action-dialog" role="dialog" aria-modal="true" aria-label={`Edit ${editing.name}`}>
            <button className="dialog-close" type="button" aria-label="Close" onClick={() => setEditing(null)}><X size={18} /></button>
            <div className="dialog-icon"><Pencil size={19} /></div>
            <h2>Edit business</h2>
            <p>Update the business details below.</p>
            <form className="dialog-form" onSubmit={async (e) => {
              e.preventDefault()
              setSavingEdit(true)
              try {
                await platformAdminService.updateTenant(editing.id, editForm)
                handleSuccess(`${editForm.name || editing.name} updated`)
                setEditing(null)
                await load()
              } catch (error) { handleError(error, 'Could not update business') }
              finally { setSavingEdit(false) }
            }}>
              <label className="admin-dialog-field"><span>Business name</span><input value={editForm.name || ''} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} /></label>
              <label className="admin-dialog-field"><span>Slug</span><input value={editForm.slug || ''} onChange={(e) => setEditForm({ ...editForm, slug: e.target.value })} /></label>
              <label className="admin-dialog-field"><span>Owner email</span><input type="email" value={editForm.email || ''} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} /></label>
              <label className="admin-dialog-field"><span>Phone</span><input value={editForm.phone || ''} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} /></label>
              <label className="admin-dialog-field"><span>Plan</span>
                <select value={editForm.plan || 'Starter'} onChange={(e) => setEditForm({ ...editForm, plan: e.target.value })}>
                  {['Starter', 'Essentials', 'Growth', 'Enterprise'].map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </label>
              <label className="admin-dialog-field"><span>Status</span>
                <select value={editForm.status || 'Active'} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                  {['Active', 'Trial', 'Suspended', 'Pending verification'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </label>
              <div className="dialog-actions">
                <button className="outline-button" type="button" onClick={() => setEditing(null)}>Cancel</button>
                <button className="primary-button" type="submit" disabled={savingEdit}>{savingEdit ? 'Saving…' : 'Save changes'}</button>
              </div>
            </form>
          </section>
        </div>
      )}
      {acting && (
        <ActionSheet
          title={acting.name}
          subtitle={`${acting.slug} · ${acting.plan || 'No plan'}`}
          onClose={() => setActing(null)}
          actions={[
            { label: 'View details', description: 'Owner, plan, wallet and outlets', icon: Eye, onSelect: () => setViewing(acting) },
            { label: 'Edit business', description: 'Update name, plan, status and contact details', icon: Pencil, onSelect: () => { setEditing(acting); setEditForm({ name: acting.name || '', slug: acting.slug || '', email: acting.email || '', phone: acting.phone || '', plan: acting.plan || 'Starter', status: acting.status || 'Active' }); setActing(null) } },
            isSuspended(acting)
              ? { label: 'Reactivate business', description: 'Let the team sign in again', icon: CheckCircle2, onSelect: () => toggle(acting) }
              : { label: 'Suspend business', description: 'Sign the team out and block access', icon: Ban, tone: 'danger', onSelect: () => toggle(acting) },
            { label: 'Delete business', description: 'Permanently remove this business', icon: Trash2, tone: 'danger', onSelect: () => setConfirm({ icon: Trash2, tone: 'danger', title: `Delete ${acting.name}?`, text: 'This permanently removes the business and all of its data. This cannot be undone.', confirmLabel: 'Delete business', run: async () => { await platformAdminService.deleteTenant(acting.id); handleSuccess(`${acting.name} deleted`); await load() } }) },
          ]}
        />
      )}
      {confirm && <ConfirmDialog spec={confirm} onClose={() => setConfirm(null)} />}
    </section>
  )
}

// ─── Payouts ──────────────────────────────────────────────────────────

export function WithdrawalsPanel() {
  const [rows, setRows] = useState<any[]>([])
  const [status, setStatus] = useState('pending')
  const [loading, setLoading] = useState(true)
  const [viewing, setViewing] = useState<any | null>(null)
  const [acting, setActing] = useState<any | null>(null)
  const [confirm, setConfirm] = useState<ConfirmSpec | null>(null)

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

  function move(row: any, next: 'approved' | 'paid' | 'rejected') {
    setViewing(null)
    const amount = naira(row.amount)
    const update = async (body: { status: string; payoutReference?: string; note?: string }) => {
      await platformAdminService.processWithdrawal(row.id, body as any)
      handleSuccess(`Withdrawal ${next}`)
      await load()
    }
    if (next === 'approved') {
      setConfirm({ icon: Check, title: `Approve ${amount}?`, text: `Approve the withdrawal for ${row.businessName || 'this business'}. You will still need to send the bank transfer and mark it paid.`, confirmLabel: 'Approve', run: () => update({ status: 'approved' }) })
    } else if (next === 'paid') {
      setConfirm({ icon: Banknote, title: `Mark ${amount} as paid`, text: `Record the bank transfer to ${row.accountName} (${row.bankName} · ${row.accountNumber}).`, confirmLabel: 'Mark paid', input: { label: 'Transfer reference', placeholder: 'Bank or provider reference', required: true }, run: (ref) => update({ status: 'paid', payoutReference: ref }) })
    } else {
      setConfirm({ icon: X, tone: 'danger', title: `Reject ${amount}?`, text: 'The amount goes back to the business wallet. The reason is shown to the business.', confirmLabel: 'Reject withdrawal', input: { label: 'Reason', placeholder: 'e.g. Account name does not match', required: true }, run: (note) => update({ status: 'rejected', note }) })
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
                  <RowActionsButton label={`${row.businessName || 'withdrawal'} ${naira(row.amount)}`} onClick={() => setActing(row)} />
                </td>
              </tr>
            )) : <tr><td colSpan={6} className="admin-empty">Nothing here.</td></tr>}
          </tbody>
        </table>
      </div>
      {viewing && (
        <DetailsDialog
          title={`Withdrawal ${naira(viewing.amount)}`}
          subtitle={viewing.businessName}
          onClose={() => setViewing(null)}
          items={[
            ['Business', viewing.businessName],
            ['Status', viewing.status],
            ['Amount', naira(viewing.amount)],
            ['Fee', viewing.fee !== undefined ? naira(viewing.fee) : null],
            ['Account name', viewing.accountName],
            ['Bank', viewing.bankName],
            ['Account number', viewing.accountNumber],
            ['Transfer reference', viewing.payoutReference],
            ['Note', viewing.note],
            ['Requested', when(viewing.createdAt)],
            ['Processed', when(viewing.processedAt || viewing.updatedAt)],
          ]}
          footer={<>
            {viewing.status === 'pending' && <button className="outline-button" type="button" onClick={() => move(viewing, 'approved')}><Check size={14} /> Approve</button>}
            {(viewing.status === 'approved' || viewing.status === 'processing') && <button className="outline-button" type="button" onClick={() => move(viewing, 'paid')}><Banknote size={14} /> Mark paid</button>}
            {['pending', 'approved', 'processing'].includes(viewing.status) && <button className="outline-button danger" type="button" onClick={() => move(viewing, 'rejected')}><X size={14} /> Reject</button>}
          </>}
        />
      )}
      {acting && (
        <ActionSheet
          title={`Withdrawal ${naira(acting.amount)}`}
          subtitle={`${acting.businessName || '—'} · ${acting.status}`}
          onClose={() => setActing(null)}
          actions={[
            { label: 'View details', description: 'Bank account, reference and history', icon: Eye, onSelect: () => setViewing(acting) },
            ...(acting.status === 'pending' ? [{ label: 'Approve', description: 'Accept the request before paying it out', icon: Check, onSelect: () => move(acting, 'approved') }] : []),
            ...((acting.status === 'approved' || acting.status === 'processing') ? [{ label: 'Mark as paid', description: 'Record the bank transfer reference', icon: Banknote, onSelect: () => move(acting, 'paid') }] : []),
            ...(['pending', 'approved', 'processing'].includes(acting.status) ? [{ label: 'Reject', description: 'Return the amount to the business wallet', icon: X, tone: 'danger' as const, onSelect: () => move(acting, 'rejected') }] : []),
          ]}
        />
      )}
      {confirm && <ConfirmDialog spec={confirm} onClose={() => setConfirm(null)} />}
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
  ai: 'AI assistant',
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
  const [viewing, setViewing] = useState<any | null>(null)
  const [acting, setActing] = useState<any | null>(null)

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
          <thead><tr><th>When</th><th>Who</th><th>Business</th><th>Action</th><th>Result</th><th aria-label="Actions" /></tr></thead>
          <tbody>
            {loading && !rows.length ? <TableRowsSkeleton columns={6} rows={8} /> : rows.length ? rows.map((row) => (
              <tr key={row.id}>
                <td>{when(row.createdAt)}<small>{row.ipAddress || ''}</small></td>
                <td>{row.userName || '—'}<small>{row.userEmail || ''}</small></td>
                <td>{row.businessName || 'Platform'}</td>
                <td><code className="admin-code">{row.action}</code><small>{row.description}</small></td>
                <td><span className={`status-pill ${row.success ? 'green' : 'red'}`}>{row.success ? 'OK' : 'Failed'}</span></td>
                <td className="admin-actions"><RowActionsButton label={row.action} onClick={() => setActing(row)} /></td>
              </tr>
            )) : <tr><td colSpan={6} className="admin-empty">No activity recorded yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} total={total} limit={25} onPage={setPage} />
      {acting && (
        <ActionSheet
          title={acting.action}
          subtitle={`${acting.userEmail || 'System'} · ${when(acting.createdAt)}`}
          onClose={() => setActing(null)}
          actions={[{ label: 'View details', description: 'Who, where, entity and changes', icon: Eye, onSelect: () => setViewing(acting) }]}
        />
      )}
      {viewing && (
        <DetailsDialog
          title={viewing.action}
          subtitle={viewing.description}
          onClose={() => setViewing(null)}
          items={[
            ['When', when(viewing.createdAt)],
            ['Result', <span key="r" className={`status-pill ${viewing.success ? 'green' : 'red'}`}>{viewing.success ? 'OK' : 'Failed'}</span>],
            ['User', viewing.userName],
            ['Email', viewing.userEmail],
            ['Business', viewing.businessName || 'Platform'],
            ['IP address', viewing.ipAddress],
            ['Entity', [viewing.entityType, viewing.entityId].filter(Boolean).join(' · ')],
            ['Error', viewing.errorMessage],
            ['User agent', viewing.userAgent],
            ...(viewing.metadata || viewing.changes ? [['Details', <pre key="m" className="admin-json">{JSON.stringify(viewing.changes || viewing.metadata, null, 2)}</pre>] as DetailItem] : []),
          ]}
        />
      )}
    </section>
  )
}
