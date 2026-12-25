'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { LogOut, ShieldAlert } from 'lucide-react'
import { onlineStoreService } from '@/services/online-store.service'
import { getShopperToken, shopperService } from '@/services/shopper.service'
import { ACCOUNT_EVENT, cacheAccount, readSessionAccount, signOut, type CustomerAccount } from './account-store'
import { CustomerAuth } from './customer-auth'
import { CustomerDashboard } from './customer-dashboard'
import './customer-account.css'

export function CustomerAccountPage({ storeSlug }: { storeSlug: string }) {
  const [mounted, setMounted] = useState(false)
  const [account, setAccount] = useState<CustomerAccount | null>(null)
  const [storeName, setStoreName] = useState(storeSlug)

  const refresh = useCallback(() => setAccount(readSessionAccount(storeSlug)), [storeSlug])

  useEffect(() => {
    setMounted(true)
    refresh()
    const onChange = () => refresh()
    window.addEventListener(ACCOUNT_EVENT, onChange)
    window.addEventListener('storage', onChange)

    // Confirm the saved token and load the latest account from the API.
    if (getShopperToken(storeSlug)) {
      shopperService.me(storeSlug).then((account) => {
        cacheAccount(storeSlug, account)
        setAccount(account)
      }).catch(() => {
        signOut(storeSlug)
        setAccount(null)
      })
    }

    return () => {
      window.removeEventListener(ACCOUNT_EVENT, onChange)
      window.removeEventListener('storage', onChange)
    }
  }, [refresh, storeSlug])

  useEffect(() => {
    onlineStoreService.publicConfig(storeSlug)
      .then((config) => { if (config?.storeName) setStoreName(config.storeName) })
      .catch(() => undefined)
  }, [storeSlug])

  if (!mounted) {
    return <main className="ca-auth"><div className="ca-auth-card"><span className="ca-loading">Loading your account…</span></div></main>
  }

  if (!account) {
    return <CustomerAuth storeSlug={storeSlug} storeName={storeName} onSignedIn={refresh} />
  }

  if (account.status === 'blocked') {
    return (
      <main className="ca-auth">
        <div className="ca-auth-card">
          <span className="ca-auth-mark is-warn"><ShieldAlert size={22} /></span>
          <h1>Account blocked</h1>
          <p>This account can no longer place orders at {storeName}. Contact the store for help.</p>
          <button type="button" className="ca-submit" onClick={() => { signOut(storeSlug); refresh() }}>
            <LogOut size={16} /> Sign out
          </button>
          <Link href={`/store/${storeSlug}`} className="ca-auth-back">Back to {storeName}</Link>
        </div>
      </main>
    )
  }

  return <CustomerDashboard key={account.id} storeSlug={storeSlug} account={account} onSessionChange={refresh} />
}
