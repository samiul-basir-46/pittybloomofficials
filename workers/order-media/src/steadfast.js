import { decodeFields, docsBase, encodeFields, json } from './guestOrders.js'
import {
  appendTrackingHistory,
  appendWebhookKey,
  classifyTrackingMessageStage,
  formatCourierStatusLabel,
  mapCourierStatusToOrder,
  normalizeCourierStatus,
  parseSteadfastTimestamp,
  safeSteadfastTrackingUrl,
} from '../../../src/shared/utils/steadfastTracking.js'

const STEADFAST_API_BASE = 'https://portal.packzy.com/api/v1'
const DISPATCH_LOCK_TTL_MS = 2 * 60 * 1000
const COURIER_TIMEOUT_MS = 8000
const FIRESTORE_TIMEOUT_MS = 2500

const CONSIGNMENT_FIELD_LABELS = {
  cus_address: 'Delivery address', cus_name: 'Recipient name', cus_phone: 'Recipient phone',
  cod_amount: 'COD amount', note: 'Note', recipient_address: 'Delivery address', recipient_name: 'Recipient name', recipient_phone: 'Recipient phone',
}

const textEncoder = new TextEncoder()

function constantTimeEqual(aBytes, bBytes) {
  if (!aBytes || !bBytes || aBytes.length !== bBytes.length) return false
  let diff = 0
  for (let i = 0; i < aBytes.length; i += 1) {
    diff |= aBytes[i] ^ bBytes[i]
  }
  return diff === 0
}

function toHex(buffer) {
  return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function computeHmacHex(secret, rawBody) {
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(String(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const data = typeof rawBody === 'string'
    ? textEncoder.encode(rawBody)
    : ArrayBuffer.isView(rawBody)
      ? rawBody
      : new Uint8Array(rawBody)
  const signature = await crypto.subtle.sign('HMAC', key, data)
  return toHex(signature)
}

async function computeSha256Hex(value) {
  const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(String(value)))
  return toHex(digest)
}

async function fetchWithTimeout(url, init = {}, timeoutMs = COURIER_TIMEOUT_MS) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

function hasExistingShipment(order) {
  return Boolean(
    order?.trackingNumber
    || order?.tracking_code
    || order?.consignmentId
    || order?.consignment_id
    || order?.steadfastConsignment,
  )
}

function cleanOrderId(value) {
  const clean = String(value ?? '').trim().replace(/^#+/, '')
  if (!clean || clean.includes('/') || clean.length > 80) return ''
  return clean
}

function safeLockKey(invoice) {
  return `steadfast-locks/${String(invoice || '').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80)}`
}

async function readOrderById(project, orderId, timeoutMs = FIRESTORE_TIMEOUT_MS) {
  const clean = cleanOrderId(orderId)
  if (!clean || !project) return null
  const url = `${docsBase(project)}/orders/${encodeURIComponent(clean)}`
  const res = await fetchWithTimeout(url, {}, timeoutMs)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Could not load order ${clean} (HTTP ${res.status}).`)
  const doc = await res.json()
  const data = decodeFields(doc.fields ?? {})
  return { id: data.id || clean, data, url }
}

async function queryOrderByField(project, fieldPath, value, valueType = 'stringValue', timeoutMs = FIRESTORE_TIMEOUT_MS) {
  const body = {
    structuredQuery: {
      from: [{ collectionId: 'orders' }],
      where: {
        fieldFilter: {
          field: { fieldPath },
          op: 'EQUAL',
          value: valueType === 'integerValue' ? { integerValue: String(value) } : { stringValue: String(value) },
        },
      },
      limit: 1,
    },
  }
  const res = await fetchWithTimeout(`${docsBase(project)}:runQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }, timeoutMs)
  if (!res.ok) return null
  const rows = await res.json().catch(() => [])
  const match = Array.isArray(rows) ? rows.find((row) => row?.document?.name) : null
  if (!match) return null
  const data = decodeFields(match.document.fields ?? {})
  const docId = String(match.document.name).split('/').pop()
  return { id: data.id || docId, data, url: `${docsBase(project)}/orders/${encodeURIComponent(docId)}` }
}

async function findOrderForWebhook(project, invoice, consignmentId) {
  const cleanInv = cleanOrderId(invoice)
  if (cleanInv) {
    const direct = await readOrderById(project, cleanInv)
    if (direct) return direct
    // Fallback if invoice case differs from Firestore doc ID.
    if (cleanInv.toUpperCase() !== cleanInv) {
      const upper = await readOrderById(project, cleanInv.toUpperCase())
      if (upper) return upper
    }
  }
  const cidText = String(consignmentId ?? '').trim()
  if (cidText) {
    const byString = await queryOrderByField(project, 'consignmentId', cidText, 'stringValue')
    if (byString) return byString
    const bySnake = await queryOrderByField(project, 'consignment_id', cidText, 'stringValue')
    if (bySnake) return bySnake
    if (/^\d+$/.test(cidText)) {
      const byInt = await queryOrderByField(project, 'consignment_id', cidText, 'integerValue')
      if (byInt) return byInt
    }
  }
  return null
}

async function patchOrderFields(project, orderId, fields, timeoutMs = FIRESTORE_TIMEOUT_MS) {
  const entries = Object.entries(fields).filter(([, value]) => value !== undefined)
  if (!entries.length) return
  const cleanFields = Object.fromEntries(entries)
  const maskParams = Object.keys(cleanFields).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&')
  const url = `${docsBase(project)}/orders/${encodeURIComponent(orderId)}?${maskParams}`
  const res = await fetchWithTimeout(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: encodeFields(cleanFields) }),
  }, timeoutMs)
  if (!res.ok) {
    const detail = await res.text().catch(() => '')
    throw new Error(`Could not update order ${orderId} (HTTP ${res.status}): ${detail.slice(0, 160)}`)
  }
}

