import { Link } from 'react-router-dom'
import { AlertCircle, Check, ChevronRight, Clock3, ExternalLink, Package, ShieldCheck, Truck, Wallet } from 'lucide-react'
import InvoiceButton from '../invoice/InvoiceButton'
import { formatPrice } from '../utils/format'
import { hasMagazineItem } from '../utils/orderCategory'
import { PAYMENT_STATUS, paymentSummaryFor } from '../utils/advancePayment'

export const trackingDateText = (value, options = { day: '2-digit', month: 'short', year: 'numeric' }) => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('en-GB', options)
}

const dateTimeText = (value) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export const ORDER_STATUS_STYLE = {
  New: 'bg-[#F3E9CF] text-[#6B531A]',
  Confirmed: 'bg-[#F3E9CF] text-[#6B531A]',
  'In production': 'bg-[#F3E9CF] text-[#6B531A]',
  Shipped: 'bg-[#E1E8EE] text-[#33495C]',
  Delivered: 'bg-[#E0EBDD] text-[#2F5230]',
  Cancelled: 'bg-[#F6E3DF] text-[#8F3A31]',
}

export const ORDER_STATUS_LABEL = {
  New: 'Order received',
  Confirmed: 'Confirmed',
  'In production': 'Preparing',
  Shipped: 'Dispatched',
  Delivered: 'Delivered',
  Cancelled: 'Cancelled',
}

const STAGES = [
  { title: 'Order placed', statuses: ['New', 'Confirmed', 'In production', 'Shipped', 'Delivered'] },
  { title: 'Preparing your order', statuses: ['Confirmed', 'In production', 'Shipped', 'Delivered'] },
  { title: 'Dispatched', statuses: ['Shipped', 'Delivered'] },
  { title: 'Delivered', statuses: ['Delivered'] },
]

export function TrackingCard({ children, className = '' }) {
  return <section className={`rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9] p-5 sm:p-6 ${className}`}>{children}</section>
}

function Label({ children }) {
  return <h2 className="mb-3 text-xs font-semibold uppercase tracking-[.08em] text-[#6B665C]">{children}</h2>
}

