// Shared Steadfast Courier status mapping, URL validation, and verified 7-stage timeline builder.
// Used by both the Cloudflare Worker (webhook/dispatch/status sync) and the React storefront/admin UI.

export const MAX_TRACKING_HISTORY = 60
export const MAX_WEBHOOK_KEYS = 100

export const COURIER_STATUS_META = {
  in_review: {
    label: 'In Review',
    tone: 'info',
    pill: 'bg-sky-50 text-sky-800 border-sky-200',
    dot: 'bg-sky-500',
    banner: 'bg-sky-50/90 border-sky-200 text-sky-900',
    description: 'Parcel created at Steadfast and waiting for courier pickup/review.',
  },
  pending: {
    label: 'Pending',
    tone: 'info',
    pill: 'bg-[#E1E8EE] text-[#33495C] border-[#C9D6E2]',
    dot: 'bg-[#4F7491]',
    banner: 'bg-[#EEF3F7] border-[#D3DEE8] text-[#33495C]',
    description: 'Parcel is with Steadfast Courier and not yet delivered.',
  },
  hold: {
    label: 'On Hold',
    tone: 'warn',
    pill: 'bg-amber-50 text-amber-900 border-amber-200',
    dot: 'bg-amber-500',
    banner: 'bg-amber-50/90 border-amber-200 text-amber-950',
    description: 'Steadfast has placed this parcel on hold. Check courier updates or contact Steadfast.',
  },
  delivered_approval_pending: {
    label: 'Delivered (Pending Approval)',
    tone: 'success',
    pill: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dot: 'bg-emerald-500',
    banner: 'bg-emerald-50/85 border-emerald-200 text-emerald-900',
    description: 'Steadfast marked the parcel delivered and is waiting for final approval.',
  },
  delivered: {
    label: 'Delivered',
    tone: 'success',
    pill: 'bg-[#E0EBDD] text-[#2F5230] border-[#C6DBC0]',
    dot: 'bg-[#2F5230]',
    banner: 'bg-[#EBF3E8] border-[#C6DBC0] text-[#2F5230]',
    description: 'Delivered successfully by Steadfast Courier.',
  },
  partial_delivered_approval_pending: {
    label: 'Partial Delivered (Pending)',
    tone: 'warn',
    pill: 'bg-amber-50 text-amber-900 border-amber-200',
    dot: 'bg-amber-500',
    banner: 'bg-amber-50/90 border-amber-200 text-amber-950',
    description: 'Partially delivered — pending final approval at Steadfast. Please review before completing.',
  },
  partial_delivered: {
    label: 'Partial Delivered',
    tone: 'warn',
    pill: 'bg-amber-50 text-amber-900 border-amber-300',
    dot: 'bg-amber-600',
    banner: 'bg-amber-50/95 border-amber-300 text-amber-950',
    description: 'Only part of this parcel was delivered. Verify collected amount before marking Delivered.',
  },
  cancelled_approval_pending: {
    label: 'Cancelled (Pending Approval)',
    tone: 'danger',
    pill: 'bg-rose-50 text-rose-800 border-rose-200',
    dot: 'bg-rose-500',
    banner: 'bg-rose-50/90 border-rose-200 text-rose-900',
    description: 'Delivery cancellation is pending approval at Steadfast.',
  },
  cancelled: {
    label: 'Cancelled by Courier',
    tone: 'danger',
    pill: 'bg-[#F6E3DF] text-[#8F3A31] border-[#EBC7C0]',
    dot: 'bg-[#B34337]',
    banner: 'bg-[#FCF1EF] border-[#F1D5D0] text-[#8F3A31]',
    description: 'Steadfast marked this parcel cancelled. Check return status and any advance payment before cancelling the order.',
  },
  return_requested: {
    label: 'Return Requested',
    tone: 'warn',
    pill: 'bg-orange-50 text-orange-900 border-orange-200',
    dot: 'bg-orange-500',
    banner: 'bg-orange-50/90 border-orange-200 text-orange-950',
    description: 'A return request was raised for this parcel at Steadfast.',
  },
  returned: {
    label: 'Returned',
    tone: 'danger',
    pill: 'bg-[#F6E3DF] text-[#8F3A31] border-[#EBC7C0]',
    dot: 'bg-[#B34337]',
    banner: 'bg-[#FCF1EF] border-[#F1D5D0] text-[#8F3A31]',
    description: 'Parcel return was accepted/confirmed.',
  },
  unknown_approval_pending: {
    label: 'Unknown (Pending)',
    tone: 'neutral',
    pill: 'bg-stone-100 text-stone-700 border-stone-200',
    dot: 'bg-stone-500',
    banner: 'bg-stone-100/90 border-stone-200 text-stone-800',
    description: 'Steadfast reported an unknown status awaiting review.',
  },
  unknown: {
    label: 'Unknown',
    tone: 'neutral',
    pill: 'bg-stone-100 text-stone-700 border-stone-200',
    dot: 'bg-stone-500',
    banner: 'bg-stone-100/90 border-stone-200 text-stone-800',
    description: 'Steadfast returned an unrecognized status. Refresh later or check the Steadfast panel.',
  },
}

