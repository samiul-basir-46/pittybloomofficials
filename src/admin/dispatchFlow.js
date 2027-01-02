import { appendTrackingHistory, normalizeCourierStatus, safeSteadfastTrackingUrl } from '../shared/utils/steadfastTracking'

// Courier hand-off for an order, split in two phases so a local save problem can never be reported as a courier failure
// and a shipment that already exists is never created twice.
const pendingKey = (orderId) => `pb:pending-shipment:${orderId}`

export const shipmentFields = (result, form, now = new Date(), order = null) => {
  const trackingNumber = String(result.tracking_code)
  const rawTrackingUrl = String(result.consignment?.tracking_link || result.consignment?.tracking_url || result.tracking_link || result.tracking_url || result.public_tracking_url || result.customer_tracking_url || '')
  const trackingUrl = safeSteadfastTrackingUrl(rawTrackingUrl)
  const consignmentId = String(result.consignment_id || '')
  const dispatchDate = String(result.dispatch_date || now.toISOString())
  const courierStatus = normalizeCourierStatus(result.courier_status || result.consignment?.status || 'in_review') || 'in_review'
  const courierInvoice = String(result.courier_invoice || order?.id || '')
  const trackingHistory = Array.isArray(result.tracking_history) && result.tracking_history.length
    ? result.tracking_history
    : appendTrackingHistory(order?.trackingHistory, {
        status: 'Shipped',
        courierStatus,
        eventType: 'dispatch',
        timestamp: dispatchDate,
        source: 'API',
        description: `Dispatched via Steadfast Courier (Consignment #${consignmentId || '—'}${courierInvoice ? `, Invoice ${courierInvoice}` : ''}).`,
      })
  return {
    status: 'Shipped',
    statusUpdatedAt: dispatchDate,
    dispatchDate,
    lastTrackingSyncAt: dispatchDate,
    courierName: 'Steadfast Courier',
    courierInvoice,
    courierStatus,
    courierStatusUpdatedAt: dispatchDate,
    trackingNumber,
    trackingUrl,
    tracking_link: trackingUrl,
    tracking_code: trackingNumber,
    steadfastTrackingCode: trackingNumber,
    consignmentId,
    consignment_id: consignmentId,
    steadfastConsignment: result.consignment ?? null,
    recipientName: form.recipient_name,
    customerPhone: form.recipient_phone,
    shippingAddress: form.recipient_address,
    codAmount: Number(form.cod_amount) || 0,
    ...(String(form.note || '').trim() ? { deliveryNote: String(form.note).trim() } : {}),
    trackingHistory,
  }
}

export const hasShipment = (order) => Boolean(order?.trackingNumber || order?.tracking_code || order?.consignmentId || order?.consignment_id || order?.steadfastConsignment)

// Admin-created manual orders (/admin/orders/new) only — never website Google-login or guest orders.
export const isManualAdminOrder = (order) => Boolean(
  order && (
    order.orderType === 'admin-entry'
    || /^Admin entry\b/i.test(String(order.source || '').trim())
    || /^PB-\d{6}-M\d+$/i.test(String(order.id || '').trim())
  )
)

export const getManualOrderStreetAddress = (order) => {
  if (!order) return ''
  const explicit = String(order.deliveryInfo?.address ?? order.customer?.deliveryAddress ?? '').trim()
  if (explicit) return explicit
  const full = String(order.customer?.address ?? '').trim()
  const city = String(order.deliveryInfo?.city ?? '').trim()
  if (!full) return ''
  if (city && full.toLowerCase() === city.toLowerCase()) return ''
  return full
}

export const hasManualOrderAddress = (order) => Boolean(getManualOrderStreetAddress(order))

export const readPendingShipment = (orderId, storage = globalThis.localStorage) => {
  try { return JSON.parse(storage?.getItem(pendingKey(orderId)) || 'null') } catch { return null }
}
const writePending = (orderId, fields, storage) => { try { storage?.setItem(pendingKey(orderId), JSON.stringify(fields)) } catch { /* storage unavailable */ } }
const clearPending = (orderId, storage) => { try { storage?.removeItem(pendingKey(orderId)) } catch { /* storage unavailable */ } }

const saveWithRetry = async (save, attempts = 2) => {
  let lastError
  for (let i = 0; i < attempts; i += 1) {
    try { return await save() } catch (error) { lastError = error }
  }
  throw lastError
}

// Returns { ok:true, fields } when the order is shipped and saved,
// { ok:false, stage:'courier', message } when Steadfast refused (nothing was created),
// { ok:false, stage:'save', fields, message } when Steadfast created the shipment but the local record could not be written.
export async function dispatchOrder({ order, form, email = '', createConsignment, recordShipment, storage = globalThis.localStorage }) {
  if (hasShipment(order)) return { ok: false, stage: 'duplicate', message: 'This order already has a courier shipment. Open the tracking details instead of dispatching again.' }
  if (isManualAdminOrder(order) && !String(form?.recipient_address ?? '').trim()) {
    return { ok: false, stage: 'validation', message: 'Delivery address is required before dispatching this manual order.' }
  }
  const pending = readPendingShipment(order.id, storage)
  if (pending) return finishSave({ order, fields: pending, recordShipment, storage })
  let result
  try {
    result = await createConsignment({ invoice: order.id, ...form, recipient_email: email })
  } catch (error) {
    return { ok: false, stage: 'courier', message: error instanceof Error ? error.message : 'Steadfast dispatch failed.' }
  }
  if (!result?.tracking_code) return { ok: false, stage: 'courier', message: 'Steadfast accepted the request but returned no tracking code. Check the Steadfast panel for invoice ' + order.id + ' before retrying.' }
  const fields = shipmentFields(result, form, new Date(), order)
  writePending(order.id, fields, storage)
  return finishSave({ order, fields, recordShipment, storage })
}

async function finishSave({ order, fields, recordShipment, storage }) {
  try {
    await saveWithRetry(() => recordShipment(order.id, fields))
  } catch (error) {
    console.error('Shipment created but order record was not updated', order.id, error?.code || error?.message)
    return { ok: false, stage: 'save', fields, message: `Shipment was created at Steadfast (tracking ${fields.trackingNumber}) but the order could not be updated here. Press Dispatch again to save it - no second shipment will be created.` }
  }
  clearPending(order.id, storage)
  return { ok: true, fields }
}