async function writeWebhookLog(env, record) {
  if (!env?.MEDIA_BUCKET?.put) return
  try {
    const now = new Date()
    const day = now.toISOString().slice(0, 10)
    const stamp = now.toISOString().replace(/[:.]/g, '-')
    const rand = [...crypto.getRandomValues(new Uint8Array(3))].map((b) => b.toString(16).padStart(2, '0')).join('')
    const orderPart = record.orderId ? `-${String(record.orderId).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40)}` : ''
    const key = `steadfast-webhooks/${day}/${stamp}${orderPart}-${rand}.json`
    await env.MEDIA_BUCKET.put(key, JSON.stringify({ loggedAt: now.toISOString(), ...record }), {
      httpMetadata: { contentType: 'application/json', cacheControl: 'private, no-store' },
      customMetadata: {
        orderId: String(record.orderId || '').slice(0, 80),
        notificationType: String(record.notificationType || '').slice(0, 60),
        outcome: String(record.outcome || '').slice(0, 40),
      },
    })
  } catch (error) {
    console.error('Failed to write Steadfast webhook log to R2', error)
  }
}

function scheduleLog(ctx, env, record) {
  const task = writeWebhookLog(env, record)
  if (ctx?.waitUntil) ctx.waitUntil(task)
  return task
}

