import { collection as fsCollection, doc, getDoc, getDocs, onSnapshot, query, runTransaction, where } from 'firebase/firestore'
import { adminAuth, adminDb, auth, db, firebaseConfigured } from './firebaseClient'
import { ordersApi } from './contentService'
import { photoStore } from '../../pages/order/lib/photoStore'
import { detectOrderImageType, validUpload } from '../utils/manualOrderRules'
import {
  buildPaymentNotification,
  PAYMENT_STATUS,
  remainingDueFor,
  requiredAdvanceFor,
  validatePaymentSubmission,
  verifiedAdvanceFor,
} from '../utils/advancePayment'

const MEDIA_API = import.meta.env.VITE_MEDIA_API_URL?.replace(/\/$/, '')
const GROUP = 'advancePayments'
const LOCAL_KEY = 'pb:advancePayments'
const contentDocId = (id) => `${GROUP}--${encodeURIComponent(id)}`
const withoutUndefined = (value) => JSON.parse(JSON.stringify(value ?? {}))

const randomHex32 = () => {
  const api = globalThis.crypto
  if (api?.getRandomValues) {
    return Array.from(api.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
  }
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('')
}

const newPaymentId = () => `PAY-${Date.now().toString(36).toUpperCase()}-${randomHex32().slice(0, 6).toUpperCase()}`

const sortNewest = (list) => [...list].sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')))

const readLocalPayments = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]')
    return Array.isArray(raw) ? sortNewest(raw) : []
  } catch {
    return []
  }
}

const localListeners = new Set()
const writeLocalPayments = (items) => {
  const sorted = sortNewest(items)
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(sorted)) } catch { /* ignore storage errors */ }
  localListeners.forEach((listener) => listener(sorted))
  return sorted
}

const readFileAsDataUrl = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result || ''))
  reader.onerror = () => reject(new Error('Could not read the payment screenshot.'))
  reader.readAsDataURL(file)
})

