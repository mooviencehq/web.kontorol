import { NextRequest, NextResponse } from 'next/server'

const platformHosts = new Set([
  'localhost',
  '127.0.0.1',
  'www.kontorol.com',
  'kontorol.com',
  'app.kontorol.com',
  'api.kontorol.com',
])

// Hosts whose first label is a store slug: <slug>.app.kontorol.com, <slug>.localhost,
// plus NEXT_PUBLIC_STORE_ROOT_DOMAIN when a different storefront domain is used.
const storeRoots = Array.from(new Set(
  ['app.kontorol.com', 'localhost', process.env.NEXT_PUBLIC_STORE_ROOT_DOMAIN]
    .filter((root): root is string => Boolean(root))
    .map((root) => root.toLowerCase()),
))

const reservedSubdomains = new Set(['www', 'app', 'api', 'admin'])

export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname !== '/') return NextResponse.next()

  const hostname = (request.headers.get('host') || '')
    .toLowerCase()
    .split(':')[0]
    .replace(/\.$/, '')
  if (!hostname || platformHosts.has(hostname) || hostname.endsWith('.vercel.app')) return NextResponse.next()

  for (const root of storeRoots) {
    if (hostname === root || !hostname.endsWith(`.${root}`)) continue
    const slug = hostname.slice(0, -(root.length + 1))
    if (!slug || slug.includes('.') || reservedSubdomains.has(slug)) return NextResponse.next()
    return NextResponse.rewrite(new URL(`/store/${encodeURIComponent(slug)}`, request.url))
  }

  // Anything else is a merchant's own (verified) domain; the API resolves it.
  return NextResponse.rewrite(new URL(`/store/${encodeURIComponent(hostname)}`, request.url))
}