export async function handleSteadfastFraudCheck(request, env, url, cors) {
  if (!env.STEADFAST_API_KEY || !env.STEADFAST_SECRET_KEY) {
    return json({ error: 'Steadfast API credentials are not configured on the media Worker.' }, 503, cors)
  }
  const rawPhone = decodeURIComponent(url.pathname.slice('/steadfast/fraud-check/'.length)).replace(/[^\d]/g, '')
  const phone = rawPhone.startsWith('8801') && rawPhone.length === 13 ? `0${rawPhone.slice(3)}` : rawPhone
  if (!/^01[3-9]\d{8}$/.test(phone)) {
    return json({ error: 'Enter a valid 11-digit Bangladesh mobile number (01XXXXXXXXX).' }, 400, cors)
  }
  let courierResponse
  try {
    courierResponse = await fetchWithTimeout(`${STEADFAST_API_BASE}/fraud_check/score/${phone}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'api-key': env.STEADFAST_API_KEY,
        'secret-key': env.STEADFAST_SECRET_KEY,
      },
    })
  } catch (error) {
    console.error('Steadfast fraud check failed', error)
    return json({ error: 'Could not connect to Steadfast for fraud check. Please retry.' }, 502, cors)
  }
  const result = await courierResponse.json().catch(() => ({}))
  if (!courierResponse.ok || (result.status != null && result.status !== 200)) {
    const message = typeof result.message === 'string' && result.message.trim()
      ? result.message.trim()
      : `Steadfast fraud check failed (HTTP ${courierResponse.status}).`
    return json({ error: message.slice(0, 300) }, 502, cors)
  }
  return json(result, 200, cors)
}

export async function handleSteadfastDispatch(request, env, cors) {
  if (!env.STEADFAST_API_KEY || !env.STEADFAST_SECRET_KEY) {
    return json({ error: 'Steadfast API credentials are not configured on the media Worker.' }, 503, cors)
  }
  let input
  try { input = await request.json() } catch { return json({ error: 'Invalid dispatch details.' }, 400, cors) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return json({ error: 'Invalid dispatch details.' }, 400, cors)

  const invoice = cleanOrderId(input.invoice)
  const recipientName = String(input.recipient_name || '').trim().slice(0, 100)
  const rawPhone = String(input.recipient_phone || '').replace(/[^\d]/g, '')
  const recipientPhone = rawPhone.startsWith('8801') && rawPhone.length === 13 ? `0${rawPhone.slice(3)}` : rawPhone.slice(0, 20)
  const recipientAddress = String(input.recipient_address || '').trim().slice(0, 250)
  const codAmount = Number(input.cod_amount)
  if (!invoice || !recipientName || recipientPhone.length < 11 || !recipientAddress || !Number.isFinite(codAmount) || codAmount < 0) {
    return json({ error: 'Enter a valid recipient name, phone, address, and COD amount.' }, 400, cors)
  }

  const project = String(env.FIREBASE_PROJECT_ID || '')
  let existingOrder = null
  if (project) {
    try {
      existingOrder = await readOrderById(project, invoice)
      if (existingOrder && hasExistingShipment(existingOrder.data)) {
        return json({
          error: 'This order already has a Steadfast consignment. Refresh tracking instead of dispatching again.',
          alreadyDispatched: true,
          consignment_id: String(existingOrder.data.consignmentId || existingOrder.data.consignment_id || ''),
          tracking_code: String(existingOrder.data.trackingNumber || existingOrder.data.tracking_code || ''),
        }, 409, cors)
      }
    } catch (error) {
      console.error('Could not pre-check order before Steadfast dispatch', invoice, error)
      return json({ error: 'Could not verify existing order status before dispatching. Please retry.' }, 502, cors)
    }
  }

  // Acquire short-lived R2 dispatch lock so simultaneous clicks/devices cannot create duplicate parcels.
  const lockKey = safeLockKey(invoice)
  let lockAcquired = false
  if (env.MEDIA_BUCKET?.get && env.MEDIA_BUCKET?.put) {
    try {
      const existingLock = await env.MEDIA_BUCKET.get(lockKey)
      if (existingLock) {
        const lockBody = await existingLock.json().catch(() => ({}))
        const age = Date.now() - Number(lockBody.startedAt || 0)
        if (age >= 0 && age < DISPATCH_LOCK_TTL_MS) {
          return json({ error: 'Dispatch is already in progress for this order. Please wait a moment.' }, 409, cors)
        }
      }
      await env.MEDIA_BUCKET.put(lockKey, JSON.stringify({ invoice, startedAt: Date.now() }), {
        httpMetadata: { contentType: 'application/json', cacheControl: 'private, no-store' },
      })
      lockAcquired = true
    } catch (error) {
      console.error('Could not acquire dispatch lock', invoice, error)
    }
  }

  try {
    const rawAlternativePhone = String(input.alternative_phone || '').replace(/[^\d]/g, '')
    const itemDescription = String(input.item_description || '').trim().slice(0, 200)
    const payload = {
      invoice,
      recipient_name: recipientName,
      recipient_phone: recipientPhone,
      recipient_address: recipientAddress,
      cod_amount: String(Math.round(codAmount)),
      recipient_email: String(input.recipient_email || '').trim().slice(0, 180),
      alternative_phone: rawAlternativePhone.startsWith('8801') && rawAlternativePhone.length === 13 ? `0${rawAlternativePhone.slice(3)}` : rawAlternativePhone.slice(0, 20),
      ...(itemDescription ? { item_description: itemDescription } : {}),
      note: String(input.note || '').trim().slice(0, 250),
    }

    let courierResponse
    try {
      courierResponse = await fetchWithTimeout(`${STEADFAST_API_BASE}/create_order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': env.STEADFAST_API_KEY,
          'secret-key': env.STEADFAST_SECRET_KEY,
        },
        body: JSON.stringify(payload),
      })
    } catch (error) {
      const timedOut = error?.name === 'AbortError'
      console.error('Steadfast dispatch request failed', invoice, error)
      return json({
        error: timedOut
          ? 'Steadfast did not respond in time. Check the Steadfast dashboard before retrying.'
          : 'Could not connect to Steadfast. Please retry.',
      }, 502, cors)
    }

    const result = await courierResponse.json().catch(() => ({}))
    if (!courierResponse.ok || result.status !== 200 || !result.consignment) {
      const detail = result.errors && typeof result.errors === 'object'
        ? Object.values(result.errors).flat().map(String).join(' ')
        : ''
      const reason = [typeof result.message === 'string' ? result.message : '', detail].filter(Boolean).join(' - ')
      console.error('Steadfast rejected consignment', invoice, courierResponse.status, reason.slice(0, 200))
      return json({ error: (reason || `Steadfast could not create this consignment (HTTP ${courierResponse.status}).`).slice(0, 300) }, 502, cors)
    }

    const consignment = result.consignment
    const trackingCode = String(consignment.tracking_code || '')
    const consignmentId = String(consignment.consignment_id || '')
    const rawTrackingUrl = result.tracking_url || result.tracking_link || result.public_tracking_url || result.customer_tracking_url
      || consignment.tracking_url || consignment.tracking_link || consignment.public_tracking_url || consignment.customer_tracking_url || ''
    const trackingUrl = safeSteadfastTrackingUrl(rawTrackingUrl)
    const dispatchDate = new Date().toISOString()
    const courierStatus = normalizeCourierStatus(consignment.status || 'in_review') || 'in_review'
    const historyEntry = {
      status: 'Shipped',
      courierStatus,
      eventType: 'dispatch',
      timestamp: dispatchDate,
      source: 'API',
      description: `Dispatched via Steadfast Courier (Consignment #${consignmentId || '—'}, Invoice ${invoice}).`,
    }
    const trackingHistory = appendTrackingHistory(existingOrder?.data?.trackingHistory, historyEntry)

    // Best-effort server-side persistence immediately after Steadfast accepts, so a dropped browser connection never loses tracking data.
    let savedToOrder = false
    if (existingOrder && project) {
      try {
        await patchOrderFields(project, existingOrder.id, {
          status: 'Shipped',
          statusUpdatedAt: dispatchDate,
          dispatchDate,
          lastTrackingSyncAt: dispatchDate,
          courierName: 'Steadfast Courier',
          courierInvoice: invoice,
          courierStatus,
          courierStatusUpdatedAt: dispatchDate,
          trackingNumber: trackingCode,
          tracking_code: trackingCode,
          steadfastTrackingCode: trackingCode,
          trackingUrl,
          tracking_link: trackingUrl,
          consignmentId,
          consignment_id: consignmentId,
          steadfastConsignment: consignment,
          recipientName,
          customerPhone: recipientPhone,
          shippingAddress: recipientAddress,
          codAmount: Math.round(codAmount),
          ...(payload.note ? { deliveryNote: payload.note } : {}),
          trackingHistory,
        })
        savedToOrder = true
      } catch (error) {
        console.error('Steadfast consignment created but server-side order patch failed', invoice, error)
      }
    }

    return json({
      tracking_code: trackingCode,
      tracking_url: trackingUrl,
      tracking_link: trackingUrl,
      consignment_id: consignmentId,
      courier_status: courierStatus,
      courier_invoice: invoice,
      dispatch_date: dispatchDate,
      tracking_history: trackingHistory,
      saved_to_order: savedToOrder,
      consignment,
    }, 201, cors)
  } finally {
    if (lockAcquired && env.MEDIA_BUCKET?.delete) {
      await env.MEDIA_BUCKET.delete(lockKey).catch(() => {})
    }
  }
}

