import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowRight, Wallet, X } from 'lucide-react'
import Container from './Container'
import { ordersApi } from '../services/contentService'
import { formatPrice } from '../utils/format'
import {
  clearPendingPayment,
  PAYMENT_STATUS,
  paymentSummaryFor,
  PENDING_PAYMENT_EVENT,
  PENDING_PAYMENT_KEY,
  readPendingPayment,
} from '../utils/advancePayment'

// Appears automatically when a customer started paying for an order (e.g. switched to bKash/Nagad/Bank app)
// and returned to the homepage or another page before uploading their payment proof.
export default function PendingPaymentBanner() {
  const { pathname } = useLocation()
  const [pending, setPending] = useState(readPendingPayment)
  const [liveOrder, setLiveOrder] = useState(null)

  useEffect(() => {
    const sync = () => setPending(readPendingPayment())
    const onStorage = (event) => {
      if (!event.key || event.key === PENDING_PAYMENT_KEY) sync()
    }
    window.addEventListener(PENDING_PAYMENT_EVENT, sync)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(PENDING_PAYMENT_EVENT, sync)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const onPaymentPage = pathname === '/advance-payment' || pathname.startsWith('/advance-payment/')
  const onAdminPage = pathname.startsWith('/admin')
  const orderId = pending?.orderId || ''

  useEffect(() => {
    if (!orderId || onPaymentPage || onAdminPage) {
      setLiveOrder(null)
      return undefined
    }
    let active = true
    const unsubscribe = ordersApi.watchPublicById?.(
      orderId,
      (order) => {
        if (!active) return
        if (!order) {
          setLiveOrder(null)
          return
        }
        const summary = paymentSummaryFor(order)
        const alreadySubmitted = order.latestPayment?.status === PAYMENT_STATUS.PENDING
        const done = order.status === 'Cancelled' || summary.remainingDue <= 0 || alreadySubmitted
        if (done) {
          clearPendingPayment(orderId)
          setLiveOrder(null)
          return
        }
        setLiveOrder(order)
      },
      () => {},
    )
    return () => { active = false; unsubscribe?.() }
  }, [orderId, onPaymentPage, onAdminPage])

  if (!pending || onPaymentPage || onAdminPage) return null

  const amountHint = liveOrder
    ? paymentSummaryFor(liveOrder).outstandingAdvance || paymentSummaryFor(liveOrder).remainingDue
    : (pending.paymentType === 'full' ? pending.total : (pending.requiredAdvance || pending.total))

  return (
    <div role="region" aria-label="Pending payment proof" className="border-b border-brand/20 bg-[#FFF5F0]">
      <Container className="flex flex-wrap items-center justify-between gap-2.5 py-2.5 sm:flex-nowrap sm:py-3">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 text-xs leading-5 text-ink sm:text-sm">
          <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
            <Wallet size={16} />
          </span>
          <p className="min-w-0">
            <strong className="font-semibold text-brand">Paid for Order #{pending.orderId}?</strong>{' '}
            <span className="text-ink/75">
              Upload your TrxID &amp; screenshot{amountHint > 0 ? ` (${formatPrice(amountHint)})` : ''} to confirm your payment.
            </span>
          </p>
        </div>
        <div className="flex w-full items-center justify-end gap-2 sm:w-auto sm:shrink-0">
          <Link
            to={`/advance-payment/${encodeURIComponent(pending.orderId)}`}
            state={liveOrder ? { order: liveOrder } : undefined}
            className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand px-3.5 text-xs font-semibold text-white transition hover:opacity-90 sm:flex-none sm:text-sm"
          >
            Submit Payment Proof <ArrowRight size={14} />
          </Link>
          <button
            type="button"
            aria-label="Dismiss payment reminder"
            onClick={() => clearPendingPayment(pending.orderId)}
            className="grid size-9 shrink-0 place-items-center rounded-xl border border-brand/15 bg-white text-ink/60 transition hover:bg-cream hover:text-ink"
          >
            <X size={15} />
          </button>
        </div>
      </Container>
    </div>
  )
}
