import { decodeFields, docsBase, encodeFields, json } from './guestOrders.js'

const STORAGE_KEY_RE = /^manual-orders\/[a-f0-9]{32}\/[a-f0-9]{32}$/i

function hasMagazine(order) {
  return (order?.items ?? []).some((item) => item?.kind === 'magazine')
}

function roundToNearestTen(amount) {
  const value = Math.round(Number(amount) || 0)
  if (value <= 0) return 0
  return Math.round(value / 10) * 10
}

function calculateAdvanceAmount(total) {
  const amount = Math.max(0, Number(total) || 0)
  if (amount <= 0) return 0
  const raw = Math.round(amount * 0.3)
  const rounded = roundToNearestTen(raw)
  const intTotal = Math.round(amount)
  if (rounded <= 0) return Math.min(intTotal, 10)
  return Math.min(intTotal, rounded)
}

function requiredAdvanceFor(order) {
  const total = Math.max(0, Math.round(Number(order?.total) || 0))
  if (hasMagazine(order)) return calculateAdvanceAmount(total)
  if (Number.isFinite(Number(order?.advanceRequired)) && Number(order.advanceRequired) > 0) {
    return Math.min(total, roundToNearestTen(order.advanceRequired))
  }
  return 0
}

export async function handleAdvancePaymentSubmit(request, env, cors) {
  const contentLength = Number(request.headers.get('Content-Length') || 0)
  if (contentLength > 64 * 1024) return json({ error: 'Payment payload is too large.' }, 413, cors)

  let input
  try { input = await request.json() } catch { return json({ error: 'Invalid payment submission JSON.' }, 400, cors) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return json({ error: 'Invalid payment submission JSON.' }, 400, cors)

  const orderId = String(input.orderId || '').trim().replace(/^#+/, '').toUpperCase()
  const method = String(input.method || '').trim()
  const paymentType = input.paymentType === 'full' ? 'full' : 'advance'
  const trxId = String(input.trxId || '').trim().toUpperCase()
  const amount = Math.round(Number(input.amount))
  const rawBank = input.bankDetails && typeof input.bankDetails === 'object' ? input.bankDetails : null
  const cleanBankName = String(rawBank?.bankName || '').trim().slice(0, 80)
  const bankDetails = rawBank && cleanBankName
    ? {
        id: String(rawBank.id || '').slice(0, 60),
        bankName: cleanBankName,
        accountName: String(rawBank.accountName || '').trim().slice(0, 100),
        accountNumber: String(rawBank.accountNumber || '').trim().slice(0, 60),
        branchName: String(rawBank.branchName || '').trim().slice(0, 80),
      }
    : null
  const screenshot = input.screenshot ?? {}
  const storageKey = String(screenshot.storageKey || '').trim()

  if (!orderId || orderId.includes('/') || orderId.length > 60) return json({ error: 'Invalid Order ID.' }, 400, cors)
  if (!method || method.length > 40) return json({ error: 'Choose a valid payment method.' }, 400, cors)
  if (trxId.length < 4 || trxId.length > 60 || !/^[A-Za-z0-9\-_]+$/.test(trxId)) {
    return json({ error: 'Enter a valid Transaction ID (TrxID).' }, 400, cors)
  }
  if (!Number.isFinite(amount) || amount <= 0) return json({ error: 'Enter a valid payment amount.' }, 400, cors)
  if (!STORAGE_KEY_RE.test(storageKey)) return json({ error: 'Upload a valid payment screenshot before submitting.' }, 400, cors)

  // Verify screenshot exists privately in R2 bucket
  const head = await env.MEDIA_BUCKET.head(storageKey)
  if (!head || !head.size) return json({ error: 'Payment screenshot upload could not be verified. Please upload it again.' }, 400, cors)

  const project = String(env.FIREBASE_PROJECT_ID || '')
  if (!project) return json({ error: 'Order storage is not configured.' }, 503, cors)

  const orderUrl = `${docsBase(project)}/orders/${encodeURIComponent(orderId)}`
  const orderResponse = await fetch(orderUrl)
  if (orderResponse.status === 404) return json({ error: `Order #${orderId} could not be found.` }, 404, cors)
  if (!orderResponse.ok) return json({ error: 'Could not verify the order right now. Please try again.' }, 502, cors)

  const order = decodeFields((await orderResponse.json()).fields ?? {})
  const total = Math.max(0, Math.round(Number(order.total) || 0))
  const requiredAdvance = requiredAdvanceFor(order)
  const verifiedAdvance = Math.max(0, Math.round(Number(order.advancePaid) || 0))
  const remainingDue = Math.max(0, total - verifiedAdvance)
  const outstanding = requiredAdvance > 0 ? Math.max(0, requiredAdvance - verifiedAdvance) : 0

  if (remainingDue <= 0) return json({ error: 'This order is already paid in full.' }, 400, cors)
  if (paymentType === 'full') {
    if (amount !== remainingDue) return json({ error: `Full payment amount must be ৳${remainingDue}.` }, 400, cors)
  } else {
    if (outstanding <= 0) return json({ error: 'The required advance payment for this order is already verified.' }, 400, cors)
    if (amount > outstanding) return json({ error: `Advance amount cannot exceed the remaining 30% advance (৳${outstanding}).` }, 400, cors)
  }
  if (order.latestPayment?.status === 'pending_verification') {
    return json({ error: 'A payment submission for this order is already pending verification.' }, 409, cors)
  }
  const usedTrxIds = Array.isArray(order.submittedTrxIds) ? order.submittedTrxIds : []
  if (usedTrxIds.includes(trxId)) return json({ error: 'This Transaction ID has already been submitted for this order.' }, 409, cors)

  const nowIso = new Date().toISOString()
  const rand = [...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()
  const paymentId = `PAY-${Date.now().toString(36).toUpperCase()}-${rand}`

  const isGuestOrder = order.orderType === 'manual-multi-product' || order.source === 'Manual guest order'
  const ownerUid = isGuestOrder
    ? ''
    : order.ownerUid && !['admin', 'legacy-local-order'].includes(order.ownerUid)
      ? String(order.ownerUid).slice(0, 128)
      : String(order.customer?.uid || '').slice(0, 128)
  const customerEmail = isGuestOrder ? '' : String(order.customer?.email || order.customer?.contactEmail || '').slice(0, 180)
  const customerType = ownerUid ? 'google' : 'guest'

  const record = {
    id: paymentId,
    orderId: order.id || orderId,
    paymentType,
    customerType,
    customerUid: ownerUid,
    customerEmail,
    customer: {
      name: String(order.customer?.name || '').slice(0, 120),
      phone: String(order.customer?.phone || order.customer?.deliveryPhone || '').slice(0, 40),
      whatsapp: String(order.customer?.whatsapp || order.customer?.phone || '').slice(0, 40),
      instagram: String(order.customer?.instagram || '').slice(0, 60),
      ...(customerEmail ? { email: customerEmail } : {}),
      ...(ownerUid ? { uid: ownerUid } : {}),
    },
    orderTotal: total,
    requiredAdvance,
    submittedAmount: amount,
    method,
    ...(bankDetails ? { bankDetails } : {}),
    trxId,
    screenshot: {
      id: String(screenshot.id || paymentId).slice(0, 80),
      name: String(screenshot.name || 'payment-screenshot').slice(0, 140),
      size: Number(head.size) || 0,
      type: String(head.httpMetadata?.contentType || screenshot.type || 'image/jpeg').slice(0, 60),
      storageKey,
    },
    status: 'pending_verification',
    submittedAt: nowIso,
    reviewedAt: null,
    reviewedBy: null,
    rejectionReason: '',
    appliedAmount: 0,
    history: [{ action: 'submitted', at: nowIso, by: customerEmail || 'customer', amount, method, paymentType, trxId }],
  }

  const contentDocId = `advancePayments--${encodeURIComponent(paymentId)}`
  const createRes = await fetch(`${docsBase(project)}/contentData?documentId=${encodeURIComponent(contentDocId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: encodeFields({ group: 'advancePayments', recordType: 'item', value: record }) }),
  })
  if (!createRes.ok) return json({ error: 'Could not save your payment submission. Please try again.' }, 502, cors)

  // Sync order paymentStatus & latestPayment WITHOUT modifying verified advancePaid.
  const latestPayment = {
    id: record.id,
    status: 'pending_verification',
    paymentType,
    method,
    trxId,
    submittedAmount: amount,
    submittedAt: nowIso,
    reviewedAt: null,
    rejectionReason: '',
    ...(bankDetails ? { bankDetails } : {}),
  }
  const patchFields = {
    advanceChoice: 'pay_now',
    advanceRequired: requiredAdvance,
    advancePaid: verifiedAdvance,
    remainingDue: Math.max(0, total - verifiedAdvance),
    paymentStatus: 'pending_verification',
    latestPayment,
    submittedTrxIds: [...usedTrxIds, trxId],
  }
  const maskParams = Object.keys(patchFields).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&')
  const patchRes = await fetch(`${orderUrl}?${maskParams}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: encodeFields(patchFields) }),
  })
  if (!patchRes.ok) return json({ error: 'Payment was uploaded but order status could not be updated. Please contact support.' }, 502, cors)

  return json({ payment: record }, 201, cors)
}
