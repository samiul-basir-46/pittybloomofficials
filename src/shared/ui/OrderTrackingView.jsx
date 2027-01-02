import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, AlertTriangle, Check, ChevronRight, Clock3, Copy, ExternalLink, MapPin, Package, ShieldCheck, Truck, Wallet } from 'lucide-react'
import InvoiceButton from '../invoice/InvoiceButton'
import { formatPrice } from '../utils/format'
import { itemDisplayQty } from '../utils/orders'
import { hasMagazineItem } from '../utils/orderCategory'
import { PAYMENT_STATUS, paymentSummaryFor } from '../utils/advancePayment'
import {
  buildTrackingTimeline,
  courierStatusMeta,
  safeSteadfastTrackingUrl,
} from '../utils/steadfastTracking'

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
  New: 'bg-[#E0EBDD] text-[#2F5230]',
  Confirmed: 'bg-[#E0EBDD] text-[#2F5230]',
  'In production': 'bg-[#F3E9CF] text-[#6B531A]',
  Shipped: 'bg-[#E1E8EE] text-[#33495C]',
  Delivered: 'bg-[#E0EBDD] text-[#2F5230]',
  Cancelled: 'bg-[#F6E3DF] text-[#8F3A31]',
}

export const ORDER_STATUS_LABEL = {
  New: 'Order confirmed',
  Confirmed: 'Order confirmed',
  'In production': 'Processing',
  Shipped: 'Dispatched',
  Delivered: 'Delivered',
  Cancelled: 'Cancelled',
}

const STAGE_ICON = {
  confirmed: Check,
  processing: Clock3,
  dispatched: Package,
  in_transit: Truck,
  out_for_delivery: MapPin,
  delivered: Check,
}

