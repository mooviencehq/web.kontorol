export interface FinanceTransaction {
  id: string
  type?: string
  reference?: string
  description?: string
  date?: string
  account?: string
  amount?: number
  createdAt?: string
  updatedAt?: string
}