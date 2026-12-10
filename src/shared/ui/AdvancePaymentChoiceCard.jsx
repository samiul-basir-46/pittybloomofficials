import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { advancePaymentsApi } from '../services/advancePaymentService'
import { formatPrice } from '../utils/format'
import { clearPendingPayment, rememberPaymentOrder, requiredAdvanceFor, resolveAdvancePaymentSettings, savePendingPayment } from '../utils/advancePayment'

// Shared Pay Now / Pay Later card used on both Guest (/order-form) and Google Login
// (Magazine wizard & Cart checkout) order confirmation screens.
export default function AdvancePaymentChoiceCard({ order, className = '' }) {
  const navigate = useNavigate()
  const { user } = useAuth() ?? {}
  const { settings } = useSettings() ?? {}
  const paymentConfig = resolveAdvancePaymentSettings(settings)
  const methodNames = [
    ...paymentConfig.enabledMethods.map((m) => m.name),
    ...(paymentConfig.bankPaymentActive ? ['Bank'] : []),
  ]
  const methodSummary = methodNames.join(' / ')
  const [payLaterChosen, setPayLaterChosen] = useState(false)
  const [savingPayLater, setSavingPayLater] = useState(false)
  const busyRef = useRef(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  useEffect(() => {
    setPayLaterChosen(false)
    if (order?.id) rememberPaymentOrder(order.id)
  }, [order?.id])

  if (!order?.id) return null
  const requiredAdvance = requiredAdvanceFor(order)
  if (requiredAdvance <= 0) return null

  const total = Math.max(0, Math.round(Number(order.total) || 0))
  const isGoogleCustomer = Boolean(user && (!order.ownerUid || order.ownerUid === user.uid))
  const trackPath = isGoogleCustomer
    ? `/account?order=${encodeURIComponent(order.id)}`
    : `/track-order?id=${encodeURIComponent(order.id)}`
  const trackLabel = isGoogleCustomer ? 'My Orders' : 'Track Order'

  const goPayNow = () => {
    if (busyRef.current) return
    savePendingPayment({ orderId: order.id, requiredAdvance, total })
    navigate(`/advance-payment/${encodeURIComponent(order.id)}`, { state: { order } })
  }

  const choosePayLater = async () => {
    if (busyRef.current) return
    busyRef.current = true
    setSavingPayLater(true)
    try {
      await advancePaymentsApi.markPayLater(order.id)
      clearPendingPayment(order.id)
    } catch { /* keep order placed cleanly */ }
    finally {
      busyRef.current = false
      if (mountedRef.current) {
        setSavingPayLater(false)
        setPayLaterChosen(true)
      }
    }
  }

  return (
    <div className={`rounded-2xl border border-brand/25 bg-[#FFFAF8] p-4 text-left sm:p-5 ${className}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-brand">Payment Options</p>
        <span className="text-xs font-medium text-ink/65">
          30% Advance: <strong className="text-brand">{formatPrice(requiredAdvance)}</strong> · Full: <strong className="text-ink">{formatPrice(total)}</strong>
        </span>
      </div>
      <p className="mt-1 text-xs leading-5 text-ink/60">
        Pay now via {methodSummary}{paymentConfig.allowPayLater ? ' or pay later.' : '.'}
      </p>

      {payLaterChosen ? (
        <div role="status" className="mt-4 rounded-xl border border-sand bg-white p-3.5 text-sm text-ink/80">
          <p className="font-semibold text-ink">Pay Later selected — your order is placed</p>
          <p className="mt-1 text-xs leading-5 text-ink/65">
            Your advance remains <strong>{formatPrice(0)}</strong> until verified. Pay anytime from{' '}
            <Link to={trackPath} className="font-semibold text-brand underline">{trackLabel}</Link>{' '}
            with Order ID <strong>#{order.id}</strong>.
          </p>
          <button
            type="button"
            onClick={goPayNow}
            className="mt-3 inline-flex min-h-9 items-center rounded-lg border border-brand/30 px-3 text-xs font-semibold text-brand hover:bg-cream"
          >
            Pay Now instead
          </button>
        </div>
      ) : (
        <div className={`mt-4 grid gap-2.5 ${paymentConfig.allowPayLater ? 'sm:grid-cols-2' : ''}`}>
          <button
            type="button"
            disabled={savingPayLater}
            onClick={goPayNow}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
          >
            Pay Now
          </button>
          {paymentConfig.allowPayLater && (
            <button
              type="button"
              disabled={savingPayLater}
              onClick={choosePayLater}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-sand bg-white px-5 text-sm font-semibold text-ink transition hover:bg-cream disabled:opacity-60"
            >
              {savingPayLater ? 'Saving…' : 'Pay Later'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
