'use client'

/**
 * Session cache and local wishlist for storefront shopper accounts.
 *
 * Accounts, profile, and orders live in the API (`/shopper/...`). This module
 * only keeps the token, a cached copy of the account for instant renders, and
 * the wishlist of the current browser.
 */

import {
  SHOPPER_EVENT, cacheShopper, getShopperToken, readCachedShopper, setShopperToken,
  type ShopperAccount, type ShopperOrder,
} from '@/services/shopper.service'

export const ACCOUNT_EVENT = SHOPPER_EVENT
export type CustomerAccount = ShopperAccount
export type CustomerOrder = ShopperOrder

/** The signed-in account, or null when there is no token or no cached copy. */
export function readSessionAccount(storeSlug: string): CustomerAccount | null {
  if (!getShopperToken(storeSlug)) return null
  return readCachedShopper(storeSlug)
}

export function saveSession(storeSlug: string, token: string, account: CustomerAccount) {
  setShopperToken(storeSlug, token)
  cacheShopper(storeSlug, account)
}

export function signOut(storeSlug: string) {
  setShopperToken(storeSlug, null)
  cacheShopper(storeSlug, null)
}

export function cacheAccount(storeSlug: string, account: CustomerAccount | null) {
  cacheShopper(storeSlug, account)
}

export function wishlistKey(storeSlug: string) {
  return `kontorol.wishlist.${storeSlug}`
}

export function readWishlist(storeSlug: string): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(wishlistKey(storeSlug))
    const list = raw ? JSON.parse(raw) : []
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function writeWishlist(storeSlug: string, ids: string[]) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(wishlistKey(storeSlug), JSON.stringify(ids))
  } catch {
    /* storage full or blocked */
  }
}