export function normalizeCourierStatus(raw) {
  const clean = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .slice(0, 60)
  return clean || ''
}

export function formatCourierStatusLabel(raw) {
  const key = normalizeCourierStatus(raw)
  if (!key) return ''
  if (COURIER_STATUS_META[key]) return COURIER_STATUS_META[key].label
  return key.replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase())
}

export function courierStatusMeta(raw) {
  const key = normalizeCourierStatus(raw)
  if (!key) return null
  if (COURIER_STATUS_META[key]) return { key, ...COURIER_STATUS_META[key] }
  return {
    key,
    label: formatCourierStatusLabel(key),
    tone: 'neutral',
    pill: 'bg-stone-100 text-stone-700 border-stone-200',
    dot: 'bg-stone-500',
    banner: 'bg-stone-100/90 border-stone-200 text-stone-800',
    description: `Latest status reported by Steadfast: ${formatCourierStatusLabel(key)}.`,
  }
}

export function safeSteadfastTrackingUrl(value) {
  try {
    const url = new URL(String(value || '').trim())
    if (url.protocol === 'https:' && ['steadfast.com.bd', 'www.steadfast.com.bd'].includes(url.hostname)) {
      return url.toString()
    }
  } catch {
    // ignore malformed URLs
  }
  return ''
}

// Parse Steadfast timestamps like "2025-03-02 12:45:30" (Asia/Dhaka UTC+6) or ISO strings.
// Returns '' when missing/invalid so the UI never fabricates a timestamp.
export function parseSteadfastTimestamp(value) {
  const text = String(value ?? '').trim()
  if (!text) return ''
  const sqlMatch = text.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.\d+)?$/)
  if (sqlMatch) {
    const parsed = new Date(`${sqlMatch[1]}T${sqlMatch[2]}+06:00`)
    return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString()
  }
  const parsed = new Date(text)
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString()
}

// Maps Steadfast courier statuses onto PittyBloom's existing order statuses without corrupting RevenuePage.
// Only final `delivered` promotes the main order to `Delivered` (with completedAt).
// `partial_delivered`, `hold`, `cancelled`, and `return_*` keep the order as `Shipped` with an alert courier badge
// so admins verify returns, partial payments, and advances before closing the order.
export function mapCourierStatusToOrder(currentOrderStatus, rawCourierStatus) {
  const current = String(currentOrderStatus || 'New')
  const courierStatus = normalizeCourierStatus(rawCourierStatus)

  if (!courierStatus) {
    return { orderStatus: current, courierStatus: '', shouldSetCompletedAt: false, isAlert: false, alertType: null }
  }

  // Never silently revert an order that is already finalized locally.
  if (current === 'Delivered') {
    return { orderStatus: 'Delivered', courierStatus, shouldSetCompletedAt: false, isAlert: ['partial_delivered', 'cancelled', 'returned'].includes(courierStatus), alertType: ['partial_delivered', 'cancelled', 'returned'].includes(courierStatus) ? courierStatus : null }
  }

  if (current === 'Cancelled') {
    return { orderStatus: 'Cancelled', courierStatus, shouldSetCompletedAt: false, isAlert: false, alertType: null }
  }

  if (courierStatus === 'delivered') {
    return { orderStatus: 'Delivered', courierStatus, shouldSetCompletedAt: true, isAlert: false, alertType: null }
  }

  if (['partial_delivered', 'partial_delivered_approval_pending'].includes(courierStatus)) {
    return { orderStatus: 'Shipped', courierStatus, shouldSetCompletedAt: false, isAlert: true, alertType: 'partial_delivered' }
  }

  if (courierStatus === 'hold') {
    return { orderStatus: 'Shipped', courierStatus, shouldSetCompletedAt: false, isAlert: true, alertType: 'hold' }
  }

  if (['cancelled', 'cancelled_approval_pending'].includes(courierStatus)) {
    return { orderStatus: 'Shipped', courierStatus, shouldSetCompletedAt: false, isAlert: true, alertType: 'cancelled' }
  }

  if (['return_requested', 'returned'].includes(courierStatus)) {
    return { orderStatus: 'Shipped', courierStatus, shouldSetCompletedAt: false, isAlert: true, alertType: courierStatus }
  }

  if (courierStatus === 'delivered_approval_pending') {
    return { orderStatus: 'Shipped', courierStatus, shouldSetCompletedAt: false, isAlert: false, alertType: null }
  }

  if (['in_review', 'pending'].includes(courierStatus)) {
    return { orderStatus: 'Shipped', courierStatus, shouldSetCompletedAt: false, isAlert: false, alertType: null }
  }

  return { orderStatus: current, courierStatus, shouldSetCompletedAt: false, isAlert: courierStatus === 'unknown', alertType: courierStatus === 'unknown' ? 'unknown' : null }
}

