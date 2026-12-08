export interface OrderItem {
  id?: string
  productId: string
  productName?: string
  quantity: number
  unitPrice: number
  discount?: number
  total?: number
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
  notes?: string
  createdAt?: string
  updatedAt?: string
}

export interface CartItem extends OrderItem {}