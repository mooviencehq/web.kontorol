'use client'
import { useConfirm } from '@/components/ui/app-dialog'

import { useCallback, useEffect, useState } from 'react'
import { ArrowDownToLine, Clock3, Landmark, Wallet, X } from 'lucide-react'
import financeService from '@/services/finance.service'
import { handleError, handleSuccess } from '@/lib/error-handler'
import { Bone } from './dashboard-skeleton'

interface WalletEntry {
  id: string
  kind: string
  bucket: string
  amount: number | string
  availableAfter: number | string
  description?: string
  createdAt: string
}

interface Withdrawal {
  id: string
  amount: number | string
  bankName: string
  accountName: string
  accountNumber: string
  status: 'pending' | 'approved' | 'processing' | 'paid' | 'rejected' | 'cancelled'
  note?: string
  payoutReference?: string
  createdAt: string
}

interface WalletData {
  availableBalance: number
  clearingBalance: number
  pendingBalance: number
  currency: string
  totals: { grossSales: number; platformFees: number; paidOut: number }
  rules: { feePercent: number; clearanceDays: number; minWithdrawal: number }
  entries: WalletEntry[]
  withdrawals: Withdrawal[]
}

const naira = (value: number | string | undefined) =>
  `₦${Number(value || 0).toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const ENTRY_LABELS: Record<string, string> = {
  online_sale: 'Online sale',
  platform_fee: 'Platform fee',
  release: 'Cleared',
  sale_reversal: 'Refund / cancellation',
  withdrawal: 'Withdrawal requested',
  withdrawal_paid: 'Paid to bank',
  withdrawal_reversal: 'Withdrawal returned',
  adjustment: 'Adjustment',
}

const STATUS_TONE: Record<Withdrawal['status'], string> = {
  pending: 'amber',
  approved: 'blue',
  processing: 'blue',
  paid: 'green',
  rejected: 'red',
  cancelled: '',
}

/**
 * Business wallet: money collected for online-store orders, net of the
 * platform fee. Payments clear when the order is delivered (or after the
 * clearance period) and can then be withdrawn to a bank account.
 */
export default function WalletPanel({ canWithdraw }: { canWithdraw: boolean }) {
  const [confirmAction, confirmDialog] = useConfirm()
  const [wallet, setWallet] = useState<WalletData | null>(null)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ amount: '', bankName: '', accountName: '', accountNumber: '', note: '' })

  const load = useCallback(async () => {
    try {
      setWallet(await financeService.wallet())
    } catch (error) {
      handleError(error, 'Could not load your wallet')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void load() }, [load])

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    try {
      await financeService.requestWithdrawal({
        amount: Number(form.amount),
        bankName: form.bankName.trim(),
        accountName: form.accountName.trim(),
        accountNumber: form.accountNumber.trim(),
        note: form.note.trim() || undefined,
      })
      handleSuccess('Withdrawal requested. We will notify you when it is paid.')
      setShowForm(false)
      setForm({ amount: '', bankName: form.bankName, accountName: form.accountName, accountNumber: form.accountNumber, note: '' })
      await load()
    } catch (error) {
      handleError(error, 'Could not request the withdrawal')
    } finally {
      setBusy(false)
    }
  }

  async function cancel(id: string) {
    if (!(await confirmAction({ title: 'Cancel this withdrawal?', text: 'The amount goes back to your available balance.', confirmLabel: 'Cancel withdrawal', tone: 'danger' }))) return
    try {
      await financeService.cancelWithdrawal(id)
      handleSuccess('Withdrawal cancelled')
      await load()
    } catch (error) {
      handleError(error, 'Could not cancel the withdrawal')
    }
  }

  if (loading) {
    return (
      <section className="panel wallet-panel" aria-busy="true">
        <div className="wallet-balances">
          {[0, 1, 2].map((i) => (
            <article className="wallet-balance" key={i}><Bone width="45%" height={10} /><Bone width="60%" height={26} radius={8} /><Bone width="70%" height={9} /></article>
          ))}
        </div>
      </section>
    )
  }
  if (!wallet) return null

  const available = Number(wallet.availableBalance || 0)
  const amount = Number(form.amount || 0)
  const amountError = form.amount && (amount < wallet.rules.minWithdrawal
    ? `Minimum withdrawal is ${naira(wallet.rules.minWithdrawal)}`
    : amount > available ? 'More than your available balance' : '')

  return (
    <section className="panel wallet-panel" aria-label="Wallet">
      <div className="panel-heading wallet-heading">
        <div>
          <h2><Wallet size={16} /> Wallet</h2>
          <p>
            Online-store payments land here after a {wallet.rules.feePercent}% platform fee. They clear when the
            order is delivered, or after {wallet.rules.clearanceDays} day{wallet.rules.clearanceDays === 1 ? '' : 's'}.
          </p>
        </div>
        {canWithdraw && (
          <button
            className="primary-button"
            type="button"
            disabled={available < wallet.rules.minWithdrawal}
            title={available < wallet.rules.minWithdrawal ? `You need at least ${naira(wallet.rules.minWithdrawal)} available` : undefined}
            onClick={() => setShowForm((value) => !value)}
          >
            <ArrowDownToLine size={15} /> Withdraw
          </button>
        )}
      </div>

      <div className="wallet-balances">
        <article className="wallet-balance primary">
          <span>Available to withdraw</span>
          <b>{naira(available)}</b>
          <small>Ready for payout to your bank</small>
        </article>
        <article className="wallet-balance">
          <span><Clock3 size={13} /> Clearing</span>
          <b>{naira(wallet.clearingBalance)}</b>
          <small>Paid orders not yet delivered</small>
        </article>
        <article className="wallet-balance">
          <span><Landmark size={13} /> Being paid out</span>
          <b>{naira(wallet.pendingBalance)}</b>
          <small>Withdrawals under review</small>
        </article>
      </div>

      <div className="wallet-totals">
        <span>Lifetime online sales <b>{naira(wallet.totals.grossSales)}</b></span>
        <span>Fees <b>{naira(wallet.totals.platformFees)}</b></span>
        <span>Paid to bank <b>{naira(wallet.totals.paidOut)}</b></span>
      </div>

      {showForm && (
        <form className="wallet-form" onSubmit={submit}>
          <div className="wallet-form-head">
            <b>Withdraw to bank</b>
            <button type="button" className="icon-button" aria-label="Close" onClick={() => setShowForm(false)}><X size={16} /></button>
          </div>
          <div className="workspace-form-grid">
            <label>
              <span>Amount (₦)</span>
              <input type="number" min={wallet.rules.minWithdrawal} max={available} step="0.01" required value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })} aria-invalid={Boolean(amountError)} />
              <small className={amountError ? 'field-error' : ''}>{amountError || `Up to ${naira(available)}`}</small>
            </label>
            <label>
              <span>Bank</span>
              <input required maxLength={255} value={form.bankName} placeholder="e.g. GTBank"
                onChange={(e) => setForm({ ...form, bankName: e.target.value })} />
            </label>
            <label>
              <span>Account number</span>
              <input required inputMode="numeric" pattern="\d{10}" maxLength={10} value={form.accountNumber} placeholder="10 digits"
                onChange={(e) => setForm({ ...form, accountNumber: e.target.value.replace(/\D/g, '') })} />
            </label>
            <label>
              <span>Account name</span>
              <input required maxLength={255} value={form.accountName}
                onChange={(e) => setForm({ ...form, accountName: e.target.value })} />
            </label>
            <label className="span-2">
              <span>Note (optional)</span>
              <input maxLength={500} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </label>
          </div>
          <div className="wallet-form-actions">
            <button type="button" className="outline-button" onClick={() => setShowForm(false)}>Cancel</button>
            <button type="submit" className="primary-button" disabled={busy || Boolean(amountError) || !form.amount}>
              {busy ? 'Submitting…' : `Request ${form.amount ? naira(amount) : 'withdrawal'}`}
            </button>
          </div>
        </form>
      )}

      <div className="wallet-columns">
        <div>
          <h3>Withdrawals</h3>
          {wallet.withdrawals.length ? (
            <ul className="wallet-list">
              {wallet.withdrawals.slice(0, 8).map((w) => (
                <li key={w.id}>
                  <div>
                    <b>{naira(w.amount)}</b>
                    <small>{w.bankName} ••{String(w.accountNumber).slice(-4)} · {new Date(w.createdAt).toLocaleDateString()}</small>
                    {w.payoutReference && <small>Ref {w.payoutReference}</small>}
                    {w.status === 'rejected' && w.note && <small className="field-error">{w.note}</small>}
                  </div>
                  <div className="wallet-list-end">
                    <span className={`status-pill ${STATUS_TONE[w.status]}`}>{w.status}</span>
                    {w.status === 'pending' && canWithdraw && (
                      <button type="button" className="text-link" onClick={() => void cancel(w.id)}>Cancel</button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="wallet-empty">No withdrawals yet.</p>}
        </div>
        <div>
          <h3>Activity</h3>
          {wallet.entries.length ? (
            <ul className="wallet-list">
              {wallet.entries.slice(0, 8).map((e) => {
                const value = Number(e.amount)
                return (
                  <li key={e.id}>
                    <div>
                      <b>{ENTRY_LABELS[e.kind] || e.kind}</b>
                      <small>{e.description} · {new Date(e.createdAt).toLocaleString()}</small>
                    </div>
                    <span className={`wallet-amount ${value < 0 ? 'out' : 'in'}`}>{value < 0 ? '−' : '+'}{naira(Math.abs(value))}</span>
                  </li>
                )
              })}
            </ul>
          ) : <p className="wallet-empty">Paid online orders will show up here.</p>}
        </div>
      </div>
      {confirmDialog}
    </section>
  )
}