export async function handleSteadfastStatusRefresh(request, env, orderIdParam, cors) {
  if (!env.STEADFAST_API_KEY || !env.STEADFAST_SECRET_KEY) {
    return json({ error: 'Steadfast API credentials are not configured on the media Worker.' }, 503, cors)
  }
  const project = String(env.FIREBASE_PROJECT_ID || '')
  if (!project) return json({ error: 'Order database is not configured.' }, 503, cors)

  const orderId = cleanOrderId(decodeURIComponent(orderIdParam || ''))
  if (!orderId) return json({ error: 'Invalid Order ID.' }, 400, cors)

  let found
  try {
    found = await readOrderById(project, orderId, 5000)
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Could not load order.' }, 502, cors)
  }
  if (!found) return json({ error: `Order #${orderId} was not found.` }, 404, cors)

  const order = found.data
  const cid = String(order.consignmentId || order.consignment_id || '').trim()
  const code = String(order.trackingNumber || order.tracking_code || order.steadfastTrackingCode || '').trim()
  const invoice = String(order.courierInvoice || order.id || orderId).trim()

  let endpoint = ''
  if (cid) endpoint = `${STEADFAST_API_BASE}/status_by_cid/${encodeURIComponent(cid)}`
  else if (code) endpoint = `${STEADFAST_API_BASE}/status_by_trackingcode/${encodeURIComponent(code)}`
  else if (invoice) endpoint = `${STEADFAST_API_BASE}/status_by_invoice/${encodeURIComponent(invoice)}`
  else return json({ error: 'This order does not have a Steadfast consignment ID or tracking code yet.' }, 400, cors)

  let courierResponse
  try {
    courierResponse = await fetchWithTimeout(endpoint, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'api-key': env.STEADFAST_API_KEY,
        'secret-key': env.STEADFAST_SECRET_KEY,
      },
    })
  } catch (error) {
    const timedOut = error?.name === 'AbortError'
    return json({ error: timedOut ? 'Steadfast status check timed out. Please retry.' : 'Could not connect to Steadfast right now.' }, 502, cors)
  }

  const result = await courierResponse.json().catch(() => ({}))
  if (!courierResponse.ok || (result.status != null && Number(result.status) !== 200)) {
    const message = typeof result.message === 'string' && result.message.trim()
      ? result.message.trim()
      : `Steadfast could not return status (HTTP ${courierResponse.status}).`
    return json({ error: message.slice(0, 300) }, courierResponse.status === 404 ? 404 : 502, cors)
  }

  const rawStatus = result.delivery_status ?? result.consignment?.status ?? ''
  const nextCourierStatus = normalizeCourierStatus(rawStatus)
  if (!nextCourierStatus) {
    return json({ error: 'Steadfast did not return a delivery status for this order.' }, 502, cors)
  }

  const nowIso = new Date().toISOString()
  const prevCourierStatus = normalizeCourierStatus(order.courierStatus)
  const mapped = mapCourierStatusToOrder(order.status, nextCourierStatus)
  const changed = nextCourierStatus !== prevCourierStatus || mapped.orderStatus !== order.status
  const estimatedDelivery = String(result.estimated_delivery || result.estimated_delivery_date || order.estimatedDelivery || '').trim()

  const trackingHistory = changed
    ? appendTrackingHistory(order.trackingHistory, {
        status: mapped.orderStatus,
        courierStatus: nextCourierStatus,
        eventType: 'status_refresh',
        timestamp: nowIso,
        source: 'API',
        description: `Courier status updated to ${formatCourierStatusLabel(nextCourierStatus)}.`,
      })
    : (Array.isArray(order.trackingHistory) ? order.trackingHistory : [])

  const patch = {
    courierStatus: nextCourierStatus,
    lastTrackingSyncAt: nowIso,
    ...(changed ? { courierStatusUpdatedAt: nowIso, status: mapped.orderStatus, statusUpdatedAt: nowIso, trackingHistory } : {}),
    ...(mapped.shouldSetCompletedAt && !order.completedAt ? { completedAt: nowIso } : {}),
    ...(estimatedDelivery ? { estimatedDelivery } : {}),
  }

  try {
    await patchOrderFields(project, found.id, patch, 5000)
  } catch (error) {
    console.error('Could not save refreshed Steadfast status', found.id, error)
    return json({ error: 'Fetched status from Steadfast, but could not save it to the order.' }, 502, cors)
  }

  return json({
    ok: true,
    orderId: found.id,
    courierStatus: nextCourierStatus,
    courierStatusLabel: formatCourierStatusLabel(nextCourierStatus),
    orderStatus: mapped.orderStatus,
    changed,
    lastTrackingSyncAt: nowIso,
    courierStatusUpdatedAt: changed ? nowIso : (order.courierStatusUpdatedAt || nowIso),
    completedAt: mapped.shouldSetCompletedAt ? (order.completedAt || nowIso) : (order.completedAt || null),
    estimatedDelivery,
    trackingHistory,
  }, 200, cors)
}

