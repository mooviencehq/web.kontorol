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
  customerId?: string
  customerName?: string
  items: OrderItem[]
  subtotal?: number
  tax?: number
  discount?: number
  total: number
  status?: 'pending' | 'completed' | 'cancelled' | 'refunded'
  paymentMethod?: string
  createdAt?: string
  updatedAt?: string
}

export interface CartItem extends OrderItem {}