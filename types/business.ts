export interface Business {
  id: string
  name: string
  slug?: string
  email?: string
  plan?: string
  status?: string
  active?: boolean
  ownerId?: string
  createdAt?: string
  updatedAt?: string
}