export async function handleSteadfastWebhook(request, env, ctx, cors = {}) {
  const secret = String(env.STEADFAST_WEBHOOK_TOKEN || '').trim()
  if (!secret) {
    await writeWebhookLog(env, { outcome: 'misconfigured', error: 'STEADFAST_WEBHOOK_TOKEN is not set.' })
    return json({ error: 'Webhook verification token is not configured.' }, 503, cors)
  }

  const rawBytes = new Uint8Array(await request.arrayBuffer())
  if (rawBytes.byteLength > 256 * 1024) {
    return json({ error: 'Payload too large.' }, 413, cors)
  }
  const rawBody = new TextDecoder().decode(rawBytes)

  const hasAuthHeader = Boolean(request.headers.get('Authorization'))
  const hasSignatureHeader = Boolean(request.headers.get('X-Signature'))
  const diag = {
    hasSignatureHeader,
    hasAuthHeader,
    userAgent: String(request.headers.get('User-Agent') || '').slice(0, 120),
    contentType: String(request.headers.get('Content-Type') || '').slice(0, 100),
    bodyLength: rawBytes.byteLength,
  }

  // Strictly verify Steadfast HMAC-SHA256 signature on the exact raw body bytes.
  const givenSignature = String(request.headers.get('X-Signature') || '').trim().toLowerCase().replace(/^sha256=/, '')
  if (!givenSignature) {
    scheduleLog(ctx, env, { outcome: 'unauthorized', error: 'Missing X-Signature header.', ...diag })
    return json({ error: 'Missing X-Signature header.' }, 401, cors)
  }
  const expectedSignature = await computeHmacHex(secret, rawBytes)
  if (!constantTimeEqual(textEncoder.encode(givenSignature), textEncoder.encode(expectedSignature))) {
    scheduleLog(ctx, env, { outcome: 'unauthorized', error: 'Invalid X-Signature.', ...diag })
    return json({ error: 'Invalid webhook signature.' }, 401, cors)
  }

  // Also verify Authorization: Bearer <token> whenever Steadfast includes it.
  const authHeader = request.headers.get('Authorization')
  if (authHeader) {
    const match = authHeader.match(/^Bearer\s+(.+)$/i)
    const givenToken = match ? match[1].trim() : ''
    if (!givenToken || !constantTimeEqual(textEncoder.encode(givenToken), textEncoder.encode(secret))) {
      scheduleLog(ctx, env, { outcome: 'unauthorized', error: 'Invalid Authorization bearer token.', ...diag })
      return json({ error: 'Invalid authorization token.' }, 401, cors)
    }
  }

  let payload
  try {
    payload = JSON.parse(rawBody)
  } catch {
    scheduleLog(ctx, env, { outcome: 'bad_request', error: 'Invalid JSON body.' })
    return json({ error: 'Invalid JSON payload.' }, 400, cors)
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return json({ error: 'Invalid webhook payload object.' }, 400, cors)
  }

  const notificationType = String(payload.notification_type || 'unknown').trim().toLowerCase().slice(0, 60)
  const eventId = String(payload.event_id || '').trim().slice(0, 120)
  const invoice = String(payload.invoice || '').trim()
  const consignmentId = payload.consignment_id != null ? String(payload.consignment_id).trim() : ''
  const trackingCode = String(payload.tracking_code || payload.tracking_id || '').trim()
  const rawStatus = payload.status ?? payload.delivery_status ?? ''
  const trackingMessage = String(payload.tracking_message || payload.message || '').trim().slice(0, 300)
  const eventTimestamp = parseSteadfastTimestamp(payload.updated_at) || new Date().toISOString()
  const headerIdempotencyKey = String(request.headers.get('Idempotency-Key') || '').trim().slice(0, 140)
  const idempotencyKey = headerIdempotencyKey
    ? `hdr:${headerIdempotencyKey}`
    : eventId
      ? `evt:${eventId}`
      : `body:${(await computeSha256Hex(JSON.stringify({ notificationType, consignmentId, invoice, rawStatus, trackingCode, trackingMessage, updatedAt: payload.updated_at || '' }))).slice(0, 32)}`

  // Non-order events (account / payout / pickup updates) are acknowledged with 200 OK and logged privately.
  const orderEventTypes = new Set(['delivery_status', 'tracking_update', 'consignment_update', 'cancel_request', 'return_request', 'return_list_accepted'])
  if (!orderEventTypes.has(notificationType)) {
    scheduleLog(ctx, env, { notificationType, invoice, consignmentId, idempotencyKey, outcome: 'ignored_non_order', payload })
    return json({ status: 'success', ignored: true, notification_type: notificationType }, 200, cors)
  }

  const project = String(env.FIREBASE_PROJECT_ID || '')
  if (!project) {
    return json({ error: 'Database is not configured.' }, 503, cors)
  }

  // `return_list_accepted` can carry an array of returned consignments instead of a single invoice/consignment_id.
  if (notificationType === 'return_list_accepted' && Array.isArray(payload.consignments) && payload.consignments.length > 0) {
    const nowIso = new Date().toISOString()
    const updatedOrderIds = []
    for (const entry of payload.consignments.slice(0, 25)) {
      const entryInvoice = String(entry?.invoice || '').trim()
      const entryCid = entry?.consignment_id != null ? String(entry.consignment_id).trim() : (typeof entry === 'string' || typeof entry === 'number' ? String(entry).trim() : '')
      if (!entryInvoice && !entryCid) continue
      const match = await findOrderForWebhook(project, entryInvoice, entryCid).catch(() => null)
      if (!match) continue
      const itemKey = `${idempotencyKey}:${match.id}`
      const existingKeys = Array.isArray(match.data.processedWebhookKeys) ? match.data.processedWebhookKeys : []
      if (existingKeys.includes(itemKey)) continue
      const nextHistory = appendTrackingHistory(match.data.trackingHistory, {
        status: String(match.data.status || 'Shipped'),
        courierStatus: 'returned',
        eventType: 'return_list_accepted',
        timestamp: eventTimestamp,
        source: 'Webhook',
        description: `Parcel return confirmed (Return list #${payload.return_list_id || '—'}).`,
      })
      await patchOrderFields(project, match.id, {
        courierStatus: 'returned',
        courierStatusUpdatedAt: eventTimestamp,
        lastTrackingSyncAt: nowIso,
        processedWebhookKeys: appendWebhookKey(existingKeys, itemKey),
        trackingHistory: nextHistory,
      }).catch((err) => console.error('Could not update returned order', match.id, err))
      updatedOrderIds.push(match.id)
    }
    scheduleLog(ctx, env, {
      orderId: updatedOrderIds[0] || '',
      notificationType,
      idempotencyKey,
      outcome: updatedOrderIds.length ? 'updated' : 'order_not_found',
      payload,
    })
    return json({ status: 'success', updatedOrders: updatedOrderIds, notification_type: notificationType }, 200, cors)
  }

  let found
  try {
    found = await findOrderForWebhook(project, invoice, consignmentId)
  } catch (error) {
    scheduleLog(ctx, env, { notificationType, invoice, consignmentId, idempotencyKey, outcome: 'lookup_error', error: String(error?.message || error), payload })
    return json({ error: 'Temporary database error while looking up order.' }, 502, cors)
  }

  if (!found) {
    // Return 200 so Steadfast doesn't retry parcels created manually outside our website; log for inspection.
    scheduleLog(ctx, env, { notificationType, invoice, consignmentId, idempotencyKey, outcome: 'order_not_found', payload })
    return json({ status: 'success', matched: false, message: 'No matching website order found.' }, 200, cors)
  }

  const order = found.data
  const existingCid = String(order.consignmentId || order.consignment_id || '').trim()
  if (existingCid && consignmentId && existingCid !== consignmentId) {
    scheduleLog(ctx, env, {
      orderId: found.id,
      notificationType,
      invoice,
      consignmentId,
      expectedConsignmentId: existingCid,
      idempotencyKey,
      outcome: 'consignment_mismatch',
      payload,
    })
    return json({ error: 'Consignment ID does not match the linked order.' }, 409, cors)
  }

  // Idempotency guard: safely ignore duplicate webhook deliveries / retries.
  const processedKeys = Array.isArray(order.processedWebhookKeys) ? order.processedWebhookKeys : []
  if (processedKeys.includes(idempotencyKey)) {
    return json({ status: 'success', duplicate: true, orderId: found.id }, 200, cors)
  }

  const nowIso = new Date().toISOString()
  let nextCourierStatus = normalizeCourierStatus(order.courierStatus)
  let nextOrderStatus = String(order.status || 'Shipped')
  let shouldSetCompletedAt = false
  let stage = null
  let description = trackingMessage

  if (notificationType === 'delivery_status') {
    const incomingStatus = normalizeCourierStatus(rawStatus) || 'unknown'
    const mapped = mapCourierStatusToOrder(order.status, incomingStatus)
    nextCourierStatus = incomingStatus
    nextOrderStatus = mapped.orderStatus
    shouldSetCompletedAt = mapped.shouldSetCompletedAt
    stage = incomingStatus === 'delivered' ? 'delivered' : classifyTrackingMessageStage(trackingMessage)
    if (!description) description = `Steadfast delivery status: ${formatCourierStatusLabel(incomingStatus)}.`
  } else if (notificationType === 'tracking_update') {
    stage = classifyTrackingMessageStage(trackingMessage)
    if (stage === 'hold' && !['delivered', 'partial_delivered', 'cancelled', 'returned'].includes(nextCourierStatus)) {
      nextCourierStatus = 'hold'
    } else if (stage === 'delivered') {
      // Only promote to delivered on explicit delivery_status webhook or API refresh, not free-text alone.
      description = trackingMessage || 'Delivered update received from Steadfast.'
    }
    if (!description) description = 'Tracking update received from Steadfast.'
  } else if (notificationType === 'consignment_update') {
    // Steadfast's real payload here is { changed: [field names], values: { field: newValue } }, not cod_amount /
    // delivery_charge (those only appear on delivery_status) — so say what actually changed instead of a blank line.
    if (!description) {
      const changedFields = Array.isArray(payload.changed) ? payload.changed : []
      const values = payload.values && typeof payload.values === 'object' ? payload.values : {}
      const parts = changedFields
        .map((field) => {
          const label = CONSIGNMENT_FIELD_LABELS[field] || String(field || '').replace(/^cus_/, '').replace(/_/g, ' ')
          const value = values[field]
          return value != null && value !== '' ? `${label} updated to ${String(value).slice(0, 120)}` : `${label} updated`
        })
        .filter(Boolean)
      description = parts.length ? parts.join('; ') + '.' : 'Parcel details updated at Steadfast.'
    }
  } else if (notificationType === 'cancel_request') {
    if (!description) description = 'A cancellation request update was reported by Steadfast.'
  } else if (notificationType === 'return_request') {
    if (!['delivered', 'returned'].includes(nextCourierStatus)) {
      nextCourierStatus = 'return_requested'
    }
    if (!description) description = 'A return request was raised for this parcel at Steadfast.'
  } else if (notificationType === 'return_list_accepted') {
    nextCourierStatus = 'returned'
    if (!description) description = 'Return list accepted and confirmed.'
  }

  const nextHistory = appendTrackingHistory(order.trackingHistory, {
    status: nextOrderStatus,
    courierStatus: nextCourierStatus || undefined,
    stage: stage || undefined,
    eventType: notificationType,
    timestamp: eventTimestamp,
    source: 'Webhook',
    description,
  })
  const nextKeys = appendWebhookKey(processedKeys, idempotencyKey)

  const patch = {
    lastTrackingSyncAt: nowIso,
    processedWebhookKeys: nextKeys,
    trackingHistory: nextHistory,
    ...(trackingMessage ? { courierMessage: trackingMessage } : {}),
    ...(nextCourierStatus ? { courierStatus: nextCourierStatus, courierStatusUpdatedAt: eventTimestamp } : {}),
    ...(nextOrderStatus !== order.status ? { status: nextOrderStatus, statusUpdatedAt: eventTimestamp } : {}),
    ...(shouldSetCompletedAt && !order.completedAt ? { completedAt: eventTimestamp } : {}),
    ...(trackingCode && !order.trackingNumber ? { trackingNumber: trackingCode, tracking_code: trackingCode, steadfastTrackingCode: trackingCode } : {}),
    ...(consignmentId && !order.consignmentId ? { consignmentId, consignment_id: consignmentId } : {}),
    ...(payload.estimated_delivery || payload.estimated_delivery_date ? { estimatedDelivery: String(payload.estimated_delivery || payload.estimated_delivery_date).trim().slice(0, 80) } : {}),
  }

  try {
    await patchOrderFields(project, found.id, patch)
  } catch (error) {
    scheduleLog(ctx, env, {
      orderId: found.id,
      notificationType,
      invoice,
      consignmentId,
      idempotencyKey,
      outcome: 'patch_error',
      error: String(error?.message || error),
      payload,
    })
    return json({ error: 'Could not persist webhook update to order.' }, 502, cors)
  }

  scheduleLog(ctx, env, {
    orderId: found.id,
    notificationType,
    invoice,
    consignmentId,
    status: nextCourierStatus,
    orderStatus: nextOrderStatus,
    idempotencyKey,
    outcome: 'updated',
    payload,
  })

  return json({
    status: 'success',
    orderId: found.id,
    courierStatus: nextCourierStatus,
    orderStatus: nextOrderStatus,
    notification_type: notificationType,
  }, 200, cors)
}

