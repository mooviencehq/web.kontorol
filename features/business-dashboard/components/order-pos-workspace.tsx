'use client'

import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { CheckCircle2, ChevronRight, RefreshCw, ShoppingBag, X } from 'lucide-react'
import { orderService } from '@/services/order.service'
import type { Order } from '@/types'

type OrderPosWorkspaceProps = {
  branchId?: string
  branchName?: string
  canRecord: boolean
}

type PaymentMethod = 'cash' | 'bank_transfer' | 'card'

function errorMessage(error: unknown): string {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: { data?: { message?: string | string[] } } }).response
    const message = response?.data?.message
    if (Array.isArray(message)) return message.join(', ')
    if (message) return message
  }
  return error instanceof Error ? error.message : 'The POS request failed.'
}

function formatMoney(value: number | string | undefined): string {
  const amount = Number(value || 0)
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN' }).format(amount)
}

/**
 * Checkout for orders created elsewhere (Orders module, online store, reps).
 * It lives inside the POS as a queue button + dialog. When an order is created,
 * the app redirects here with ?checkout=<orderId> and the dialog opens straight
 * away with that order selected, so the cashier can take payment immediately.
 */
export default function OrderPosWorkspace({ branchId, branchName, canRecord }: OrderPosWorkspaceProps) {
  const [orders, setOrders] = useState<Order[]>([])
  const [selectedOrderId, setSelectedOrderId] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash')
  const [paymentReference, setPaymentReference] = useState('')
  const [confirmedPayment, setConfirmedPayment] = useState(false)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [pendingCheckoutId, setPendingCheckoutId] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isCheckingOut, setIsCheckingOut] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const selectedOrder = useMemo(
    () => orders.find((order) => order.id === selectedOrderId),
    [orders, selectedOrderId],
  )

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('checkout')
    if (id) {
      setPendingCheckoutId(id)
      setIsDialogOpen(true)
    }
  }, [])

  // Once orders are loaded, select the order we were redirected for.
  useEffect(() => {
    if (!pendingCheckoutId || isLoading) return
    const found = orders.find((order) => order.id === pendingCheckoutId)
    if (found) {
      setSelectedOrderId(found.id)
      setPendingCheckoutId('')
      return
    }
    let active = true
    orderService.get(pendingCheckoutId)
      .then((order) => {
        if (!active || !order) return
        const status = String((order as any).paymentStatus || '').toLowerCase()
        if (status === 'paid') {
          setNotice(`Order ${order.orderNumber || order.id} is already paid.`)
          setIsDialogOpen(false)
        } else {
          setOrders((current) => (current.some((o) => o.id === order.id) ? current : [order, ...current]))
          setSelectedOrderId(order.id)
        }
      })
      .catch(() => { if (active) setError('The new order could not be loaded for checkout. Choose it from the list.') })
      .finally(() => { if (active) setPendingCheckoutId('') })
    return () => { active = false }
  }, [isLoading, orders, pendingCheckoutId])

  function clearCheckoutParam() {
    const url = new URL(window.location.href)
    if (!url.searchParams.has('checkout')) return
    url.searchParams.delete('checkout')
    window.history.replaceState(window.history.state, '', url.toString())
  }

  function closeDialog() {
    setIsDialogOpen(false)
    clearCheckoutParam()
  }

  async function loadOrders() {
    if (!branchId) {
      setOrders([])
      setIsLoading(false)
      setError('Select an outlet before loading POS orders.')
      return
    }
    setIsLoading(true)
    setError('')
    try {
      setOrders(await orderService.posEligible(branchId))
    } catch (loadError) {
      setOrders([])
      setError(errorMessage(loadError))
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    setSelectedOrderId('')
    setPaymentMethod('cash')
    setConfirmedPayment(false)
    setPaymentReference('')
    setNotice('')
    if (!branchId) {
      setOrders([])
      setIsLoading(false)
      setError('Select an outlet before loading POS orders.')
      return () => { active = false }
    }
    setIsLoading(true)
    setError('')
    orderService.posEligible(branchId)
      .then((result) => {
        if (active) setOrders(result)
      })
      .catch((loadError: unknown) => {
        if (active) {
          setOrders([])
          setError(errorMessage(loadError))
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => { active = false }
  }, [branchId])

  function resetCheckout() {
    setSelectedOrderId('')
    setPaymentMethod('cash')
    setPaymentReference('')
    setConfirmedPayment(false)
  }

  async function handleCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!branchId || !selectedOrder || !confirmedPayment || isCheckingOut) return
    setIsCheckingOut(true)
    setError('')
    setNotice('')
    try {
      await orderService.checkoutPosOrder(selectedOrder.id, branchId, {
        paymentMethod,
        confirmedPayment: true,
        ...(paymentReference.trim() ? { paymentReference: paymentReference.trim() } : {}),
      })
      setNotice(`Order ${selectedOrder.orderNumber || selectedOrder.id} checked out. Inventory and finance were updated.`)
      resetCheckout()
      closeDialog()
      await loadOrders()
    } catch (checkoutError) {
      setError(errorMessage(checkoutError))
    } finally {
      setIsCheckingOut(false)
    }
  }

  const canSubmit = Boolean(
    canRecord
      && selectedOrder
      && confirmedPayment
      && !isCheckingOut
      && (paymentMethod !== 'bank_transfer' || paymentReference.trim()),
  )

  return (
    <section className="order-pos-queue" aria-label="Orders awaiting payment">
      <div className="order-pos-queue-text">
        <ShoppingBag size={18} />
        <div>
          <strong>{isLoading ? 'Checking orders…' : `${orders.length} order${orders.length === 1 ? '' : 's'} awaiting payment`}</strong>
          <span>Orders created in the Orders module or online open here for checkout at {branchName || 'this outlet'}.</span>
        </div>
      </div>
      <button className="outline-button" type="button" disabled={!canRecord} onClick={() => { setIsDialogOpen(true); setNotice(''); void loadOrders() }}>
        Check out an order <ChevronRight size={15} />
      </button>
      {notice && <p className="order-pos-notice" role="status"><CheckCircle2 size={16} />{notice}</p>}
      {error && !isDialogOpen && <p className="module-error" role="alert">{error}</p>}

      {isDialogOpen && (
        <div className="modal-backdrop order-pos-backdrop" role="presentation">
          <section className="action-dialog dialog-md order-pos-dialog" role="dialog" aria-modal="true" aria-labelledby="order-pos-title">
            <button
              className="dialog-close"
              type="button"
              aria-label="Close order selector"
              onClick={closeDialog}
              disabled={isCheckingOut}
            >
              <X size={18} />
            </button>
            <div className="dialog-icon"><ShoppingBag size={19} /></div>
            <h2 id="order-pos-title">Order checkout</h2>
            <p>Take payment for an unpaid order at {branchName || 'this outlet'}. Stock and sales update together.</p>

            <form onSubmit={handleCheckout} className="order-pos-form">
              <label className="order-pos-field">
                <span>Order</span>
                <select
                  value={selectedOrderId}
                  onChange={(event) => {
                    setSelectedOrderId(event.target.value)
                    setConfirmedPayment(false)
                    setPaymentReference('')
                    setNotice('')
                  }}
                  disabled={isLoading || isCheckingOut || !orders.length}
                  required
                >
                  <option value="">{isLoading ? 'Loading orders…' : 'Choose an order'}</option>
                  {orders.map((order) => (
                    <option key={order.id} value={order.id}>
                      {order.orderNumber || order.id} · {order.customerName || 'Walk-in'} · {formatMoney(order.total)}
                    </option>
                  ))}
                </select>
              </label>
              {!isLoading && !orders.length && (
                <p className="order-pos-empty" role="status">No unpaid orders with item lines are available for this outlet.</p>
              )}

              {selectedOrder && (
                <div className="order-pos-selected">
                  <span>{selectedOrder.channel || 'Order'}</span>
                  <strong>{selectedOrder.customerName || 'Walk-in customer'}</strong>
                  <b>{formatMoney(selectedOrder.total)}</b>
                </div>
              )}

              <label className="order-pos-field">
                <span>Payment method</span>
                <select
                  value={paymentMethod}
                  onChange={(event) => {
                    setPaymentMethod(event.target.value as PaymentMethod)
                    setConfirmedPayment(false)
                    setPaymentReference('')
                  }}
                  disabled={!selectedOrder || isCheckingOut}
                >
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank transfer</option>
                  <option value="card">Card</option>
                </select>
              </label>

              {paymentMethod === 'bank_transfer' && (
                <label className="order-pos-field">
                  <span>Transfer reference</span>
                  <input
                    value={paymentReference}
                    onChange={(event) => setPaymentReference(event.target.value)}
                    disabled={!selectedOrder || isCheckingOut}
                    required
                  />
                </label>
              )}

              <label className="order-pos-confirm">
                <input
                  type="checkbox"
                  checked={confirmedPayment}
                  onChange={(event) => setConfirmedPayment(event.target.checked)}
                  disabled={!selectedOrder || isCheckingOut}
                />
                <span>I confirm that the customer’s payment has been received.</span>
              </label>

              {error && <p className="module-error" role="alert">{error}</p>}

              <div className="dialog-actions order-pos-actions">
                <button className="outline-button" type="button" onClick={() => void loadOrders()} disabled={isLoading || isCheckingOut}>
                  <RefreshCw size={13} className={isLoading ? 'order-pos-spinning' : ''} /> Refresh
                </button>
                <button className="primary-button" type="submit" disabled={!canSubmit}>
                  {isCheckingOut ? 'Checking out…' : 'Confirm payment and check out'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}
