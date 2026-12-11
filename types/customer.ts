export interface Customer {
  id: string
  tenantId?: string
  firstName?: string
  lastName?: string
  name?: string
  email?: string
  phone?: string
  address?: string
  group?: string
  loyaltyPoints?: number
  balance?: number
  totalPurchases?: number
  outstandingBalance?: number
  status?: string
  createdAt?: string
  updatedAt?: string
}