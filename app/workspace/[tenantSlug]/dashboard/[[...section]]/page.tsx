import { notFound, redirect } from 'next/navigation'
import DashboardView from '@/features/business-dashboard/components/dashboard-view'
import {
  canAccessSection,
  defaultSectionByRole,
  demoWorkspaces,
  getWorkspaceBranches,
  isBusinessRole,
  type BusinessRole,
} from '@/features/business-dashboard/roles'

type WorkspaceDashboardPageProps = {
  params: Promise<{ tenantSlug: string; section?: string[] }>
  searchParams: Promise<{ role?: string | string[]; branch?: string | string[] }>
}

function getTenantName(slug: string) {
  const demoWorkspace = demoWorkspaces.find((workspace) => workspace.slug === slug)
  if (demoWorkspace) return demoWorkspace.name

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
  const [{ tenantSlug, section: routeSections }, { role: roleParam, branch: branchParam }] = await Promise.all([
    params,
    searchParams,
  ])
  const roleValue = Array.isArray(roleParam) ? roleParam[0] : roleParam
  const branchValue = Array.isArray(branchParam) ? branchParam[0] : branchParam

  if (roleValue && !isBusinessRole(roleValue)) notFound()

  let role: BusinessRole = 'business_owner'
  if (roleValue) {
    if (!isBusinessRole(roleValue)) notFound()
    role = roleValue
  }
  const section = routeSections?.[0] ?? defaultSectionByRole[role]
  const basePath = `/workspace/${encodeURIComponent(tenantSlug)}/dashboard`
  const branches = getWorkspaceBranches(tenantSlug)
  const selectedBranch = branchValue && branches.includes(branchValue) ? branchValue : branches[0]

  if (!canAccessSection(role, section)) {
    redirect(`${basePath}/${defaultSectionByRole[role]}?role=${role}&branch=${encodeURIComponent(selectedBranch)}`)
  }

  return (
    <DashboardView
      basePath={basePath}
      role={role}
      section={section}
      selectedBranch={selectedBranch}
      tenantSlug={tenantSlug}
      tenantName={getTenantName(tenantSlug)}
    />
  )
}
