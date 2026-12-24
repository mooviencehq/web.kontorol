'use client'
import { useConfirm } from '@/components/ui/app-dialog'

import Link from 'next/link'
import { useCallback, useEffect, useState, type ChangeEvent, type ReactNode } from 'react'
import {
  ArrowLeft,
  Building2,
  Check,
  CreditCard,
  Loader2,
  Palette,
  Plus,
  Receipt,
  Store,
  Trash2,
  Upload,
} from 'lucide-react'
import AuthGuard from '@/components/auth-guard'
import { useAuthStore } from '@/store/auth.store'
import { useSearchParams } from 'next/navigation'
import { businessService } from '@/services/business.service'
import { settingsService } from '@/services/settings.service'
import { storageService } from '@/services/storage.service'
import { tenantService } from '@/services/tenant.service'
import { handleError, handleSuccess } from '@/lib/error-handler'
import { workspaceHome } from '@/features/auth/redirect'
import type { Branch, PlanOverview } from '@/types'

type Tab = 'profile' | 'branding' | 'tax' | 'receipts' | 'outlets' | 'plan' | 'subscriptions'

const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'profile', label: 'Business profile', icon: <Building2 size={13} /> },
  { id: 'outlets', label: 'Outlets', icon: <Store size={13} /> },
  { id: 'branding', label: 'Branding', icon: <Palette size={13} /> },
  { id: 'tax', label: 'Tax & currency', icon: <Receipt size={13} /> },
  { id: 'receipts', label: 'Receipts', icon: <Receipt size={13} /> },
  { id: 'plan', label: 'Plan & billing', icon: <CreditCard size={13} /> },
  { id: 'subscriptions', label: 'Subscriptions', icon: <CreditCard size={13} /> },
]

function Field({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className={wide ? 'wide' : undefined}>
      {label}
      {children}
    </label>
  )
}

const EMPTY_BRANCH = {
  name: '',
  code: '',
  address: '',
  city: '',
  state: '',
  phone: '',
  email: '',
  isPrimary: false,
}

function formatLimit(value: number | null): string {
  return value === null ? 'Unlimited' : String(value)
}

