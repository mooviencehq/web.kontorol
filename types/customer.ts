export interface Customer {
  id: string
  tenantId?: string
  firstName?: string
  lastName?: string
  name?: string
  email?: string
  phone?: string
  address?: string
  totalPurchases?: number
  outstandingBalance?: number
  createdAt?: string
  updatedAt?: string
}