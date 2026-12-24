'use client'

import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ArrowRight, Building2, ImagePlus, LoaderCircle, Palette, Store } from 'lucide-react'
import AuthGuard from '@/components/auth-guard'
import { useAuthStore } from '@/store/auth.store'
import { businessService } from '@/services/business.service'
import { storageService } from '@/services/storage.service'
import { handleError } from '@/lib/error-handler'
import { workspaceHome } from '@/features/auth/redirect'
import styles from './business-onboarding-page.module.css'

type OnboardingForm = {
  businessName: string
  legalName: string
  description: string
  industry: string
  email: string
  phone: string
  address: string
  city: string
  state: string
  country: string
  postalCode: string
  timezone: string
  logoUrl: string
  coverImageUrl: string
  primaryColor: string
  currency: string
  taxRate: string
  taxId: string
  receiptFooter: string
  outletName: string
  outletCode: string
}

const EMPTY_FORM: OnboardingForm = {
  businessName: '',
  legalName: '',
  description: '',
  industry: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  state: '',
  country: 'Nigeria',
  postalCode: '',
  timezone: 'Africa/Lagos',
  logoUrl: '',
  coverImageUrl: '',
  primaryColor: '#6642c2',
  currency: 'NGN',
  taxRate: '0',
  taxId: '',
  receiptFooter: '',
  outletName: 'Main outlet',
  outletCode: 'MAIN',
}

function objectValue(value: unknown): Record<string, any> {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value)
    } catch {
      return {}
    }
  }
  return value && typeof value === 'object' ? value as Record<string, any> : {}
}

type BusinessProfileMode = 'onboarding' | 'profile'

