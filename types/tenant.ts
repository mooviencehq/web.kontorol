export interface Tenant {
  id: string
  slug: string
  name: string
  legalName?: string
  description?: string
  email?: string
  phone?: string
  logoUrl?: string
  coverImageUrl?: string
  plan?: string
  status?: string
  active?: boolean
  trial?: boolean
  trialEndsAt?: string
  subscriptionEndsAt?: string
  ownerId?: string
  currency?: string
  branding?: Record<string, any>
  createdAt?: string
  updatedAt?: string
}

export interface Branch {
  id: string
  tenantId: string
  name: string
  code?: string
  address?: string
  city?: string
  state?: string
  country?: string
  postalCode?: string
  phone?: string
  email?: string
  active?: boolean
  isPrimary?: boolean
  /** Legacy alias used by some payloads. */
  isDefault?: boolean
  fulfilmentOutlet?: boolean
  timezone?: string
  createdAt?: string
  updatedAt?: string
}

export interface PlanLimits {
  branches: number | null
  users: number | null
}

export interface PlanDefinition {
  name: string
  description: string
  price: number | null
  cycleDays: number
  limits: PlanLimits
  features: string[]
}

export interface PlanOverview {
  current: {
    name: string
    description: string
    price: number | null
    cycleDays: number
  }
  subscription: {
    status: string
    active: boolean
    trial: boolean
    trialEndsAt: string | null
    subscriptionEndsAt: string | null
  }
  usage: { branches: number; users: number }
  limits: PlanLimits
  catalogue: PlanDefinition[]
}
