export interface Product {
  id: string
  tenantId?: string
  branchId?: string
  name: string
  sku?: string
  barcode?: string
  description?: string
  category?: string
  categoryId?: string
  unit?: string
  costPrice?: number
  sellingPrice?: number
  quantity?: number
  stockQty?: number
  isActive?: boolean
  reorderLevel?: number
  reorderPoint?: number
  isOnlineVisible?: boolean
  isOnlinePurchasable?: boolean
  isFeatured?: boolean
  isPrescriptionRequired?: boolean
  imageUrl?: string
  images?: string[]
  attributes?: Record<string, any>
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