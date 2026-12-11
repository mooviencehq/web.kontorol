import { NextRequest, NextResponse } from 'next/server'

const platformHosts = new Set([
  'localhost',
  'www.kontorol.com',
  'kontorol.com',
  'app.kontorol.com',
  'api.kontorol.com',
])

export function proxy(request: NextRequest) {
  const hostname = (request.headers.get('host') || '')
    .toLowerCase()
    .split(':')[0]
    .replace(/\.$/, '')

  if (
    request.nextUrl.pathname === '/' &&
    hostname.endsWith('.app.kontorol.com') &&
    hostname !== 'app.kontorol.com'
  ) {
    const slug = hostname.slice(0, -'.app.kontorol.com'.length)
    return NextResponse.rewrite(new URL(`/store/${encodeURIComponent(slug)}`, request.url))
  }

  if (
    request.nextUrl.pathname === '/' &&
    hostname &&
    !platformHosts.has(hostname) &&
    !hostname.endsWith('.localhost') &&
    !hostname.endsWith('.vercel.app')
  ) {
    return NextResponse.rewrite(new URL(`/store/${encodeURIComponent(hostname)}`, request.url))
  }

  return NextResponse.next()
}
