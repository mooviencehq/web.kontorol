'use client'

import { useEffect, useMemo, useState } from 'react'
import { Search, ShieldCheck, ShieldX, Trash2, UserRound } from 'lucide-react'
import { shopperService, type TenantShopperAccount } from '@/services/shopper.service'

type Account = TenantShopperAccount

export function StorefrontAccountsView({ tenantSlug, tenantName }: { tenantSlug: string; tenantName: string }) {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'all' | 'active' | 'blocked'>('all')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const list = await shopperService.tenantAccounts({ search: query, status })
      setAccounts(list)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load shopper accounts')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [query, status])

  const totals = useMemo(() => ({
    accounts: accounts.length,
    active: accounts.filter((account) => account.status === 'active').length,
    blocked: accounts.filter((account) => account.status === 'blocked').length,
    orders: accounts.reduce((sum, account) => sum + (account.orderCount || 0), 0),
    spent: accounts.reduce((sum, account) => sum + (account.spent || 0), 0),
  }), [accounts])

  async function setAccountStatus(id: string, next: 'active' | 'blocked') {
    setBusyId(id)
    try {
      const updated = await shopperService.setAccountStatus(id, next)
      setAccounts((current) => current.map((account) =>
        account.id === id ? { ...account, ...updated } : account))
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Could not update this account')
    } finally {
      setBusyId(null)
    }
  }

  async function removeAccount(id: string) {
    setBusyId(id)
    try {
      await shopperService.removeAccount(id)
      setAccounts((current) => current.filter((account) => account.id !== id))
      setConfirmDelete(null)
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Could not delete this account')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="dashboard-shell customer-shell">
      <div className="dash-header">
        <div>
          <h1>Storefront accounts</h1>
          <p>Shoppers who created an account on {tenantName}.</p>
        </div>
      </div>

      <div className="dash-kpi-grid">
        <div className="kpi-card"><div><small>Accounts</small><strong>{totals.accounts}</strong></div><UserRound size={16} /></div>
        <div className="kpi-card"><div><small>Active</small><strong>{totals.active}</strong></div><ShieldCheck size={16} /></div>
        <div className="kpi-card"><div><small>Blocked</small><strong>{totals.blocked}</strong></div><ShieldX size={16} /></div>
        <div className="kpi-card"><div><small>Orders placed</small><strong>{totals.orders}</strong></div><UserRound size={16} /></div>
        <div className="kpi-card"><div><small>Spent</small><strong>{totals.spent.toLocaleString('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 })}</strong></div><UserRound size={16} /></div>
      </div>

      <div className="panel ca-panel">
        <div className="panel-heading">
          <div><h2>Shopper accounts</h2><p>Accounts are stored in the API and shared across devices.</p></div>
          <div className="ca-account-toolbar">
            <label className="ca-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, email or phone" /></label>
            <select className="ca-select" value={status} onChange={(event) => setStatus(event.target.value as any)}>
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="blocked">Blocked</option>
            </select>
          </div>
        </div>

        {error && <p className="empty-state">{error}</p>}
        {loading && <p className="empty-state">Loading shopper accounts…</p>}
        {!loading && accounts.length === 0 && <p className="empty-state">No shopper accounts yet.</p>}

        {!loading && accounts.length > 0 && (
          <div className="table-scroll">
            <table className="orders-table">
              <thead>
                <tr>
                  <th>Shopper</th><th>Status</th><th>Orders</th><th>Spent</th><th>Joined</th><th>Last order</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {accounts.map((account) => (
                  <tr key={account.id}>
                    <td>
                      <b>{account.name}</b>
                      <small>{account.email}{account.phone ? ` · ${account.phone}` : ''}</small>
                    </td>
                    <td>
                      <span className={`ca-status-pill is-${account.status}`}>{account.status}</span>
                    </td>
                    <td>{account.orderCount || 0}</td>
                    <td>{Number(account.spent || 0).toLocaleString('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 })}</td>
                    <td>{new Date(account.createdAt).toLocaleDateString()}</td>
                    <td>{account.lastOrderAt ? new Date(account.lastOrderAt).toLocaleDateString() : '—'}</td>
                    <td className="ca-actions">
                      {account.status === 'active' ? (
                        <button type="button" className="ca-icon-button" onClick={() => setAccountStatus(account.id, 'blocked')} disabled={busyId === account.id}>
                          <ShieldX size={15} /> Block
                        </button>
                      ) : (
                        <button type="button" className="ca-icon-button" onClick={() => setAccountStatus(account.id, 'active')} disabled={busyId === account.id}>
                          <ShieldCheck size={15} /> Unblock
                        </button>
                      )}
                      {confirmDelete === account.id ? (
                        <>
                          <button type="button" className="ca-icon-button danger" onClick={() => removeAccount(account.id)} disabled={busyId === account.id}><Trash2 size={15} /> Confirm</button>
                          <button type="button" className="outline-button" onClick={() => setConfirmDelete(null)}>Cancel</button>
                        </>
                      ) : (
                        <button type="button" className="ca-icon-button danger" onClick={() => setConfirmDelete(account.id)} disabled={busyId === account.id}><Trash2 size={15} /> Delete</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