const SOURCE_STYLE = {
  Webhook: 'bg-sky-50 text-sky-800 border-sky-200',
  API: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Admin: 'bg-[#F4F1EA] text-[#6B665C] border-[#E0DBCE]',
}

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
  const [copiedCode, setCopiedCode] = useState(false)
  useEffect(() => {
    if (!copiedCode) return undefined
    const timer = window.setTimeout(() => setCopiedCode(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copiedCode])

  if (!order) return null

  const copyCode = async (value) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value)
        setCopiedCode(true)
        return
      }
      const el = document.createElement('textarea')
      el.value = value
      el.setAttribute('readonly', '')
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      const ok = document.execCommand('copy')
      el.remove()
      if (ok) setCopiedCode(true)
    } catch {
      // ignore clipboard errors on restricted browsers
    }
  }

  const status = order.status || 'New'
  const cancelled = status === 'Cancelled'
  const trackingNumber = String(order.trackingNumber || order.tracking_code || order.steadfastTrackingCode || '').trim()
  const consignmentId = String(order.consignmentId || order.consignment_id || '').trim()
  const directTrackingUrl = order.trackingUrl || order.tracking_link || order.steadfastConsignment?.tracking_link || order.steadfastConsignment?.tracking_url || ''
  const trackingUrl = safeSteadfastTrackingUrl(directTrackingUrl)
  const courierMeta = courierStatusMeta(order.courierStatus || order.steadfastConsignment?.status)
  const { stages, specialStatus, courierEvents } = buildTrackingTimeline(order)
  const lastCourierUpdate = order.courierStatusUpdatedAt || order.lastTrackingSyncAt || ''
  const estimatedDelivery = String(order.estimatedDelivery || '').trim()

  const recipient = order.customer?.recipient || order.customer?.name || '—'
  const address = order.customer?.address || '—'
  const phone = order.customer?.deliveryPhone || order.customer?.phone || '—'
  const deliveryDate = order.deliveryInfo?.date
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
        <div className="flex flex-wrap items-center gap-2">
          <OrderStatusBadge status={status} />
          {courierMeta && !cancelled && (
            <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${courierMeta.pill}`}>
              <i className={`size-1.5 rounded-full ${courierMeta.dot}`} />
              Courier: {courierMeta.label}
            </span>
          )}
        </div>
      </div>

      <TrackingCard>
        <Label>Order progress</Label>

        {specialStatus && (
          <div role={specialStatus.tone === 'danger' ? 'alert' : 'status'} className={`mb-5 rounded-xl border p-4 ${specialStatus.banner}`}>
            <div className="flex items-start gap-2.5">
              {specialStatus.tone === 'danger' ? <AlertCircle size={18} className="mt-0.5 shrink-0" /> : <AlertTriangle size={18} className="mt-0.5 shrink-0" />}
              <div className="min-w-0">
                <div className="font-semibold">{specialStatus.title}</div>
                <p className="mt-1 text-sm opacity-90">{specialStatus.description}</p>
                {specialStatus.timestamp && dateTimeText(specialStatus.timestamp) && (
                  <p className="mt-1.5 text-xs opacity-75">Updated {dateTimeText(specialStatus.timestamp)}</p>
                )}
                {cancelled && (
                  <p className="mt-2 text-sm">
                    Need help? <a href={helpUrl} target="_blank" rel="noreferrer" className="font-medium underline">Contact us on WhatsApp.</a>
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {!cancelled && (
          <>
            <div className="mb-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[#F6EFEE] px-4 py-3 sm:col-span-2">
                <div className="text-xs text-[#6B665C]">
                  {status === 'Delivered' ? 'Delivered' : estimatedDelivery ? 'Estimated delivery (Steadfast)' : 'Expected delivery'}
                </div>
                <div className="font-serif text-xl sm:text-2xl">
                  {status === 'Delivered' && order.completedAt
                    ? trackingDateText(order.completedAt, { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' })
                    : estimatedDelivery
                      ? trackingDateText(estimatedDelivery, { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' })
                      : deliveryDate
                        ? trackingDateText(deliveryDate, { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' })
                        : 'We’ll confirm your delivery date soon'}
                </div>
                {estimatedDelivery && deliveryDate && status !== 'Delivered' && (
                  <p className="mt-1 text-xs text-[#6B665C]">
                    Requested date: {trackingDateText(deliveryDate, { day: '2-digit', month: 'short', year: 'numeric' })}
                  </p>
                )}
              </div>
            </div>

            <ol className="space-y-0" aria-label="Order tracking timeline">
              {stages.map((stage, index) => {
                const Icon = STAGE_ICON[stage.key] || Clock3
                const hasNextDone = Boolean(stages[index + 1]?.done)
                const isLast = index === stages.length - 1
                const stamp = dateTimeText(stage.timestamp)
                return (
                  <li
                    key={stage.key}
                    className={`relative flex gap-3.5 pb-5 last:pb-0 sm:gap-4 ${!isLast ? 'before:absolute before:left-[15px] before:top-8 before:h-[calc(100%-10px)] before:w-0.5 before:bg-[#E0DBCE]' : ''} ${stage.done && hasNextDone && !isLast ? 'before:!bg-[#532F30]' : ''}`}
                  >
                    <span className={`relative z-10 grid size-8 shrink-0 place-items-center rounded-full text-xs transition-colors ${stage.current ? 'border-[3px] border-[#532F30] bg-[#FDFCF9] text-[#532F30] shadow-[0_0_0_5px_#F1E6E4]' : stage.done ? 'bg-[#532F30] text-white' : 'bg-[#EFEBE1] text-[#6B665C]'}`}>
                      <Icon size={14} strokeWidth={stage.current ? 2.5 : 2} />
                    </span>
                    <div className="min-w-0 flex-1 pt-1">
                      <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                        <div className={`text-sm font-semibold ${stage.current ? 'text-[#532F30]' : stage.done ? 'text-[#2A2824]' : 'text-[#6B665C]'}`}>
                          {stage.title}
                        </div>
                        {stamp && (
                          <span className="text-[11px] tabular-nums text-[#6B665C]">{stamp}</span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[#6B665C]">
                        {stage.current
                          ? 'Current stage'
                          : stage.done
                            ? (stamp ? '' : 'Completed')
                            : stage.key === 'dispatched' && !trackingNumber
                              ? 'Courier details will appear once dispatched'
                              : ''}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ol>
          </>
        )}

        {(trackingNumber || consignmentId) && (
          <div className="mt-6 space-y-3.5 rounded-2xl border border-[#E6E2D8] bg-gradient-to-b from-[#FAF7F2] to-[#F4EFE7] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#532F30]/10 text-[#532F30]">
                  <Truck size={17} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#2A2824]">{order.courierName || 'Steadfast Courier'}</p>
                  <p className="text-xs text-[#6B665C]">Live courier tracking details</p>
                </div>
              </div>
              {courierMeta && (
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${courierMeta.pill}`}>
                  <span className={`size-1.5 rounded-full ${courierMeta.dot} ${['in_review', 'pending', 'hold'].includes(courierMeta.key) ? 'animate-pulse' : ''}`} />
                  {courierMeta.label}
                </span>
              )}
            </div>

            <dl className="grid grid-cols-1 gap-2.5 text-xs min-[420px]:grid-cols-2">
              {trackingNumber && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E6E2D8] bg-white px-3.5 py-2.5 min-[420px]:col-span-2">
                  <div className="min-w-0">
                    <dt className="text-[11px] font-medium text-[#6B665C]">Tracking code</dt>
                    <dd className="mt-0.5 break-all font-mono text-sm font-semibold text-[#2A2824]">{trackingNumber}</dd>
                  </div>
                  <button
                    type="button"
                    aria-label="Copy tracking code"
                    onClick={() => copyCode(trackingNumber)}
                    className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition ${
                      copiedCode
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-[#E6E2D8] bg-[#FAF7F2] text-[#532F30] hover:bg-[#EFEBE1]'
                    }`}
                  >
                    {copiedCode ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
                  </button>
                </div>
              )}
              {consignmentId && (
                <div className="rounded-xl border border-[#E6E2D8] bg-white px-3.5 py-2.5">
                  <dt className="text-[11px] font-medium text-[#6B665C]">Consignment ID</dt>
                  <dd className="mt-0.5 break-all font-mono text-sm font-semibold text-[#2A2824]">{consignmentId}</dd>
                </div>
              )}
              {order.dispatchDate && dateTimeText(order.dispatchDate) && (
                <div className="rounded-xl border border-[#E6E2D8] bg-white px-3.5 py-2.5">
                  <dt className="text-[11px] font-medium text-[#6B665C]">Dispatched</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[#2A2824]">{dateTimeText(order.dispatchDate)}</dd>
                </div>
              )}
              {lastCourierUpdate && dateTimeText(lastCourierUpdate) && (
                <div className="rounded-xl border border-[#E6E2D8] bg-white px-3.5 py-2.5 min-[420px]:col-span-2">
                  <dt className="text-[11px] font-medium text-[#6B665C]">Last courier update</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-[#2A2824]">{dateTimeText(lastCourierUpdate)}</dd>
                </div>
              )}
            </dl>

            {order.courierMessage && !specialStatus && (
              <p className="rounded-xl border border-[#E6E2D8] border-l-2 border-l-[#532F30] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#2A2824]">
                {order.courierMessage}
              </p>
            )}

            <a
              href={trackingUrl || 'https://steadfast.com.bd/tracking'}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#532F30] px-4 text-sm font-semibold text-white transition hover:bg-[#432526] sm:w-auto"
            >
              {trackingUrl ? 'Track parcel' : 'Open Steadfast tracking'} <ExternalLink size={14} />
            </a>
          </div>
        )}

        {courierEvents.length > 0 && (
          <div className="mt-6 border-t border-dashed border-[#E0DBCE] pt-5">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-[.08em] text-[#6B665C]">Verified tracking updates</h3>
            <ul className="relative space-y-2.5 pl-4 before:absolute before:bottom-3 before:left-[5px] before:top-3 before:w-px before:bg-[#E0DBCE]">
              {courierEvents.slice(0, 12).map((event, idx) => (
                <li key={`${event.timestamp}-${event.source}-${idx}`} className="relative">
                  <span aria-hidden="true" className={`absolute -left-4 top-3.5 size-2.5 rounded-full border-2 border-[#FDFCF9] ${event.source === 'Webhook' ? 'bg-sky-500' : event.source === 'API' ? 'bg-indigo-500' : 'bg-[#532F30]'}`} />
                  <div className="rounded-xl border border-[#ECE8DE] bg-white px-3.5 py-2.5 text-xs">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className="break-words font-medium text-[#2A2824]">{event.description || event.status || 'Status update'}</span>
                        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${SOURCE_STYLE[event.source] || SOURCE_STYLE.Admin}`}>
                          {event.source}
                        </span>
                      </div>
                      {event.timestamp && dateTimeText(event.timestamp) && (
                        <span className="shrink-0 text-[11px] tabular-nums text-[#6B665C]">{dateTimeText(event.timestamp)}</span>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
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
            <span className="shrink-0 text-sm font-semibold">× {itemDisplayQty(item)}</span>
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