function BusinessProfileForm({ mode = 'onboarding' }: { mode?: BusinessProfileMode }) {
  const router = useRouter()
  const user = useAuthStore((state) => state.user)
  const setUser = useAuthStore((state) => state.setUser)
  const [form, setForm] = useState<OnboardingForm>({
    ...EMPTY_FORM,
    email: user?.email || '',
    businessName: user?.businessName || '',
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState<'logo' | 'cover' | null>(null)

  useEffect(() => {
    if (!user?.roles?.includes('business_owner')) {
      if (user) router.replace(workspaceHome(user))
      return
    }
    let active = true
    businessService.onboarding().then((result) => {
      if (!active) return
      const business = result?.business || {}
      const profile = result?.profile || {}
      const outlet = result?.outlet || {}
      const branding = objectValue(business.branding)
      const metadata = objectValue(profile.metadata)
      const taxSettings = objectValue(metadata.taxSettings)
      const receiptSettings = objectValue(metadata.receiptSettings)
      setForm({
        ...EMPTY_FORM,
        businessName: business.name || user.businessName || '',
        legalName: business.legalName || profile.legalName || '',
        description: business.description || profile.description || '',
        industry: metadata.industry || '',
        email: business.email || profile.email || user.email || '',
        phone: business.phone || profile.phone || '',
        address: profile.address || outlet.address || '',
        city: profile.city || outlet.city || '',
        state: profile.state || outlet.state || '',
        country: profile.country || outlet.country || 'Nigeria',
        postalCode: profile.postalCode || outlet.postalCode || '',
        timezone: profile.timezone || outlet.timezone || 'Africa/Lagos',
        logoUrl: business.logoUrl || profile.logoUrl || '',
        coverImageUrl: business.coverImageUrl || profile.coverImageUrl || '',
        primaryColor: branding.primaryColor || '#6642c2',
        currency: business.currency || taxSettings.currency || 'NGN',
        taxRate: String(taxSettings.taxRate ?? 0),
        taxId: taxSettings.taxId || '',
        receiptFooter: receiptSettings.footer || '',
        outletName: outlet.name || 'Main outlet',
        outletCode: outlet.code || 'MAIN',
      })
    }).catch((error) => {
      if (active) handleError(error, 'Could not load your business setup')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [router, user])

  function update<K extends keyof OnboardingForm>(key: K, value: OnboardingForm[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function uploadImage(event: ChangeEvent<HTMLInputElement>, target: 'logo' | 'cover') {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      handleError('Choose an image file')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      handleError('Images must be 5 MB or smaller')
      return
    }
    setUploading(target)
    try {
      const data = new FormData()
      data.append('file', file)
      const uploaded = await storageService.upload(data)
      update(target === 'logo' ? 'logoUrl' : 'coverImageUrl', uploaded.url)
    } catch (error) {
      handleError(error, `Could not upload your ${target === 'logo' ? 'logo' : 'cover image'}`)
    } finally {
      setUploading(null)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user?.tenantSlug) {
      handleError('Your account is not associated with a business')
      return
    }
    const taxRate = Number(form.taxRate)
    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
      handleError('Tax rate must be between 0 and 100')
      return
    }
    if (!form.phone.trim()) {
      handleError('Add a business phone number')
      return
    }
    if (!form.address.trim()) {
      handleError('Add your business address')
      return
    }
    setSaving(true)
    try {
      await businessService.completeOnboarding({
        ...form,
        taxRate,
        businessName: form.businessName.trim(),
        email: form.email.trim(),
        outletName: form.outletName.trim() || 'Main outlet',
        outletCode: form.outletCode.trim() || 'MAIN',
      })
      const updatedUser = {
        ...user,
        businessName: form.businessName.trim(),
        onboardingCompleted: true,
        businessProfileComplete: true,
      }
      setUser(updatedUser)
      router.replace(workspaceHome(updatedUser))
    } catch (error) {
      handleError(error, 'Could not save your business setup')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <main className={styles.loading}><LoaderCircle className={styles.spin} size={22} /> Loading your business setup…</main>
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <a className={styles.brand} href="/">kontorol</a>
        {mode === 'profile' ? (
          <Link className={styles.headerLink} href={workspaceHome(user)}><ArrowLeft size={14} /> Back to workspace</Link>
        ) : (
          <span>Business setup · 1 of 1</span>
        )}
      </header>
      <section className={styles.intro}>
        <span className={styles.eyebrow}>{mode === 'profile' ? 'YOUR BUSINESS' : 'MAKE IT YOURS'}</span>
        <h1>{mode === 'profile' ? 'Business profile' : 'Set up your business'}</h1>
        <p>
          {mode === 'profile'
            ? 'The details and brand customers see on receipts, invoices and your storefront. Keep them up to date.'
            : 'Tell us about your business and add your brand. Your workspace will be ready as soon as you save.'}
        </p>
      </section>

      <form className={styles.form} onSubmit={submit}>
        <section className={styles.card}>
          <div className={styles.sectionTitle}><Building2 size={19} /><div><h2>Business details</h2><p>These details identify your business across Kontorol.</p></div></div>
          <div className={styles.grid}>
            <label>Business name<input required minLength={2} maxLength={255} value={form.businessName} onChange={(event) => update('businessName', event.target.value)} /></label>
            <label>Legal name<input value={form.legalName} onChange={(event) => update('legalName', event.target.value)} /></label>
            <label>Industry<select value={form.industry} onChange={(event) => update('industry', event.target.value)}><option value="">Select an industry</option><option>Retail</option><option>Grocery</option><option>Pharmacy</option><option>Fashion</option><option>Hospitality</option><option>Electronics</option><option>Wholesale</option><option>Other</option></select></label>
            <label>Contact email<input required type="email" value={form.email} onChange={(event) => update('email', event.target.value)} /></label>
            <label>Phone<input required type="tel" value={form.phone} onChange={(event) => update('phone', event.target.value)} /></label>
            <label>Business address<input required value={form.address} onChange={(event) => update('address', event.target.value)} /></label>
            <label>City<input value={form.city} onChange={(event) => update('city', event.target.value)} /></label>
            <label>State / region<input value={form.state} onChange={(event) => update('state', event.target.value)} /></label>
            <label>Country<input value={form.country} onChange={(event) => update('country', event.target.value)} /></label>
            <label>Postal code<input value={form.postalCode} onChange={(event) => update('postalCode', event.target.value)} /></label>
            <label className={styles.wide}>Short description<textarea rows={3} value={form.description} onChange={(event) => update('description', event.target.value)} /></label>
          </div>
        </section>

        <section className={styles.card}>
          <div className={styles.sectionTitle}><Palette size={19} /><div><h2>Brand your workspace</h2><p>Add your logo, cover image, and primary brand colour.</p></div></div>
          <div className={styles.brandGrid}>
            <label className={styles.uploadBox}>
              {form.logoUrl ? <img src={form.logoUrl} alt="Business logo preview" /> : <ImagePlus size={25} />}
              <span>{uploading === 'logo' ? 'Uploading logo…' : 'Upload logo'}</span>
              <small>PNG, JPG or WebP · up to 5 MB</small>
              <input type="file" accept="image/*" onChange={(event) => void uploadImage(event, 'logo')} disabled={uploading !== null} />
            </label>
            <label className={styles.uploadBox}>
              {form.coverImageUrl ? <img src={form.coverImageUrl} alt="Business cover preview" /> : <ImagePlus size={25} />}
              <span>{uploading === 'cover' ? 'Uploading cover…' : 'Upload cover image'}</span>
              <small>PNG, JPG or WebP · up to 5 MB</small>
              <input type="file" accept="image/*" onChange={(event) => void uploadImage(event, 'cover')} disabled={uploading !== null} />
            </label>
            <label className={styles.colorField}>Primary brand colour<input type="color" value={form.primaryColor} onChange={(event) => update('primaryColor', event.target.value)} /><small>Used for workspace accents and branded surfaces.</small></label>
          </div>
        </section>

        <section className={styles.card}>
          <div className={styles.sectionTitle}><Store size={19} /><div><h2>Outlet and preferences</h2><p>Configure your first outlet and regional defaults.</p></div></div>
          <div className={styles.grid}>
            <label>First outlet name<input value={form.outletName} onChange={(event) => update('outletName', event.target.value)} /></label>
            <label>Outlet code<input value={form.outletCode} onChange={(event) => update('outletCode', event.target.value)} /></label>
            <label>Currency<select value={form.currency} onChange={(event) => update('currency', event.target.value)}><option value="NGN">NGN — Nigerian Naira</option><option value="USD" disabled>USD — US Dollar (coming soon)</option><option value="GBP" disabled>GBP — Pound Sterling (coming soon)</option><option value="EUR" disabled>EUR — Euro (coming soon)</option><option value="GHS" disabled>GHS — Ghanaian Cedi (coming soon)</option></select></label>
            <label>Timezone<input value={form.timezone} onChange={(event) => update('timezone', event.target.value)} /></label>
            <label>Tax rate (%)<input type="number" min="0" max="100" step="0.01" value={form.taxRate} onChange={(event) => update('taxRate', event.target.value)} /></label>
            <label>Tax ID (optional)<input value={form.taxId} onChange={(event) => update('taxId', event.target.value)} /></label>
            <label className={styles.wide}>Receipt footer<input value={form.receiptFooter} onChange={(event) => update('receiptFooter', event.target.value)} placeholder="Thank you for shopping with us" /></label>
          </div>
        </section>

        <div className={styles.actions}>
          <p>
            {mode === 'profile'
              ? 'Changes apply across your workspace, receipts and storefront immediately.'
              : 'Your profile and brand can be updated later from your profile page or Business settings.'}
          </p>
          <button type="submit" disabled={saving || uploading !== null}>
            {saving ? 'Saving your business…' : mode === 'profile' ? 'Save business profile' : 'Save and open workspace'} <ArrowRight size={17} />
          </button>
        </div>
      </form>
    </main>
  )
}

export default function BusinessOnboardingPage() {
  return <AuthGuard><BusinessProfileForm mode="onboarding" /></AuthGuard>
}

export function BusinessProfilePage() {
  return <AuthGuard><BusinessProfileForm mode="profile" /></AuthGuard>
}