export async function uploadPaymentScreenshot(file) {
  if (!file) throw new Error('Upload a screenshot of your payment confirmation.')
  const detectedType = await detectOrderImageType(file)
  if (!validUpload(file, 100 * 1024 * 1024, detectedType) || !detectedType) {
    throw new Error('Choose a valid image file (JPG, PNG, WebP, or HEIC) up to 100 MB.')
  }

  const fileId = randomHex32()
  if (MEDIA_API) {
    const sessionKey = randomHex32()
    let lastError
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 90_000)
      try {
        const response = await fetch(`${MEDIA_API}/guest-media/${sessionKey}/${fileId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': detectedType,
            'X-File-Name': encodeURIComponent(file.name || 'payment-screenshot.jpg'),
          },
          body: file,
          signal: controller.signal,
        })
        const result = await response.json().catch(() => null)
        const storageKey = result?.key || result?.storageKey || ''
        if (response.ok && storageKey) {
          return {
            id: fileId,
            name: String(file.name || 'payment-screenshot').slice(0, 140),
            size: Number(result?.size || file.size) || 0,
            type: result?.type || detectedType,
            storageKey,
            sessionKey,
          }
        }
        lastError = new Error(result?.error || 'Could not upload the payment screenshot. Please try again.')
        if (response.status < 500 && response.status !== 408 && response.status !== 429) throw Object.assign(lastError, { final: true })
      } catch (error) {
        if (error?.final) throw error
        lastError = new Error(error?.name === 'AbortError'
          ? 'Uploading the payment screenshot took too long. Please check your internet and try again.'
          : 'Could not upload the payment screenshot. Please check your internet and try again.')
      } finally {
        clearTimeout(timer)
      }
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, attempt * 1200))
    }
    throw lastError
  }

  const dataUrl = await readFileAsDataUrl(file)
  return {
    id: fileId,
    name: String(file.name || 'payment-screenshot').slice(0, 140),
    size: Number(file.size) || 0,
    type: detectedType,
    storageKey: '',
    dataUrl,
  }
}

export async function loadPaymentScreenshotUrl(screenshot) {
  if (!screenshot) return ''
  if (screenshot.storageKey) {
    return photoStore.getUrl(screenshot.id || screenshot.storageKey, screenshot.storageKey, adminAuth)
  }
  return screenshot.dataUrl || ''
}

function resolveCustomerIdentity(order, currentUser = auth?.currentUser) {
  const isGuestOrder = order?.orderType === 'manual-multi-product' || order?.source === 'Manual guest order'
  const orderOwner = order?.ownerUid && !['admin', 'legacy-local-order'].includes(order.ownerUid) ? order.ownerUid : ''
  const uid = isGuestOrder ? '' : (orderOwner || order?.customer?.uid || currentUser?.uid || '')
  const email = isGuestOrder ? (order?.customer?.email || '') : (order?.customer?.email || order?.customer?.contactEmail || currentUser?.email || '')
  const customerType = uid ? 'google' : 'guest'
  return {
    customerType,
    customerUid: uid,
    customerEmail: email,
    customer: {
      name: order?.customer?.name || (!isGuestOrder ? currentUser?.displayName : '') || '',
      phone: order?.customer?.phone || order?.customer?.deliveryPhone || '',
      whatsapp: order?.customer?.whatsapp || order?.customer?.phone || '',
      instagram: order?.customer?.instagram || '',
      ...(email ? { email } : {}),
      ...(uid ? { uid } : {}),
    },
  }
}

function buildLatestSummary(payment) {
  return {
    id: payment.id,
    status: payment.status,
    paymentType: payment.paymentType || 'advance',
    method: payment.method,
    trxId: payment.trxId,
    submittedAmount: payment.submittedAmount,
    submittedAt: payment.submittedAt,
    reviewedAt: payment.reviewedAt || null,
    rejectionReason: payment.rejectionReason || '',
    ...(payment.bankDetails ? { bankDetails: payment.bankDetails } : {}),
  }
}

const DEFAULT_REJECTION_REASON = 'Payment could not be verified. Please check the Transaction ID and screenshot and submit again.'

function buildPayLaterPatch(existing) {
  return {
    advanceChoice: 'pay_later',
    advanceRequired: requiredAdvanceFor(existing),
    advancePaid: verifiedAdvanceFor(existing),
    remainingDue: remainingDueFor(existing),
    paymentStatus: PAYMENT_STATUS.PAY_LATER,
  }
}

function computeVerification({ payment, order, reviewer, nowIso, duplicateMessage }) {
  if (payment.status === PAYMENT_STATUS.VERIFIED) throw new Error('This payment has already been verified.')
  if (payment.status !== PAYMENT_STATUS.PENDING) throw new Error('Only pending payments can be verified.')
  if (payment.orderId !== order.id) throw new Error('Payment submission does not belong to this order.')

  const verifiedIds = Array.isArray(order.verifiedPaymentIds) ? order.verifiedPaymentIds : []
  if (verifiedIds.includes(payment.id)) throw new Error(duplicateMessage)

  const requiredAdvance = requiredAdvanceFor(order)
  const currentAdvance = verifiedAdvanceFor(order)
  const remainingOrderDue = remainingDueFor(order)
  const maxAllowed = payment.paymentType === 'full' || requiredAdvance === 0
    ? remainingOrderDue
    : Math.min(remainingOrderDue, Math.max(0, requiredAdvance - currentAdvance))
  const amount = Math.round(Number(payment.submittedAmount) || 0)
  if (amount <= 0 || amount > maxAllowed) {
    throw new Error(`Submitted amount (৳${amount}) exceeds the remaining ${payment.paymentType === 'full' ? 'order balance' : 'advance requirement'} (৳${maxAllowed}).`)
  }

  const total = Math.max(0, Math.round(Number(order.total) || 0))
  const nextAdvancePaid = Math.min(total, currentAdvance + amount)
  const nextRemainingDue = Math.max(0, total - nextAdvancePaid)
  const nextOrderStatus = requiredAdvance > 0
    ? (nextAdvancePaid >= requiredAdvance ? PAYMENT_STATUS.VERIFIED : PAYMENT_STATUS.PARTIALLY_PAID)
    : (nextAdvancePaid >= total ? PAYMENT_STATUS.VERIFIED : PAYMENT_STATUS.PARTIALLY_PAID)
  const notification = buildPaymentNotification({
    type: 'verified', orderId: order.id, amount, method: payment.method, trxId: payment.trxId, remainingDue: nextRemainingDue,
  })

  const updatedPayment = withoutUndefined({
    ...payment,
    status: PAYMENT_STATUS.VERIFIED,
    reviewedAt: nowIso,
    reviewedBy: reviewer,
    rejectionReason: '',
    appliedAmount: amount,
    history: [...(payment.history ?? []), { action: 'verified', at: nowIso, by: reviewer, amount }],
  })
  const orderPatch = withoutUndefined({
    advanceRequired: requiredAdvance,
    advancePaid: nextAdvancePaid,
    remainingDue: nextRemainingDue,
    paymentStatus: nextOrderStatus,
    verifiedPaymentIds: [...verifiedIds, payment.id],
    latestPayment: buildLatestSummary(updatedPayment),
    paymentNotification: notification,
  })
  return { updatedPayment, orderPatch, notification }
}

function computeRejection({ payment, order, cleanReason, reviewer, nowIso, includeTrxCleanup = false }) {
  if (payment.status === PAYMENT_STATUS.VERIFIED) throw new Error('A verified payment cannot be rejected.')
  if (payment.status !== PAYMENT_STATUS.PENDING) throw new Error('Only pending payments can be rejected.')

  const finalReason = cleanReason || DEFAULT_REJECTION_REASON
  const updatedPayment = withoutUndefined({
    ...payment,
    status: PAYMENT_STATUS.REJECTED,
    reviewedAt: nowIso,
    reviewedBy: reviewer,
    rejectionReason: finalReason,
    appliedAmount: 0,
    history: [...(payment.history ?? []), { action: 'rejected', at: nowIso, by: reviewer, reason: finalReason }],
  })

  if (!order) return { updatedPayment, orderPatch: null, notification: null }

  const currentAdvance = verifiedAdvanceFor(order)
  const nextOrderStatus = currentAdvance > 0 ? PAYMENT_STATUS.PARTIALLY_PAID : PAYMENT_STATUS.REJECTED
  const notification = buildPaymentNotification({
    type: 'rejected', orderId: order.id, amount: payment.submittedAmount, method: payment.method, trxId: payment.trxId, reason: finalReason,
  })
  const orderPatch = withoutUndefined({
    // Keep verified advancePaid strictly unchanged on rejection.
    advancePaid: currentAdvance,
    remainingDue: remainingDueFor(order),
    paymentStatus: nextOrderStatus,
    latestPayment: buildLatestSummary(updatedPayment),
    ...(includeTrxCleanup ? { submittedTrxIds: (Array.isArray(order.submittedTrxIds) ? order.submittedTrxIds : []).filter((id) => id !== payment.trxId) } : {}),
    paymentNotification: notification,
  })
  return { updatedPayment, orderPatch, notification }
}

export const advancePaymentsApi = {
  markPayLater: async (orderId) => {
    const cleanId = String(orderId || '').trim().replace(/^#+/, '').toUpperCase()
    if (!cleanId) return null
    if (!firebaseConfigured) {
      const existing = (await ordersApi.list()).find((item) => item.id === cleanId)
      if (!existing) return null
      if (verifiedAdvanceFor(existing) > 0 || existing.latestPayment?.status === PAYMENT_STATUS.PENDING) return existing
      const updated = { ...existing, ...buildPayLaterPatch(existing) }
      await ordersApi.save(updated)
      return updated
    }

    const orderRef = doc(db, 'orders', cleanId)
    return runTransaction(db, async (transaction) => {
      const snap = await transaction.get(orderRef)
      if (!snap.exists()) return null
      const existing = snap.data()
      if (verifiedAdvanceFor(existing) > 0 || existing.latestPayment?.status === PAYMENT_STATUS.PENDING) {
        return existing
      }
      const patch = buildPayLaterPatch(existing)
      transaction.update(orderRef, patch)
      return { ...existing, ...patch }
    })
  },

  submit: async ({ orderId, method, paymentType = 'advance', trxId, amount, bankDetails = null, screenshotFile, screenshot: preuploaded }) => {
    const cleanOrderId = String(orderId || '').trim().replace(/^#+/, '').toUpperCase()
    const cleanTrx = String(trxId || '').trim().toUpperCase()
    const cleanType = paymentType === 'full' ? 'full' : 'advance'
    const numericAmount = Math.round(Number(amount))
    const cleanBankName = String(bankDetails?.bankName || '').trim().slice(0, 80)
    const cleanBank = bankDetails && cleanBankName
      ? {
          id: String(bankDetails.id || '').slice(0, 60),
          bankName: cleanBankName,
          accountName: String(bankDetails.accountName || '').trim().slice(0, 100),
          accountNumber: String(bankDetails.accountNumber || '').trim().slice(0, 60),
          branchName: String(bankDetails.branchName || '').trim().slice(0, 80),
        }
      : null

    if (!cleanOrderId) throw new Error('Order ID is missing.')
    const cleanMethod = String(method || '').trim().slice(0, 40)
    if (!cleanMethod) throw new Error('Choose a valid payment method.')
    if (cleanTrx.length < 4 || cleanTrx.length > 60 || !/^[A-Za-z0-9\-_]+$/.test(cleanTrx)) {
      throw new Error('Enter a valid Transaction ID (TrxID).')
    }

    const screenshot = preuploaded || await uploadPaymentScreenshot(screenshotFile)

    const currentUser = auth?.currentUser
    // Prefer Worker server-side validation when deployed; fall back seamlessly to atomic Firestore
    // transaction on localhost before the updated Worker is deployed.
    if (MEDIA_API && screenshot.storageKey) {
      try {
        const customerToken = currentUser ? await currentUser.getIdToken().catch(() => '') : ''
        const response = await fetch(`${MEDIA_API}/advance-payments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(customerToken ? { Authorization: `Bearer ${customerToken}` } : {}),
          },
          body: JSON.stringify({
            orderId: cleanOrderId,
            method: cleanMethod,
            paymentType: cleanType,
            trxId: cleanTrx,
            amount: numericAmount,
            ...(cleanBank ? { bankDetails: cleanBank } : {}),
            screenshot: {
              id: screenshot.id,
              name: screenshot.name,
              size: screenshot.size,
              type: screenshot.type,
              storageKey: screenshot.storageKey,
            },
          }),
        })
        const result = await response.json().catch(() => ({}))
        const workerRouteMissing = (response.status === 404 && /^Not found\.?$/i.test(String(result?.error || '')))
          || (response.status === 401 && /valid firebase sign-in/i.test(String(result?.error || '')))
        if (!workerRouteMissing) {
          if (!response.ok) throw new Error(result.error || 'Could not submit your payment right now.')
          return result.payment
        }
      } catch (error) {
        // Re-throw real validation/server errors; fall through only on network failure (Chrome "Failed to fetch", iOS Safari "Load failed").
        if (error instanceof Error && !/Failed to fetch|Load failed|NetworkError/i.test(error.message)) throw error
      }
    }

    const nowIso = new Date().toISOString()
    const paymentId = newPaymentId()

    if (!firebaseConfigured) {
      const orders = await ordersApi.list()
      const order = orders.find((item) => item.id === cleanOrderId)
      const problem = validatePaymentSubmission({ order, method: cleanMethod, paymentType: cleanType, trxId: cleanTrx, amount: numericAmount, hasScreenshot: Boolean(screenshot) })
      if (problem) throw new Error(problem)
      const existingPayments = readLocalPayments().filter((item) => item.orderId === cleanOrderId)
      if (existingPayments.some((item) => item.status === PAYMENT_STATUS.PENDING)) {
        throw new Error('A payment submission for this order is already pending verification.')
      }
      if (existingPayments.some((item) => item.trxId === cleanTrx && item.status !== PAYMENT_STATUS.REJECTED)) {
        throw new Error('This Transaction ID has already been submitted for this order.')
      }
      const identity = resolveCustomerIdentity(order, currentUser)
      const record = {
        id: paymentId,
        orderId: order.id,
        paymentType: cleanType,
        customerType: identity.customerType,
        customerUid: identity.customerUid,
        customerEmail: identity.customerEmail,
        customer: identity.customer,
        orderTotal: Math.max(0, Math.round(Number(order.total) || 0)),
        requiredAdvance: requiredAdvanceFor(order),
        submittedAmount: numericAmount,
        method: cleanMethod,
        ...(cleanBank ? { bankDetails: cleanBank } : {}),
        trxId: cleanTrx,
        screenshot: { id: screenshot.id, name: screenshot.name, size: screenshot.size, type: screenshot.type, storageKey: screenshot.storageKey || '', ...(screenshot.dataUrl ? { dataUrl: screenshot.dataUrl } : {}) },
        status: PAYMENT_STATUS.PENDING,
        submittedAt: nowIso,
        reviewedAt: null,
        reviewedBy: null,
        rejectionReason: '',
        appliedAmount: 0,
        history: [{ action: 'submitted', at: nowIso, by: identity.customerEmail || 'customer', amount: numericAmount, method: cleanMethod, paymentType: cleanType, trxId: cleanTrx }],
      }
      writeLocalPayments([record, ...readLocalPayments()])
      await ordersApi.save({
        ...order,
        advanceChoice: 'pay_now',
        advanceRequired: requiredAdvanceFor(order),
        advancePaid: verifiedAdvanceFor(order),
        remainingDue: remainingDueFor(order),
        paymentStatus: PAYMENT_STATUS.PENDING,
        latestPayment: buildLatestSummary(record),
      })
      return record
    }

    const orderRef = doc(db, 'orders', cleanOrderId)
    const paymentRef = doc(db, 'contentData', contentDocId(paymentId))

    return runTransaction(db, async (transaction) => {
      const orderSnap = await transaction.get(orderRef)
      if (!orderSnap.exists()) throw new Error(`Order #${cleanOrderId} could not be found.`)
      const order = orderSnap.data()
      const problem = validatePaymentSubmission({ order, method: cleanMethod, paymentType: cleanType, trxId: cleanTrx, amount: numericAmount, hasScreenshot: Boolean(screenshot) })
      if (problem) throw new Error(problem)
      if (order.latestPayment?.status === PAYMENT_STATUS.PENDING) {
        throw new Error('A payment submission for this order is already pending verification.')
      }
      const usedTrxIds = Array.isArray(order.submittedTrxIds) ? order.submittedTrxIds : []
      if (usedTrxIds.includes(cleanTrx)) {
        throw new Error('This Transaction ID has already been submitted for this order.')
      }

      const identity = resolveCustomerIdentity(order, currentUser)
      const record = withoutUndefined({
        id: paymentId,
        orderId: order.id,
        paymentType: cleanType,
        customerType: identity.customerType,
        customerUid: identity.customerUid,
        customerEmail: identity.customerEmail,
        customer: identity.customer,
        orderTotal: Math.max(0, Math.round(Number(order.total) || 0)),
        requiredAdvance: requiredAdvanceFor(order),
        submittedAmount: numericAmount,
        method: cleanMethod,
        ...(cleanBank ? { bankDetails: cleanBank } : {}),
        trxId: cleanTrx,
        screenshot: {
          id: screenshot.id,
          name: screenshot.name,
          size: screenshot.size,
          type: screenshot.type,
          storageKey: screenshot.storageKey || '',
          ...(screenshot.dataUrl ? { dataUrl: screenshot.dataUrl } : {}),
        },
        status: PAYMENT_STATUS.PENDING,
        submittedAt: nowIso,
        reviewedAt: null,
        reviewedBy: null,
        rejectionReason: '',
        appliedAmount: 0,
        history: [{ action: 'submitted', at: nowIso, by: identity.customerEmail || 'customer', amount: numericAmount, method: cleanMethod, paymentType: cleanType, trxId: cleanTrx }],
      })

      transaction.set(paymentRef, { group: GROUP, recordType: 'item', value: record })
      transaction.update(orderRef, {
        advanceChoice: 'pay_now',
        advanceRequired: requiredAdvanceFor(order),
        advancePaid: verifiedAdvanceFor(order),
        remainingDue: remainingDueFor(order),
        paymentStatus: PAYMENT_STATUS.PENDING,
        latestPayment: buildLatestSummary(record),
        submittedTrxIds: [...usedTrxIds, cleanTrx],
      })
      return record
    })
  },

  listAll: async () => {
    if (!firebaseConfigured) return readLocalPayments()
    const snapshot = await getDocs(query(fsCollection(adminDb, 'contentData'), where('group', '==', GROUP)))
    return sortNewest(snapshot.docs.filter((d) => d.data().recordType === 'item').map((d) => d.data().value).filter(Boolean))
  },

  watchAll: (onChange, onError) => {
    if (!firebaseConfigured) {
      onChange(readLocalPayments())
      localListeners.add(onChange)
      return () => { localListeners.delete(onChange) }
    }
    const q = query(fsCollection(adminDb, 'contentData'), where('group', '==', GROUP))
    return onSnapshot(
      q,
      (snapshot) => {
        const items = snapshot.docs.filter((d) => d.data().recordType === 'item').map((d) => d.data().value).filter(Boolean)
        onChange(sortNewest(items))
      },
      onError,
    )
  },

  watchByOrder: (orderId, onChange, onError) => {
    const cleanId = String(orderId || '').trim().replace(/^#+/, '').toUpperCase()
    if (!cleanId) { onChange([]); return () => {} }
    return advancePaymentsApi.watchAll(
      (all) => onChange(all.filter((item) => item.orderId === cleanId)),
      onError,
    )
  },

  verify: async ({ paymentId, adminEmail = '' }) => {
    const reviewer = String(adminEmail || adminAuth?.currentUser?.email || 'admin').trim()
    const nowIso = new Date().toISOString()

    if (!firebaseConfigured) {
      const all = readLocalPayments()
      const payment = all.find((item) => item.id === paymentId)
      if (!payment) throw new Error('Payment submission not found.')
      const order = (await ordersApi.list()).find((item) => item.id === payment.orderId)
      if (!order) throw new Error(`Original order #${payment.orderId} could not be found.`)

      const { updatedPayment, orderPatch, notification } = computeVerification({
        payment, order, reviewer, nowIso, duplicateMessage: 'This payment was already applied to the order.',
      })
      const updatedOrder = { ...order, ...orderPatch }
      writeLocalPayments(all.map((item) => item.id === payment.id ? updatedPayment : item))
      await ordersApi.save(updatedOrder)
      return { payment: updatedPayment, order: updatedOrder, notification }
    }

    const paymentRef = doc(adminDb, 'contentData', contentDocId(paymentId))
    // Read payment first to get linked orderId, then lock & re-validate BOTH docs atomically in transaction.
    const initialSnap = await getDoc(paymentRef)
    if (!initialSnap.exists()) throw new Error('Payment submission not found.')
    const initialPayment = initialSnap.data()?.value
    if (!initialPayment?.orderId) throw new Error('Payment submission is not linked to an order.')

    const orderRef = doc(adminDb, 'orders', initialPayment.orderId)

    return runTransaction(adminDb, async (transaction) => {
      const [paySnap, orderSnap] = await Promise.all([transaction.get(paymentRef), transaction.get(orderRef)])
      if (!paySnap.exists() || !paySnap.data()?.value) throw new Error('Payment submission not found.')
      if (!orderSnap.exists()) throw new Error(`Original order #${initialPayment.orderId} could not be found.`)

      const payment = paySnap.data().value
      const order = orderSnap.data()
      const { updatedPayment, orderPatch, notification } = computeVerification({
        payment, order, reviewer, nowIso, duplicateMessage: 'Duplicate verification blocked: this payment was already added to the order.',
      })

      transaction.set(paymentRef, { group: GROUP, recordType: 'item', value: updatedPayment })
      transaction.update(orderRef, orderPatch)
      return { payment: updatedPayment, order: { ...order, ...orderPatch }, notification }
    })
  },

  reject: async ({ paymentId, reason = '', adminEmail = '' }) => {
    const reviewer = String(adminEmail || adminAuth?.currentUser?.email || 'admin').trim()
    const cleanReason = String(reason || '').trim().slice(0, 300)
    const nowIso = new Date().toISOString()

    if (!firebaseConfigured) {
      const all = readLocalPayments()
      const payment = all.find((item) => item.id === paymentId)
      if (!payment) throw new Error('Payment submission not found.')
      const order = (await ordersApi.list()).find((item) => item.id === payment.orderId) ?? null
      const { updatedPayment, orderPatch, notification } = computeRejection({ payment, order, cleanReason, reviewer, nowIso })
      writeLocalPayments(all.map((item) => item.id === payment.id ? updatedPayment : item))
      if (order && orderPatch) {
        const updatedOrder = { ...order, ...orderPatch }
        await ordersApi.save(updatedOrder)
        return { payment: updatedPayment, order: updatedOrder, notification }
      }
      return { payment: updatedPayment, order: null, notification: null }
    }

    const paymentRef = doc(adminDb, 'contentData', contentDocId(paymentId))
    const initialSnap = await getDoc(paymentRef)
    if (!initialSnap.exists()) throw new Error('Payment submission not found.')
    const initialPayment = initialSnap.data()?.value
    const orderRef = initialPayment?.orderId ? doc(adminDb, 'orders', initialPayment.orderId) : null

    return runTransaction(adminDb, async (transaction) => {
      const paySnap = await transaction.get(paymentRef)
      if (!paySnap.exists() || !paySnap.data()?.value) throw new Error('Payment submission not found.')
      const payment = paySnap.data().value
      const orderSnap = orderRef ? await transaction.get(orderRef) : null
      const order = orderSnap?.exists() ? orderSnap.data() : null
      const { updatedPayment, orderPatch, notification } = computeRejection({
        payment, order, cleanReason, reviewer, nowIso, includeTrxCleanup: true,
      })

      transaction.set(paymentRef, { group: GROUP, recordType: 'item', value: updatedPayment })
      if (order && orderRef && orderPatch) {
        transaction.update(orderRef, orderPatch)
        return { payment: updatedPayment, order: { ...order, ...orderPatch }, notification }
      }
      return { payment: updatedPayment, order: null, notification: null }
    })
  },
}

