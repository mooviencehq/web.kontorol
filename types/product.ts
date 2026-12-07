export interface Product {
  id: string
  tenantId?: string
  name: string
  sku?: string
  barcode?: string
  description?: string
  category?: string
  unit?: string
  costPrice?: number
  sellingPrice?: number
  quantity?: number
  reorderLevel?: number
  imageUrl?: string
  active?: boolean
  createdAt?: string
  updatedAt?: string
}

export interface StockMovement {
  id: string
  productId: string
  type: 'in' | 'out' | 'transfer' | 'adjust' | 'damaged' | 'expired'
  quantity: number
  reason?: string
  branchId?: string
  createdAt?: string
}