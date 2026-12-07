export interface PurchaseOrder {
  id: string
  reference?: string
  supplier?: string
  outlet?: string
  items?: string
  total?: number
  status?: string
  createdAt?: string
  updatedAt?: string
}