// Strict keyword matcher for Steadfast `tracking_update` free-text messages.
// Returns null whenever the message is ambiguous so we never fabricate a transit stage.
export function classifyTrackingMessageStage(message) {
  const text = String(message ?? '').trim()
  if (!text) return null
  if (/delivered successfully|has been delivered|parcel delivered/i.test(text)) return 'delivered'
  if (/out for delivery|assigned to (?:a )?rider|delivery man.*assigned|rider.*on the way|sent.*for delivery|handed.*(?:to )?rider/i.test(text)) return 'out_for_delivery'
  if (/in transit|sent to .*(?:hub|warehouse|sorting)|arrived at|received at|left .*(?:hub|warehouse)|dispatched to|picked up|forwarded to|sorting center/i.test(text)) return 'in_transit'
  if (/\bon hold\b|\bheld\b|hold for|reschedul|postponed/i.test(text)) return 'hold'
  if (/\breturned?\b/i.test(text)) return 'returned'
  if (/\bcancel(?:led|ed)?\b/i.test(text)) return 'cancelled'
  return null
}

export function normalizeTrackingEntry(entry = {}) {
  return {
    status: String(entry.status || '').trim().slice(0, 60),
    ...(entry.courierStatus ? { courierStatus: normalizeCourierStatus(entry.courierStatus) } : {}),
    ...(entry.stage ? { stage: String(entry.stage).trim().slice(0, 40) } : {}),
    ...(entry.eventType ? { eventType: String(entry.eventType).trim().slice(0, 40) } : {}),
    timestamp: parseSteadfastTimestamp(entry.timestamp) || '',
    source: ['Webhook', 'API', 'Admin'].includes(entry.source) ? entry.source : 'Admin',
    description: String(entry.description || '').trim().slice(0, 300),
  }
}

export function appendTrackingHistory(existing, incoming, maxEntries = MAX_TRACKING_HISTORY) {
  const list = Array.isArray(existing) ? existing.filter((item) => item && typeof item === 'object').map(normalizeTrackingEntry) : []
  const next = normalizeTrackingEntry(incoming)
  if (!next.status && !next.courierStatus && !next.description) return list.slice(-maxEntries)

  const duplicate = list.some((item) =>
    item.source === next.source
    && item.status === next.status
    && (item.courierStatus || '') === (next.courierStatus || '')
    && item.description === next.description
    && item.timestamp === next.timestamp,
  )
  if (duplicate) return list.slice(-maxEntries)

  return [...list, next].slice(-maxEntries)
}

export function appendWebhookKey(existing, key, maxKeys = MAX_WEBHOOK_KEYS) {
  const cleanKey = String(key || '').trim().slice(0, 160)
  const list = Array.isArray(existing) ? existing.filter((entry) => typeof entry === 'string' && entry.trim()) : []
  if (!cleanKey || list.includes(cleanKey)) return list.slice(-maxKeys)
  return [...list, cleanKey].slice(-maxKeys)
}

