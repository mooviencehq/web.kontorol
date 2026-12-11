export interface OrderItem {
  id?: string
  productId: string
  productName?: string
  quantity: number
  unitPrice: number
  discount?: number
  total?: number
  sku?: string
}

export interface OrderItemInput {
  productId?: string
  sku?: string
  quantity: number
  unitPrice?: number
  discount?: number
}

export interface Order {
  id: string
  tenantId?: string
  branchId?: string
  orderNumber?: string
  customerId?: string
  customerName?: string
  channel?: string
  items: OrderItem[]
  subtotal?: number
  tax?: number
  discount?: number
  total: number
  status?: string
  paymentStatus?: string
  paymentMethod?: string
  paymentReference?: string
  deliveryFee?: number
  notes?: string
  createdAt?: string
  updatedAt?: string
}

export interface CartItem extends OrderItem {}