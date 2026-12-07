import PlatformAdminDashboard from '@/features/platform-admin/platform-admin-dashboard'
import AuthGuard from '@/components/auth-guard'

export default function PlatformAdminPage() {
  return (
    <AuthGuard>
      <PlatformAdminDashboard />
    </AuthGuard>
  )
}