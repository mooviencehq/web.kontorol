export interface Tenant {
  id: string
  slug: string
  name: string
  email?: string
  plan?: string
  status?: string
  active?: boolean
  trial?: boolean
  trialEndsAt?: string
  ownerId?: string
  currency?: string
  createdAt?: string
  updatedAt?: string
}

export interface Branch {
  id: string
  tenantId: string
  name: string
  address?: string
  phone?: string
  isDefault?: boolean
}