// Helper for OrderDetailPage manual edits to keep paymentStatus & remainingDue consistent.
export function syncOrderPaymentFields(order, nextTotal, nextAdvancePaid) {
  const total = Math.max(0, Math.round(Number(nextTotal) || 0))
  const advancePaid = Math.min(total, Math.max(0, Math.round(Number(nextAdvancePaid) || 0)))
  const remainingDue = Math.max(0, total - advancePaid)
  const required = requiredAdvanceFor({ ...order, total, advanceRequired: 0 })
  let paymentStatus = order.paymentStatus
  if (required > 0) {
    if (advancePaid >= required) paymentStatus = PAYMENT_STATUS.VERIFIED
    else if (order.latestPayment?.status === PAYMENT_STATUS.PENDING) paymentStatus = PAYMENT_STATUS.PENDING
    else if (advancePaid > 0) paymentStatus = PAYMENT_STATUS.PARTIALLY_PAID
    else if (order.latestPayment?.status === PAYMENT_STATUS.REJECTED) paymentStatus = PAYMENT_STATUS.REJECTED
    else if (order.advanceChoice === 'pay_later') paymentStatus = PAYMENT_STATUS.PAY_LATER
    else paymentStatus = PAYMENT_STATUS.NOT_SUBMITTED
  } else if (advancePaid >= total && total > 0) {
    paymentStatus = PAYMENT_STATUS.VERIFIED
  } else if (advancePaid > 0) {
    paymentStatus = PAYMENT_STATUS.PARTIALLY_PAID
  }
  return { advanceRequired: required, advancePaid, remainingDue, paymentStatus }
}