export async function handleSteadfastWebhookLogs(request, env, url, cors) {
  if (!env?.MEDIA_BUCKET?.list) return json({ logs: [] }, 200, cors)
  const filterOrderId = String(url.searchParams.get('orderId') || '').trim().replace(/^#+/, '').toUpperCase()
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit')) || 20))
  const allObjects = []
  let cursor
  let pages = 0
  do {
    const listed = await env.MEDIA_BUCKET.list({ prefix: 'steadfast-webhooks/', limit: 500, ...(cursor ? { cursor } : {}) })
    allObjects.push(...(listed.objects || []))
    cursor = listed.truncated ? listed.cursor : undefined
    pages += 1
  } while (cursor && pages < 5)
  const objects = allObjects.sort((a, b) => String(b.uploaded || b.key).localeCompare(String(a.uploaded || a.key)))
  const logs = []
  for (const entry of objects) {
    if (logs.length >= limit) break
    if (filterOrderId && entry.customMetadata?.orderId && entry.customMetadata.orderId.toUpperCase() !== filterOrderId) continue
    const obj = await env.MEDIA_BUCKET.get(entry.key)
    if (!obj) continue
    try {
      const parsed = await obj.json()
      if (filterOrderId && String(parsed.orderId || parsed.invoice || '').toUpperCase() !== filterOrderId) continue
      logs.push({ key: entry.key, ...parsed })
    } catch {
      // skip corrupted entries
    }
  }
  return json({ logs, totalScanned: allObjects.length }, 200, cors)
}

export async function handleClearSteadfastWebhookLogs(request, env, url, cors) {
  if (!env?.MEDIA_BUCKET?.list || !env?.MEDIA_BUCKET?.delete) return json({ deleted: 0 }, 200, cors)
  const targetOutcome = String(url.searchParams.get('outcome') || 'unauthorized').trim().toLowerCase()
  const allowedOutcomes = new Set(['unauthorized', 'bad_request', 'order_not_found', 'ignored_non_order'])
  if (!allowedOutcomes.has(targetOutcome)) {
    return json({ error: 'Only non-synced diagnostic logs can be cleared.' }, 400, cors)
  }
  const toDelete = []
  let cursor
  let pages = 0
  do {
    const listed = await env.MEDIA_BUCKET.list({ prefix: 'steadfast-webhooks/', limit: 500, ...(cursor ? { cursor } : {}) })
    for (const entry of listed.objects || []) {
      if (entry.customMetadata?.outcome === targetOutcome) {
        toDelete.push(entry.key)
      }
    }
    cursor = listed.truncated ? listed.cursor : undefined
    pages += 1
  } while (cursor && pages < 5)

  for (let i = 0; i < toDelete.length; i += 100) {
    await env.MEDIA_BUCKET.delete(toDelete.slice(i, i + 100))
  }
  return json({ ok: true, deleted: toDelete.length, outcome: targetOutcome }, 200, cors)
}
