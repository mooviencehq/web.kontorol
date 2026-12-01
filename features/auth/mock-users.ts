import type { BusinessRole } from '@/features/business-dashboard/roles'

export type MockAccount =
  | {
      email: string
      password: string
      role: BusinessRole
      tenantSlug: string
    }
  | {
      email: string
      password: string
      role: 'platform_admin'
    }

export const mockOtp = '123456'

export const mockUsers: readonly MockAccount[] = [
  {
    email: 'owner@freshmart.com',
    password: 'FreshMart123!',
    role: 'business_owner',
    tenantSlug: 'freshmart',
  },
  {
    email: 'cashier@freshmart.com',
    password: 'FreshMart123!',
    role: 'cashier',
    tenantSlug: 'freshmart',
  },
  {
    email: 'manager@cornershop.com',
    password: 'CornerShop123!',
    role: 'branch_manager',
    tenantSlug: 'corner-shop',
  },
  {
    email: 'admin@kontorol.com',
    password: 'KontorolAdmin123!',
    role: 'platform_admin',
  },
]
