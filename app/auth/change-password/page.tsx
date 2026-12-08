import ChangePasswordPage from '@/features/auth/pages/change-password-page'
import AuthGuard from '@/components/auth-guard'

export default function AuthChangePasswordRoute() {
  return (
    <AuthGuard>
      <ChangePasswordPage />
    </AuthGuard>
  )
}
