import DashboardView from '@/features/business-dashboard/components/dashboard-view'
import AuthGuard from '@/components/auth-guard'
import { DashboardShellSkeleton } from '@/features/business-dashboard/components/dashboard-skeleton'

type WorkspaceDashboardPageProps = {
  params: Promise<{ tenantSlug: string; section?: string[] }>
  searchParams: Promise<{ branch?: string | string[] }>
}

function getTenantName(slug: string) {
  return slug
    .split(/[-_]/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

export default async function WorkspaceDashboardPage({
  params,
  searchParams,
}: WorkspaceDashboardPageProps) {
  const [{ tenantSlug, section: routeSections }, { branch: branchParam }] = await Promise.all([
    params,
    searchParams,
  ])
  const branchValue = Array.isArray(branchParam) ? branchParam[0] : branchParam

  const section = routeSections?.[0] ?? 'overview'
  const basePath = `/workspace/${encodeURIComponent(tenantSlug)}/dashboard`
  const selectedBranch = branchValue || ''

  return (
    <AuthGuard fallback={<DashboardShellSkeleton variant={section === 'overview' ? 'overview' : 'module'} />}>
      <DashboardView
        basePath={basePath}
        section={section}
        selectedBranch={selectedBranch}
        tenantSlug={tenantSlug}
        tenantName={getTenantName(tenantSlug)}
      />
    </AuthGuard>
  )
}