export function OrderStatusBadge({ status }) {
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${ORDER_STATUS_STYLE[status] || 'bg-[#EFEBE1] text-[#4A463E]'}`}>
      <i className="size-1.5 rounded-full bg-current opacity-70" />
      {ORDER_STATUS_LABEL[status] || status || 'Pending'}
    </span>
  )
}

export default function OrderTrackingView({ order, helpUrl, breadcrumbLabel = 'My orders' }) {
  if (!order) return null

  const status = order.status || 'New'
  const cancelled = status === 'Cancelled'
  const trackingNumber = order.trackingNumber || order.tracking_code || order.steadfastTrackingCode
  const directTrackingUrl = order.trackingUrl || order.tracking_link || order.steadfastConsignment?.tracking_link || order.steadfastConsignment?.tracking_url || ''
  const trackingUrl = /^https:\/\/(www\.)?steadfast\.com\.bd\//i.test(directTrackingUrl) ? directTrackingUrl : ''
  const recipient = order.customer?.recipient || order.customer?.name || '—'
  const address = order.customer?.address || '—'
  const phone = order.customer?.deliveryPhone || order.customer?.phone || '—'
  const deliveryDate = order.deliveryInfo?.date
  const statusAt = order.statusUpdatedAt || order.createdAt
  const items = Array.isArray(order.items) ? order.items : []
  const itemsSubtotal = (Number(order.magazineTotal) || 0) + (Number(order.addonTotal) || 0) + (Number(order.otherTotal) || 0)
  const payment = paymentSummaryFor(order)
  const latestPayment = order.latestPayment ?? null
  const paymentNotice = order.paymentNotification ?? null
  const showAdvanceSection = payment.requiredAdvance > 0 || Boolean(latestPayment) || payment.verifiedAdvance > 0
  const canSubmitAdvance = payment.outstandingAdvance > 0 && latestPayment?.status !== PAYMENT_STATUS.PENDING && !cancelled
  const paymentNote = payment.verifiedAdvance > 0
    ? `Verified advance: ${formatPrice(payment.verifiedAdvance)} · Due on delivery: ${formatPrice(payment.remainingDue)}`
    : hasMagazineItem(order)
      ? '30% advance required · balance on delivery'
      : 'Cash on delivery'

  return (
    <div className="flex flex-col gap-5 text-[#2A2824]">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1 text-xs text-[#6B665C]">{breadcrumbLabel} <ChevronRight className="inline" size={13} /> #{order.id}</div>
          <h1 className="break-words font-serif text-[28px] font-medium leading-tight tracking-[-.01em] sm:text-[34px]">Order #{order.id}</h1>
          <p className="mt-1 text-sm text-[#6B665C]">Placed {trackingDateText(order.createdAt)}</p>
        </div>
        <OrderStatusBadge status={status} />
      </div>

      <TrackingCard>
        <Label>Order progress</Label>
        {cancelled ? (
          <div className="rounded-xl border border-[#F1D5D0] bg-[#FCF1EF] p-4">
            <div className="font-medium text-[#8F3A31]">This order was cancelled</div>
            <p className="mt-1 text-sm text-[#6B665C]">
              If you need help, <a href={helpUrl} target="_blank" rel="noreferrer" className="font-medium text-[#532F30] underline">contact us on WhatsApp.</a>
            </p>
          </div>
        ) : (
          <>
            <div className="mb-5 rounded-xl bg-[#F6EFEE] px-4 py-3">
              <div className="text-xs text-[#6B665C]">{status === 'Delivered' ? 'Delivered' : 'Expected delivery'}</div>
              <div className="font-serif text-xl sm:text-2xl">
                {deliveryDate ? trackingDateText(deliveryDate, { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' }) : 'We’ll confirm your delivery date soon'}
              </div>
            </div>
            <ol className="space-y-0">
              {STAGES.map((stage, index) => {
                const done = stage.statuses.includes(status)
                const current = index === 0 ? status === 'New' : (stage.statuses.includes(status) && !STAGES[index + 1]?.statuses.includes(status))
                const Icon = index === 0 ? Check : index === 2 ? Truck : index === 3 ? Package : Clock3
                return (
                  <li key={stage.title} className={`relative flex gap-4 pb-5 last:pb-0 ${index < STAGES.length - 1 ? 'before:absolute before:left-[13px] before:top-7 before:h-[calc(100%-8px)] before:w-0.5 before:bg-[#E0DBCE]' : ''} ${done && index < 3 ? 'before:!bg-[#532F30]' : ''}`}>
                    <span className={`relative z-10 grid size-7 shrink-0 place-items-center rounded-full text-xs ${current ? 'border-[3px] border-[#532F30] bg-[#FDFCF9] text-[#532F30] shadow-[0_0_0_4px_#F1E6E4]' : done ? 'bg-[#532F30] text-white' : 'bg-[#EFEBE1] text-[#6B665C]'}`}>
                      <Icon size={14} strokeWidth={current ? 2.5 : 2} />
                    </span>
                    <div className="min-w-0 pt-0.5">
                      <div className={`text-sm font-medium ${current ? 'text-[#532F30]' : ''}`}>{stage.title}</div>
                      <div className="text-xs text-[#6B665C]">
                        {current
                          ? `${dateTimeText(statusAt)} · In progress`
                          : done
                            ? (index === 0 ? dateTimeText(order.createdAt) : 'Complete')
                            : index === 2 && !trackingNumber
                              ? 'Courier and tracking details will appear here'
                              : ''}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ol>
            {trackingNumber && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6E2D8] bg-[#F4F1EA] p-4">
                <div>
                  <p className="text-xs text-[#6B665C]">{order.courierName || 'Steadfast'} tracking</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#2A2824]">{trackingNumber}</p>
                  {trackingUrl ? (
                    <p className="mt-0.5 text-xs text-[#6B665C]">Open the direct tracking link to follow your parcel.</p>
                  ) : (
                    <p className="mt-0.5 text-xs text-[#6B665C]">The direct tracking link will appear here when Steadfast provides it.</p>
                  )}
                </div>
                {trackingUrl && (
                  <a href={trackingUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#D9D4C7] bg-[#FDFCF9] px-3 text-sm font-medium hover:bg-white">
                    Track parcel <ExternalLink size={14} />
                  </a>
                )}
              </div>
            )}
          </>
        )}
      </TrackingCard>

      <TrackingCard>
        <Label>Items in this order</Label>
        {items.map((item, index) => (
          <div key={`${item.id}-${index}`} className={`flex justify-between gap-3 py-3 ${index < items.length - 1 ? 'border-b border-dashed border-[#E0DBCE]' : ''}`}>
            <div className="min-w-0">
              <div className="font-medium">
                {item.name}
                {item.optionLabel && <span className="ml-1.5 inline-block rounded-full bg-[#EFEBE1] px-2.5 py-0.5 text-xs font-normal text-[#4A463E]">{item.optionLabel}</span>}
              </div>
              {item.note && <p className="mt-1 text-sm text-[#6B665C]">{item.note}</p>}
            </div>
            <span className="shrink-0 text-sm font-medium">× {item.qty}</span>
          </div>
        ))}
        {!items.length && <p className="text-sm text-[#6B665C]">No item details available.</p>}
      </TrackingCard>

      <div className="grid gap-5 sm:grid-cols-2">
        <TrackingCard>
          <Label>Delivery</Label>
          <div className="space-y-3 text-sm">
            <div><div className="text-xs text-[#6B665C]">Recipient</div><div className="font-medium">{recipient}</div></div>
            <div><div className="text-xs text-[#6B665C]">Address</div><div className="font-medium">{address}</div></div>
            <div><div className="text-xs text-[#6B665C]">Phone</div><a className="font-medium underline decoration-[#D9D4C7] underline-offset-2" href={`tel:${phone}`}>{phone}</a></div>
            {order.deliveryInfo?.locationLabel && (
              <div><div className="text-xs text-[#6B665C]">Delivery area</div><div className="font-medium">{order.deliveryInfo.locationLabel}{order.deliveryInfo.city ? ` · ${order.deliveryInfo.city}` : ''}</div></div>
            )}
          </div>
        </TrackingCard>

        <TrackingCard>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-[.08em] text-[#6B665C]">Payment</h2>
            {showAdvanceSection && (
              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${payment.meta.pill}`}>
                {payment.meta.label}
              </span>
            )}
          </div>
          <div className="space-y-2 text-sm">
            {order.deliveryInfo && (
              <div className="flex justify-between gap-3 border-b border-dashed border-[#E0DBCE] py-2">
                <span className="text-[#6B665C]">Items</span>
                <span>{formatPrice(itemsSubtotal)}</span>
              </div>
            )}
            {order.deliveryInfo && (
              <div className="flex justify-between gap-3 border-b border-dashed border-[#E0DBCE] py-2">
                <span className="text-[#6B665C]">Delivery charge</span>
                <span>{formatPrice(order.deliveryCharge || 0)}</span>
              </div>
            )}
            {!!order.rushCharge && (
              <div className="flex justify-between gap-3 border-b border-dashed border-[#E0DBCE] py-2">
                <span className="text-[#6B665C]">Rush delivery</span>
                <span>{formatPrice(order.rushCharge)}</span>
              </div>
            )}
            <div className="flex justify-between gap-3 pt-2 font-semibold">
              <span>Total</span>
              <span className="font-serif text-xl">{formatPrice(payment.total)}</span>
            </div>
            {showAdvanceSection && (
              <>
                {payment.requiredAdvance > 0 && (
                  <div className="flex justify-between gap-3 text-xs text-[#6B665C]">
                    <span>Required 30% advance</span>
                    <span className="font-medium text-[#2A2824]">{formatPrice(payment.requiredAdvance)}</span>
                  </div>
                )}
                <div className="flex justify-between gap-3 text-xs text-[#6B665C]">
                  <span>Verified advance paid</span>
                  <span className="font-semibold text-[#265828]">{formatPrice(payment.verifiedAdvance)}</span>
                </div>
                <div className="flex justify-between gap-3 border-t border-dashed border-[#E0DBCE] pt-2 text-sm font-semibold">
                  <span>Remaining due</span>
                  <span>{formatPrice(payment.remainingDue)}</span>
                </div>
              </>
            )}
            <p className="pt-1 text-xs text-[#6B665C]">{paymentNote}</p>

            {payment.status === PAYMENT_STATUS.VERIFIED && (
              <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs leading-5 text-emerald-900">
                <p className="flex items-center gap-1.5 font-semibold"><ShieldCheck size={15} className="shrink-0" /> Payment verified</p>
                <p className="mt-1">
                  {paymentNotice?.type === 'verified'
                    ? paymentNotice.message
                    : `Your advance payment of ${formatPrice(payment.verifiedAdvance)} has been verified.`}
                </p>
              </div>
            )}

            {latestPayment?.status === PAYMENT_STATUS.PENDING && (
              <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50/85 p-3 text-xs leading-5 text-amber-950">
                <p className="flex items-center gap-1.5 font-semibold"><Clock3 size={15} className="shrink-0" /> Pending verification</p>
                <p className="mt-1">
                  Submitted {formatPrice(latestPayment.submittedAmount)} via <strong>{latestPayment.method}</strong> (TrxID: <span className="font-mono font-semibold">{latestPayment.trxId}</span>). We will review and update your status within 24 hours.
                </p>
              </div>
            )}

            {latestPayment?.status === PAYMENT_STATUS.REJECTED && (
              <div role="alert" className="mt-2 rounded-xl border border-red-200 bg-red-50/85 p-3 text-xs leading-5 text-red-900">
                <p className="flex items-center gap-1.5 font-semibold"><AlertCircle size={15} className="shrink-0" /> Payment rejected</p>
                {latestPayment.rejectionReason && (
                  <p className="mt-1"><strong>Reason:</strong> {latestPayment.rejectionReason}</p>
                )}
                <p className="mt-1">No amount was added to your order. Please submit corrected payment details.</p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {canSubmitAdvance && (
                <Link
                  to={`/advance-payment/${encodeURIComponent(order.id)}`}
                  state={{ order }}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#532F30] px-4 text-sm font-semibold text-white transition hover:bg-[#432526]"
                >
                  <Wallet size={16} />
                  {latestPayment?.status === PAYMENT_STATUS.REJECTED
                    ? 'Resubmit payment proof'
                    : `Pay / Submit Proof (${formatPrice(payment.outstandingAdvance)})`}
                </Link>
              )}
              <InvoiceButton order={order} />
            </div>
          </div>
        </TrackingCard>
      </div>

      <a href={helpUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-11 self-start items-center rounded-xl bg-[#532F30] px-5 text-sm font-medium text-white transition-colors hover:bg-[#432526]">
        Need help? Chat on WhatsApp
      </a>
    </div>
  )
}
