import { notFound } from 'next/navigation'
import PlatformAdminDashboard from '@/features/platform-admin/platform-admin-dashboard'
import AuthGuard from '@/components/auth-guard'

const validSections = new Set([
  'overview',
  'tenants',
  'users',
  'subscriptions',
  'analytics',
  'settings',
  'support',
  'audit',
  'system-products',
])

type PlatformAdminPageProps = {
  params: Promise<{ section?: string[] }>
}

export default async function PlatformAdminPage({ params }: PlatformAdminPageProps) {
  const { section: routeSections } = await params
  const section = routeSections?.[0] ?? 'overview'
  if (routeSections && routeSections.length > 1) notFound()
  if (!validSections.has(section)) notFound()

  return (
    <AuthGuard>
      <PlatformAdminDashboard section={section} />
    </AuthGuard>
  )
}