export function buildTrackingTimeline(order) {
  if (!order) return { stages: [], specialStatus: null, courierEvents: [] }

  const orderStatus = String(order.status || 'New')
  const courierStatus = normalizeCourierStatus(order.courierStatus || order.steadfastConsignment?.status)
  const hasDispatch = Boolean(
    orderStatus === 'Shipped'
    || orderStatus === 'Delivered'
    || order.trackingNumber
    || order.tracking_code
    || order.consignmentId
    || order.consignment_id
    || order.dispatchDate,
  )

  const history = (Array.isArray(order.trackingHistory) ? order.trackingHistory : [])
    .filter((entry) => entry && typeof entry === 'object')
    .map((entry) => ({
      ...entry,
      timestamp: parseSteadfastTimestamp(entry.timestamp) || '',
      courierStatus: normalizeCourierStatus(entry.courierStatus),
      stage: entry.stage || classifyTrackingMessageStage(entry.description),
    }))

  const firstTimestamp = (predicate) => {
    const matches = history.filter((entry) => entry.timestamp && predicate(entry))
    if (!matches.length) return ''
    return matches.sort((a, b) => a.timestamp.localeCompare(b.timestamp))[0].timestamp
  }

  const confirmedAt = firstTimestamp((e) => e.status === 'Confirmed')
  const processingAt = firstTimestamp((e) => e.status === 'In production')
    || (orderStatus === 'In production' ? parseSteadfastTimestamp(order.statusUpdatedAt) : '')
  const dispatchedAt = parseSteadfastTimestamp(order.dispatchDate)
    || firstTimestamp((e) => e.status === 'Shipped' || e.eventType === 'dispatch')
    || (orderStatus === 'Shipped' && !order.courierStatusUpdatedAt ? parseSteadfastTimestamp(order.statusUpdatedAt) : '')
  // Steadfast's webhook/status API only ever reports courier status as one of in_review, pending, delivered,
  // partial_delivered, cancelled or unknown — it never tells us "in transit" or "out for delivery" by name. A free-text
  // tracking_message happens to say so sometimes (matched above), but most parcels never get one. So once Steadfast
  // itself reports `pending` ("with the courier, not yet delivered"), treat that as "In Transit" too — otherwise the
  // tracker gets stuck on "Dispatched" for the whole trip even though the parcel is genuinely moving.
  const pendingSince = courierStatus === 'pending' ? parseSteadfastTimestamp(order.courierStatusUpdatedAt || order.lastTrackingSyncAt) : ''
  const inTransitAt = firstTimestamp((e) => e.stage === 'in_transit' || e.courierStatus === 'pending') || pendingSince
  const outForDeliveryAt = firstTimestamp((e) => e.stage === 'out_for_delivery')
  const deliveredAt = parseSteadfastTimestamp(order.completedAt)
    || firstTimestamp((e) => e.status === 'Delivered' || e.courierStatus === 'delivered' || e.stage === 'delivered')

  const isDelivered = orderStatus === 'Delivered' || courierStatus === 'delivered'
  const isLocallyCancelled = orderStatus === 'Cancelled'
  const reachedOutForDelivery = isDelivered || Boolean(outForDeliveryAt)
  const reachedInTransit = reachedOutForDelivery || Boolean(inTransitAt)
  const reachedDispatched = hasDispatch || reachedInTransit
  const reachedProcessing = reachedDispatched || orderStatus === 'In production' || Boolean(processingAt)
  const reachedConfirmed = reachedProcessing || orderStatus === 'Confirmed' || Boolean(confirmedAt)

  let currentKey = 'placed'
  if (isDelivered) currentKey = 'delivered'
  else if (reachedOutForDelivery) currentKey = 'out_for_delivery'
  else if (reachedInTransit) currentKey = 'in_transit'
  else if (reachedDispatched) currentKey = 'dispatched'
  else if (reachedProcessing) currentKey = 'processing'
  else if (reachedConfirmed) currentKey = 'confirmed'

  const stageSpecs = [
    { key: 'placed', title: 'Order Placed', done: true, timestamp: parseSteadfastTimestamp(order.createdAt) },
    { key: 'confirmed', title: 'Order Confirmed', done: reachedConfirmed, timestamp: confirmedAt },
    { key: 'processing', title: 'Processing', done: reachedProcessing, timestamp: processingAt },
    { key: 'dispatched', title: 'Dispatched', done: reachedDispatched, timestamp: dispatchedAt },
    { key: 'in_transit', title: 'In Transit', done: reachedInTransit, timestamp: inTransitAt },
    { key: 'out_for_delivery', title: 'Out for Delivery', done: reachedOutForDelivery, timestamp: outForDeliveryAt },
    { key: 'delivered', title: 'Delivered', done: isDelivered, timestamp: deliveredAt },
  ]

  const stages = stageSpecs.map((stage) => ({
    ...stage,
    current: !isLocallyCancelled && stage.key === currentKey && !['cancelled', 'returned'].includes(courierStatus),
  }))

  let specialStatus = null
  if (isLocallyCancelled) {
    specialStatus = {
      type: 'cancelled',
      title: 'This order was cancelled',
      tone: 'danger',
      banner: 'border-[#F1D5D0] bg-[#FCF1EF] text-[#8F3A31]',
      description: 'If you have any questions about this order, please contact us on WhatsApp.',
      timestamp: parseSteadfastTimestamp(order.statusUpdatedAt),
    }
  } else if (['cancelled', 'cancelled_approval_pending', 'returned', 'return_requested', 'partial_delivered', 'partial_delivered_approval_pending', 'hold', 'delivered_approval_pending', 'unknown', 'unknown_approval_pending'].includes(courierStatus)) {
    const meta = courierStatusMeta(courierStatus)
    specialStatus = {
      type: courierStatus,
      title: meta.label,
      tone: meta.tone,
      banner: meta.banner,
      description: order.courierMessage || meta.description,
      timestamp: parseSteadfastTimestamp(order.courierStatusUpdatedAt || order.lastTrackingSyncAt),
    }
  }

  const courierEvents = [...history].sort((a, b) => {
    if (a.timestamp && b.timestamp) return b.timestamp.localeCompare(a.timestamp)
    if (a.timestamp) return -1
    if (b.timestamp) return 1
    return 0
  })

  return { stages, specialStatus, courierEvents }
}