function BusinessSettings() {
  const [confirmAction, confirmDialog] = useConfirm()
  const user = useAuthStore((s) => s.user)
  const tenantId = user?.tenantId
  const tenantSlug = user?.tenantSlug

  const searchParams = useSearchParams()
  const [tab, setTab] = useState<Tab>(() => (searchParams.get('tab') as Tab) || 'profile')
  useEffect(() => {
    const nextTab = searchParams.get('tab') as Tab | null
    if (nextTab && nextTab !== tab) setTab(nextTab)
  }, [searchParams, tab])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [planBusy, setPlanBusy] = useState<string | null>(null)

  const [plan, setPlan] = useState<PlanOverview | null>(null)
  const [branches, setBranches] = useState<Branch[]>([])
  const [settings, setSettings] = useState<any>(null)

  const [profileForm, setProfileForm] = useState({
    name: '',
    legalName: '',
    description: '',
    email: '',
    phone: '',
  })
  const [brandForm, setBrandForm] = useState({ logoUrl: '', coverImageUrl: '', primaryColor: '#4300bf' })
  const [taxForm, setTaxForm] = useState({ currency: 'NGN', taxRate: '0', timezone: 'Africa/Lagos' })
  const [receiptForm, setReceiptForm] = useState({ receiptTemplate: '', receiptFooter: '', logoUrl: '' })
  const [branchForm, setBranchForm] = useState({ ...EMPTY_BRANCH })
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null)

  const loadBranches = useCallback(async () => {
    if (!tenantId) return
    try {
      setBranches(await tenantService.branches(tenantId))
    } catch (error) {
      handleError(error, 'Could not load your outlets')
    }
  }, [tenantId])

  const loadAll = useCallback(async () => {
    if (!tenantId) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [business, businessSettings, planOverview, branchList] = await Promise.all([
        businessService.get(tenantId),
        settingsService.get().catch(() => null),
        businessService.plan().catch(() => null),
        tenantService.branches(tenantId).catch(() => []),
      ])

      setProfileForm({
        name: business?.name || '',
        legalName: business?.legalName || '',
        description: (business as any)?.description || '',
        email: business?.email || '',
        phone: business?.phone || '',
      })

      const branding = (() => {
        try {
          return typeof business?.branding === 'string' ? JSON.parse(business.branding) : business?.branding || {}
        } catch {
          return {}
        }
      })()

      setBrandForm({
        logoUrl: business?.logoUrl || '',
        coverImageUrl: business?.coverImageUrl || '',
        primaryColor: branding?.primaryColor || '#4300bf',
      })

      setSettings(businessSettings)
      if (businessSettings) {
        setTaxForm({
          currency: businessSettings.currency || 'NGN',
          taxRate: String(businessSettings.taxRate ?? 0),
          timezone: businessSettings.timezone || 'Africa/Lagos',
        })
        setReceiptForm({
          receiptTemplate: businessSettings.receiptTemplate || '',
          receiptFooter: businessSettings.receiptFooter || '',
          logoUrl: businessSettings.logoUrl || '',
        })
      }

      setPlan(planOverview)
      setBranches(branchList)
    } catch (error) {
      handleError(error, 'Could not load your business settings')
    } finally {
      setLoading(false)
    }
  }, [tenantId])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  async function saveProfile() {
    if (!tenantId) return
    if (!profileForm.name.trim()) {
      handleError('Your business needs a name')
      return
    }
    setSaving('profile')
    try {
      await businessService.update(tenantId, {
        name: profileForm.name.trim(),
        legalName: profileForm.legalName.trim(),
        description: profileForm.description,
        email: profileForm.email.trim(),
        phone: profileForm.phone.trim(),
      })
      handleSuccess('Business profile saved')
    } catch (error) {
      handleError(error, 'Could not save your business profile')
    } finally {
      setSaving(null)
    }
  }

  async function saveBranding() {
    if (!tenantId) return
    setSaving('branding')
    try {
      await businessService.update(tenantId, {
        logoUrl: brandForm.logoUrl,
        coverImageUrl: brandForm.coverImageUrl,
        branding: { primaryColor: brandForm.primaryColor },
      })
      handleSuccess('Branding saved — it will appear on receipts and invoices')
    } catch (error) {
      handleError(error, 'Could not save your branding')
    } finally {
      setSaving(null)
    }
  }

  async function saveTax() {
    const rate = Number(taxForm.taxRate)
    if (!Number.isFinite(rate) || rate < 0 || rate > 100) {
      handleError('Tax rate must be between 0 and 100')
      return
    }
    setSaving('tax')
    try {
      const updated = await settingsService.update({
        currency: taxForm.currency,
        taxRate: rate,
        timezone: taxForm.timezone,
      })
      setSettings(updated)
      handleSuccess('Tax settings saved — new sales will use this rate')
    } catch (error) {
      handleError(error, 'Could not save your tax settings')
    } finally {
      setSaving(null)
    }
  }

  async function saveReceipts() {
    setSaving('receipts')
    try {
      const updated = await settingsService.update({
        receiptTemplate: receiptForm.receiptTemplate,
        receiptFooter: receiptForm.receiptFooter,
        logoUrl: receiptForm.logoUrl,
      })
      setSettings(updated)
      handleSuccess('Receipt settings saved')
    } catch (error) {
      handleError(error, 'Could not save your receipt settings')
    } finally {
      setSaving(null)
    }
  }

  async function handleLogoUpload(event: ChangeEvent<HTMLInputElement>, target: 'logo' | 'receipt') {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      handleError('Choose an image file (PNG, JPG or WebP)')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      handleError('Images must be 5 MB or smaller')
      return
    }

    setUploading(true)
    try {
      const payload = new FormData()
      payload.append('file', file)
      const uploaded = await storageService.upload(payload)
      if (target === 'logo') {
        setBrandForm((form) => ({ ...form, logoUrl: uploaded.url }))
        handleSuccess('Logo uploaded — save branding to apply it')
      } else {
        setReceiptForm((form) => ({ ...form, logoUrl: uploaded.url }))
        handleSuccess('Receipt logo uploaded — save receipts to apply it')
      }
    } catch (error) {
      handleError(error, 'Could not upload the image')
    } finally {
      setUploading(false)
      event.target.value = ''
    }
  }

  async function submitBranch() {
    if (!tenantId) return
    if (!branchForm.name.trim()) {
      handleError('Give this outlet a name')
      return
    }

    setSaving('outlets')
    try {
      const payload = {
        name: branchForm.name.trim(),
        code: branchForm.code.trim() || undefined,
        address: branchForm.address.trim() || undefined,
        city: branchForm.city.trim() || undefined,
        state: branchForm.state.trim() || undefined,
        phone: branchForm.phone.trim() || undefined,
        email: branchForm.email.trim() || undefined,
        isPrimary: branchForm.isPrimary,
      }

      if (editingBranchId) {
        await tenantService.updateBranch(editingBranchId, payload)
        handleSuccess('Outlet updated')
      } else {
        await tenantService.createBranch(tenantId, payload)
        handleSuccess('Outlet added')
      }

      setBranchForm({ ...EMPTY_BRANCH })
      setEditingBranchId(null)
      await Promise.all([loadBranches(), businessService.plan().then(setPlan).catch(() => null)])
    } catch (error) {
      handleError(error, 'Could not save this outlet')
    } finally {
      setSaving(null)
    }
  }

  function editBranch(branch: Branch) {
    setEditingBranchId(branch.id)
    setBranchForm({
      name: branch.name || '',
      code: branch.code || '',
      address: branch.address || '',
      city: branch.city || '',
      state: branch.state || '',
      phone: branch.phone || '',
      email: branch.email || '',
      isPrimary: Boolean(branch.isPrimary),
    })
  }

  async function deleteBranch(branch: Branch) {
    if (!(await confirmAction({ title: `Remove ${branch.name}?`, text: 'The outlet is removed from your business. Its sales history is kept.', confirmLabel: 'Remove outlet', tone: 'danger' }))) return
    setSaving(branch.id)
    try {
      await tenantService.removeBranch(branch.id)
      handleSuccess('Outlet removed')
      await loadBranches()
    } catch (error) {
      handleError(error, 'Could not remove this outlet')
    } finally {
      setSaving(null)
    }
  }

  async function switchPlan(name: string) {
    if (!plan || planBusy) return
    if (name === plan.current.name) return
    const isPaid = Boolean(plan.current.price && plan.current.price > 0)
    const message = isPaid
      ? `Subscribe to ${name}?\n\nYour current ${plan.current.name} plan will be cancelled and will not be refunded. You will be redirected to Paystack to complete payment.`
      : `Subscribe to ${name}?\n\nYou will be redirected to Paystack to complete payment.`
    if (!window.confirm(message)) return
    setPlanBusy(name)
    try {
      const next = await businessService.changePlan(name)
      if (next.requiresPayment && next.checkout?.authorizationUrl) {
        // Paystack returns to this page with ?tab=plan&planRef=…, verified below.
        window.location.assign(next.checkout.authorizationUrl)
        return
      }
      setPlan(next)
      handleSuccess(`Your business is now on the ${name} plan`)
    } catch (error) {
      handleError(error, 'Could not change your plan')
    } finally {
      setPlanBusy(null)
    }
  }

  // Returning from a plan checkout: verify the payment, then show the plan tab.
  useEffect(() => {
    if (typeof window === 'undefined' || !tenantId) return
    const params = new URLSearchParams(window.location.search)
    const reference = params.get('planRef') || params.get('reference')
    if (params.get('tab') === 'plan') setTab('plan')
    if (!reference || !reference.startsWith('SUB-')) return
    setPlanBusy('verifying')
    businessService.verifyPlanPayment(reference)
      .then((result) => {
        setPlan(result)
        if (result.paymentStatus === 'paid') handleSuccess(`Payment received. You are now on the ${result.current.name} plan.`)
        else handleError(new Error('The payment was not completed, so your plan was not changed.'))
      })
      .catch((error) => handleError(error, 'Could not confirm the plan payment'))
      .finally(() => {
        setPlanBusy(null)
        params.delete('planRef'); params.delete('reference'); params.delete('trxref')
        const query = params.toString()
        window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`)
      })
  }, [tenantId])

  const backHref = tenantSlug ? workspaceHome(user) : '/'

  if (!tenantId) {
    return (
      <main className="account-page">
        <div className="account-container">
          <div className="account-hero">
            <span className="eyebrow">BUSINESS SETTINGS</span>
            <h1>No business attached</h1>
            <p>This area is for business accounts. Platform accounts manage businesses from the admin console.</p>
          </div>
          <Link href="/platform-admin" className="outline-button">Back to admin</Link>
        </div>
      </main>
    )
  }

  return (
    <main className="account-page">
      <header className="account-header">
        <Link href="/" className="brand"><span className="brand-mark" />kontorol</Link>
        <div className="account-header-actions">
          <Link href={backHref} className="outline-button"><ArrowLeft size={14} /> Back to workspace</Link>
        </div>
      </header>

      <div className="account-container">
        <div className="account-hero">
          <span className="eyebrow">BUSINESS SETTINGS</span>
          <h1>{profileForm.name || 'Your business'}</h1>
          <p>Profile, outlets, branding, tax, receipts and your plan — everything customers and staff see.</p>
        </div>

        {loading ? (
          <p className="account-empty">Loading your business...</p>
        ) : (
          <>
            <nav className="settings-tabs">
              {TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`settings-tab${tab === item.id ? ' active' : ''}`}
                  onClick={() => setTab(item.id)}
                >
                  {item.icon} {item.label}
                </button>
              ))}
            </nav>

            {tab === 'profile' && (
              <section className="settings-panel">
                <h2>Business profile</h2>
                <p className="settings-note">This is the name and contact details shown on invoices, receipts and your storefront.</p>
                <div className="settings-form">
                  <Field label="Business name">
                    <input value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} />
                  </Field>
                  <Field label="Registered / legal name">
                    <input value={profileForm.legalName} onChange={(e) => setProfileForm({ ...profileForm, legalName: e.target.value })} />
                  </Field>
                  <Field label="Email">
                    <input type="email" value={profileForm.email} onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })} />
                  </Field>
                  <Field label="Phone">
                    <input value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
                  </Field>
                  <Field label="About your business" wide>
                    <textarea value={profileForm.description} onChange={(e) => setProfileForm({ ...profileForm, description: e.target.value })} />
                  </Field>
                </div>
                <div className="settings-actions">
                  <button className="button-primary" type="button" onClick={saveProfile} disabled={saving === 'profile'}>
                    {saving === 'profile' ? <Loader2 size={14} className="spin" /> : null} Save profile
                  </button>
                </div>
              </section>
            )}

            {tab === 'outlets' && (
              <section className="settings-panel">
                <h2>Outlets &amp; branches</h2>
                <p className="settings-note">
                  Each outlet has its own sales, stock and staff. Your plan allows {plan ? formatLimit(plan.limits.branches) : '—'} outlets.
                </p>

                <div className="outlet-list">
                  {branches.length === 0 ? (
                    <p className="account-empty">No outlets yet — add your first one below.</p>
                  ) : (
                    branches.map((branch) => (
                      <div className="outlet-row" key={branch.id}>
                        <div className="outlet-meta">
                          <b>{branch.name}</b>
                          <small>
                            {[branch.address, branch.city, branch.state].filter(Boolean).join(', ') || 'No address yet'}
                          </small>
                          <small>{[branch.phone, branch.email].filter(Boolean).join(' · ') || 'No contact details'}</small>
                        </div>
                        {branch.isPrimary ? <span className="outlet-tag">PRIMARY</span> : null}
                        <button className="outline-button" type="button" onClick={() => editBranch(branch)}>Edit</button>
                        <button
                          className="session-revoke"
                          type="button"
                          aria-label={`Remove ${branch.name}`}
                          onClick={() => deleteBranch(branch)}
                          disabled={saving === branch.id || branches.length <= 1}
                          title={branches.length <= 1 ? 'A business must keep at least one outlet' : undefined}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <h3 style={{ marginTop: 22 }}>{editingBranchId ? 'Edit outlet' : 'Add an outlet'}</h3>
                <div className="settings-form">
                  <Field label="Outlet name">
                    <input value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} />
                  </Field>
                  <Field label="Outlet code">
                    <input value={branchForm.code} onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value })} placeholder="e.g. LEK-01" />
                  </Field>
                  <Field label="Street address" wide>
                    <input value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} />
                  </Field>
                  <Field label="City">
                    <input value={branchForm.city} onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })} />
                  </Field>
                  <Field label="State">
                    <input value={branchForm.state} onChange={(e) => setBranchForm({ ...branchForm, state: e.target.value })} />
                  </Field>
                  <Field label="Phone">
                    <input value={branchForm.phone} onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })} />
                  </Field>
                  <Field label="Email">
                    <input type="email" value={branchForm.email} onChange={(e) => setBranchForm({ ...branchForm, email: e.target.value })} />
                  </Field>
                  <label className="wide" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <input
                      type="checkbox"
                      style={{ width: 16, height: 16 }}
                      checked={branchForm.isPrimary}
                      onChange={(e) => setBranchForm({ ...branchForm, isPrimary: e.target.checked })}
                    />
                    Make this the primary outlet
                  </label>
                </div>
                <div className="settings-actions">
                  <button className="button-primary" type="button" onClick={submitBranch} disabled={saving === 'outlets'}>
                    {editingBranchId ? <Check size={14} /> : <Plus size={14} />}
                    {saving === 'outlets' ? 'Saving...' : editingBranchId ? 'Save outlet' : 'Add outlet'}
                  </button>
                  {editingBranchId ? (
                    <button
                      className="outline-button"
                      type="button"
                      onClick={() => { setEditingBranchId(null); setBranchForm({ ...EMPTY_BRANCH }) }}
                    >
                      Cancel
                    </button>
                  ) : null}
                </div>
              </section>
            )}

            {tab === 'branding' && (
              <section className="settings-panel">
                <h2>Branding</h2>
                <p className="settings-note">Your logo appears on receipts, invoices and the customer storefront.</p>

                <div className="brand-preview">
                  {brandForm.logoUrl ? (
                    <img src={brandForm.logoUrl} alt="Business logo preview" />
                  ) : (
                    <span className="brand-placeholder">NO LOGO YET</span>
                  )}
                  <div>
                    <label className="outline-button" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <Upload size={14} /> {uploading ? 'Uploading...' : 'Upload logo'}
                      <input type="file" accept="image/*" hidden onChange={(e) => handleLogoUpload(e, 'logo')} disabled={uploading} />
                    </label>
                    <p className="settings-note">PNG, JPG or WebP, up to 5 MB.</p>
                  </div>
                </div>

                <div className="settings-form">
                  <Field label="Logo URL">
                    <input value={brandForm.logoUrl} onChange={(e) => setBrandForm({ ...brandForm, logoUrl: e.target.value })} />
                  </Field>
                  <Field label="Brand colour">
                    <input
                      value={brandForm.primaryColor}
                      onChange={(e) => setBrandForm({ ...brandForm, primaryColor: e.target.value })}
                      placeholder="#4300bf"
                    />
                  </Field>
                  <Field label="Cover image URL" wide>
                    <input value={brandForm.coverImageUrl} onChange={(e) => setBrandForm({ ...brandForm, coverImageUrl: e.target.value })} />
                  </Field>
                </div>
                <div className="settings-actions">
                  <button className="button-primary" type="button" onClick={saveBranding} disabled={saving === 'branding'}>
                    {saving === 'branding' ? <Loader2 size={14} className="spin" /> : null} Save branding
                  </button>
                </div>
              </section>
            )}

            {tab === 'tax' && (
              <section className="settings-panel">
                <h2>Tax &amp; currency</h2>
                <p className="settings-note">
                  New sales and orders are taxed automatically at this rate. You can still override the tax on an individual sale.
                </p>
                <div className="settings-form">
                  <Field label="Currency">
                    <select value={taxForm.currency} onChange={(e) => setTaxForm({ ...taxForm, currency: e.target.value })}>
                      <option value="NGN">NGN — Nigerian Naira</option>
                      <option value="USD" disabled>USD — US Dollar (coming soon)</option>
                      <option value="GBP" disabled>GBP — Pound Sterling (coming soon)</option>
                      <option value="EUR" disabled>EUR — Euro (coming soon)</option>
                      <option value="GHS" disabled>GHS — Ghanaian Cedi (coming soon)</option>
                    </select>
                  </Field>
                  <Field label="VAT / tax rate (%)">
                    <input
                      inputMode="decimal"
                      value={taxForm.taxRate}
                      onChange={(e) => setTaxForm({ ...taxForm, taxRate: e.target.value.replace(/[^\d.]/g, '') })}
                    />
                  </Field>
                  <Field label="Time zone" wide>
                    <input value={taxForm.timezone} onChange={(e) => setTaxForm({ ...taxForm, timezone: e.target.value })} />
                  </Field>
                </div>
                <div className="settings-actions">
                  <button className="button-primary" type="button" onClick={saveTax} disabled={saving === 'tax'}>
                    {saving === 'tax' ? <Loader2 size={14} className="spin" /> : null} Save tax settings
                  </button>
                </div>
              </section>
            )}

            {tab === 'receipts' && (
              <section className="settings-panel">
                <h2>Receipt customization</h2>
                <p className="settings-note">
                  Receipts print your logo, business details, tax and totals. Use the template below for extra lines.
                </p>

                <div className="brand-preview">
                  {receiptForm.logoUrl || brandForm.logoUrl ? (
                    <img src={receiptForm.logoUrl || brandForm.logoUrl} alt="Receipt logo preview" />
                  ) : (
                    <span className="brand-placeholder">USES BUSINESS LOGO</span>
                  )}
                  <label className="outline-button" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Upload size={14} /> {uploading ? 'Uploading...' : 'Upload receipt logo'}
                    <input type="file" accept="image/*" hidden onChange={(e) => handleLogoUpload(e, 'receipt')} disabled={uploading} />
                  </label>
                </div>

                <div className="settings-form">
                  <Field label="Receipt template" wide>
                    <textarea
                      value={receiptForm.receiptTemplate}
                      onChange={(e) => setReceiptForm({ ...receiptForm, receiptTemplate: e.target.value })}
                      placeholder={'Thank you for shopping with us!\nReturns accepted within 7 days with this receipt.'}
                    />
                  </Field>
                  <Field label="Receipt footer" wide>
                    <textarea
                      value={receiptForm.receiptFooter}
                      onChange={(e) => setReceiptForm({ ...receiptForm, receiptFooter: e.target.value })}
                      placeholder="Powered by Kontorol · kontorol.com"
                    />
                  </Field>
                </div>
                <div className="settings-actions">
                  <button className="button-primary" type="button" onClick={saveReceipts} disabled={saving === 'receipts'}>
                    {saving === 'receipts' ? <Loader2 size={14} className="spin" /> : null} Save receipt settings
                  </button>
                </div>
              </section>
            )}

            {tab === 'plan' && (
              <section className="settings-panel">
                <h2>Plan &amp; usage</h2>
                {plan ? (
                  <>
                    <p className="settings-note">
                      You are on the <b>{plan.current.name}</b> plan
                      {plan.subscription.trial ? ' (trial)' : ''}
                      {plan.subscription.subscriptionEndsAt
                        ? ` — renews ${new Date(plan.subscription.subscriptionEndsAt).toLocaleDateString()}`
                        : ''}
                      .
                    </p>

                    <div className="plan-usage">
                      <div>
                        <div className="plan-usage-label">
                          <span>Outlets</span>
                          <span>{plan.usage.branches} / {formatLimit(plan.limits.branches)}</span>
                        </div>
                        <div className="bar">
                          <i style={{ width: plan.limits.branches ? `${Math.min(100, Math.round((plan.usage.branches / plan.limits.branches) * 100))}%` : '0%' }} />
                        </div>
                      </div>
                      <div>
                        <div className="plan-usage-label">
                          <span>Team members</span>
                          <span>{plan.usage.users} / {formatLimit(plan.limits.users)}</span>
                        </div>
                        <div className="bar">
                          <i style={{ width: plan.limits.users ? `${Math.min(100, Math.round((plan.usage.users / plan.limits.users) * 100))}%` : '0%' }} />
                        </div>
                      </div>
                    </div>

                    <div className="plan-grid">
                      {plan.catalogue.map((option) => (
                        <article className={`plan-card${option.name === plan.current.name ? ' current' : ''}`} key={option.name}>
                          <h3>{option.name}</h3>
                          <div className="plan-price">
                            {option.price === null ? 'Custom' : `₦${option.price.toLocaleString()}`}
                            {option.price !== null ? <small> / {option.cycleDays} days</small> : null}
                          </div>
                          <ul>
                            <li>{formatLimit(option.limits.branches)} outlets</li>
                            <li>{formatLimit(option.limits.users)} team members</li>
                            {option.features.slice(0, 3).map((feature) => <li key={feature}>{feature}</li>)}
                          </ul>
                          {option.name === plan.current.name ? (
                            <button className="outline-button" type="button" disabled>Current plan</button>
                          ) : (
                            <button
                              className="button-primary"
                              type="button"
                              onClick={() => option.price === null ? window.location.assign('mailto:sales@kontorol.com?subject=Enterprise%20plan') : switchPlan(option.name)}
                              disabled={planBusy !== null}
                            >
                              {planBusy === option.name
                                ? 'Opening checkout…'
                                : option.price === null
                                  ? 'Contact sales'
                                  : option.price > 0
                                    ? `Upgrade to ${option.name}`
                                    : `Switch to ${option.name}`}
                            </button>
                          )}
                        </article>
                      ))}
                    </div>
                    <p className="settings-note">
                      {planBusy === 'verifying'
                        ? 'Confirming your payment…'
                        : 'Paid plans are billed through Paystack and start as soon as the payment is confirmed. Moving to Starter is free and immediate.'}
                    </p>
                  </>
                ) : (
                  <p className="account-empty">Plan details are not available right now.</p>
                )}
              </section>
            )}

            {tab === 'subscriptions' && (
              <section className="settings-panel">
                <h2>Subscriptions &amp; invoices</h2>
                <p className="settings-note">Review your subscription invoices and subscribe to a new plan.</p>
                <div className="dialog-actions" style={{ marginBottom: 12 }}>
                  <button
                    className="button-primary"
                    type="button"
                    onClick={() => setTab('plan')}
                  >
                    Subscribe to a plan
                  </button>
                </div>
                <div className="table-scroll">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Invoice</th>
                        <th>Plan</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>INV-001</td>
                        <td>{plan?.current?.name || 'Starter'}</td>
                        <td>₦{plan?.current?.price?.toLocaleString() || '0'}</td>
                        <td>Active</td>
                        <td>{new Date().toLocaleDateString()}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </>
        )}
      </div>
      {confirmDialog}
    </main>
  )
}

export default function BusinessSettingsPage() {
  return (
    <AuthGuard>
      <BusinessSettings />
    </AuthGuard>
  )
}
