import { hasMagazineItem } from './orderCategory'

export const BANK_METHOD_NAME = 'Bank Payment'

export const DEFAULT_PAYMENT_METHODS = [
  { id: 'bkash', name: 'bKash', number: '01622000471', accountType: 'Personal (Send Money)', enabled: true },
  { id: 'nagad', name: 'Nagad', number: '01622000471', accountType: 'Personal (Send Money)', enabled: true },
]

export const PAYMENT_METHODS = ['bKash', 'Nagad', BANK_METHOD_NAME]

export const DEFAULT_PAYMENT_CONFIRMATION =
  'Your payment information has been submitted successfully. We will review your payment and update your order status within 24 hours. You will receive a confirmation once your payment is verified.'

// Round 30% advance amounts to the nearest multiple of 10:
// last digit 0–4 rounds down (124 -> 120, 654 -> 650), last digit 5–9 rounds up (126 -> 130, 655 -> 660).
// Never used for Full Payment.
export function roundToNearestTen(amount) {
  const value = Math.round(Number(amount) || 0)
  if (value <= 0) return 0
  return Math.round(value / 10) * 10
}

export function calculateAdvanceAmount(total) {
  const amount = Math.max(0, Number(total) || 0)
  if (amount <= 0) return 0
  const raw = Math.round(amount * 0.3)
  const rounded = roundToNearestTen(raw)
  const intTotal = Math.round(amount)
  if (rounded <= 0) return Math.min(intTotal, 10)
  return Math.min(intTotal, rounded)
}

export function resolveAdvancePaymentSettings(site) {
  const safeSite = site || {}
  const rawMethods = Array.isArray(safeSite.advancePaymentMethods) && safeSite.advancePaymentMethods.length
    ? safeSite.advancePaymentMethods
    : [
        { id: 'bkash', name: 'bKash', number: safeSite.bkashNumber || '01622000471', accountType: safeSite.paymentAccountType || 'Personal (Send Money)', enabled: true },
        { id: 'nagad', name: 'Nagad', number: safeSite.nagadNumber || '01622000471', accountType: safeSite.paymentAccountType || 'Personal (Send Money)', enabled: true },
      ]

  const methods = rawMethods
    .map((m, idx) => ({
      id: String(m?.id || `method-${idx + 1}`).trim(),
      name: String(m?.name || '').trim().slice(0, 40),
      number: String(m?.number || '').trim().slice(0, 80),
      accountType: String(m?.accountType || 'Personal (Send Money)').trim().slice(0, 60),
      enabled: m?.enabled !== false,
    }))
    .filter((m) => m.name)

  const enabledMethods = methods.filter((m) => m.enabled)

  const bankAccounts = (Array.isArray(safeSite.bankAccounts) ? safeSite.bankAccounts : [])
    .map((bank, idx) => ({
      id: String(bank?.id || `bank-${idx + 1}`).trim(),
      bankName: String(bank?.bankName || '').trim().slice(0, 80),
      accountName: String(bank?.accountName || '').trim().slice(0, 100),
      accountNumber: String(bank?.accountNumber || '').trim().slice(0, 60),
      branchName: String(bank?.branchName || '').trim().slice(0, 80),
      enabled: bank?.enabled !== false,
    }))
    .filter((bank) => bank.bankName || bank.accountNumber || bank.accountName || bank.branchName)

  const enabledBankAccounts = bankAccounts.filter(
    (bank) => bank.enabled && bank.bankName && bank.accountName && bank.accountNumber && bank.branchName,
  )
  const bankPaymentEnabled = Boolean(safeSite.bankPaymentEnabled)
  const bankPaymentActive = bankPaymentEnabled && enabledBankAccounts.length > 0

  const rawPercent = Number(safeSite.advancePercentage)
  const advancePercentage = Number.isFinite(rawPercent) && rawPercent >= 1 && rawPercent <= 100 ? Math.round(rawPercent) : 30

  return {
    methods: methods.length ? methods : DEFAULT_PAYMENT_METHODS,
    enabledMethods: enabledMethods.length ? enabledMethods : DEFAULT_PAYMENT_METHODS,
    bankPaymentEnabled,
    bankPaymentActive,
    bankAccounts,
    enabledBankAccounts,
    advancePercentage,
    allowPayLater: safeSite.allowPayLater !== false,
    instructions: String(safeSite.paymentInstructions || 'Send the selected amount, then enter your Transaction ID and upload a screenshot.').trim(),
    confirmationMessage: String(safeSite.paymentConfirmationMessage || DEFAULT_PAYMENT_CONFIRMATION).trim(),
  }
}

export const PAYMENT_STATUS = {
  PAY_LATER: 'pay_later',
  NOT_SUBMITTED: 'not_submitted',
  PENDING: 'pending_verification',
  PARTIALLY_PAID: 'partially_paid',
  VERIFIED: 'verified',
  REJECTED: 'rejected',
}

export const PAYMENT_STATUS_META = {
  pay_later: { label: 'Pay Later', pill: 'bg-[#F3EFE6] text-[#5F584D]' },
  not_submitted: { label: 'Not Submitted', pill: 'bg-[#EFECE6] text-[#6B665C]' },
  pending_verification: { label: 'Pending Verification', pill: 'bg-[#F7E9C8] text-[#7A5610]' },
  partially_paid: { label: 'Partially Paid', pill: 'bg-[#E1EAF5] text-[#284B73]' },
  verified: { label: 'Verified', pill: 'bg-[#DFF0DE] text-[#265828]' },
  rejected: { label: 'Rejected', pill: 'bg-[#FADFD9] text-[#962D22]' },
}

export function requiredAdvanceFor(order) {
  if (!order) return 0
  const total = Math.max(0, Math.round(Number(order.total) || 0))
  if (hasMagazineItem(order)) return calculateAdvanceAmount(total)
  if (Number.isFinite(Number(order.advanceRequired)) && Number(order.advanceRequired) > 0) {
    return Math.min(total, roundToNearestTen(order.advanceRequired))
  }
  return 0
}

export function verifiedAdvanceFor(order) {
  return Math.max(0, Math.round(Number(order?.advancePaid) || 0))
}

export function remainingDueFor(order) {
  const total = Math.max(0, Math.round(Number(order?.total) || 0))
  return Math.max(0, total - verifiedAdvanceFor(order))
}

export function outstandingAdvanceFor(order) {
  const required = requiredAdvanceFor(order)
  if (!required) return 0
  return Math.max(0, required - verifiedAdvanceFor(order))
}

// Single source of truth for displaying an order's payment status across customer & admin screens.
// Always trusts actual verified `advancePaid`, never unverified customer submissions.
export function deriveOrderPaymentStatus(order, linkedPayments = null) {
  const required = requiredAdvanceFor(order)
  const verified = verifiedAdvanceFor(order)
  const total = Math.max(0, Math.round(Number(order?.total) || 0))

  const latest = Array.isArray(linkedPayments) && linkedPayments.length
    ? [...linkedPayments].sort((a, b) => String(b.submittedAt || '').localeCompare(String(a.submittedAt || '')))[0]
    : order?.latestPayment ?? null

  const hasPending = Array.isArray(linkedPayments)
    ? linkedPayments.some((item) => item.status === PAYMENT_STATUS.PENDING)
    : latest?.status === PAYMENT_STATUS.PENDING

  if (required > 0) {
    if (verified >= required || (total > 0 && verified >= total)) return PAYMENT_STATUS.VERIFIED
    if (hasPending) return PAYMENT_STATUS.PENDING
    if (verified > 0) return PAYMENT_STATUS.PARTIALLY_PAID
    if (latest?.status === PAYMENT_STATUS.REJECTED) return PAYMENT_STATUS.REJECTED
    if (order?.advanceChoice === 'pay_later' || order?.paymentStatus === PAYMENT_STATUS.PAY_LATER) return PAYMENT_STATUS.PAY_LATER
    return PAYMENT_STATUS.NOT_SUBMITTED
  }

  // Non-magazine orders without a mandatory 30% advance
  if (total > 0 && verified >= total) return PAYMENT_STATUS.VERIFIED
  if (hasPending) return PAYMENT_STATUS.PENDING
  if (verified > 0) return PAYMENT_STATUS.PARTIALLY_PAID
  if (latest?.status === PAYMENT_STATUS.REJECTED) return PAYMENT_STATUS.REJECTED
  if (order?.advanceChoice === 'pay_later') return PAYMENT_STATUS.PAY_LATER
  return PAYMENT_STATUS.NOT_SUBMITTED
}

export function paymentSummaryFor(order, linkedPayments = null) {
  const total = Math.max(0, Math.round(Number(order?.total) || 0))
  const requiredAdvance = requiredAdvanceFor(order)
  const verifiedAdvance = verifiedAdvanceFor(order)
  const remainingDue = Math.max(0, total - verifiedAdvance)
  const outstandingAdvance = requiredAdvance ? Math.max(0, requiredAdvance - verifiedAdvance) : 0
  const status = deriveOrderPaymentStatus(order, linkedPayments)
  const meta = PAYMENT_STATUS_META[status] || PAYMENT_STATUS_META.not_submitted
  return { total, requiredAdvance, verifiedAdvance, remainingDue, outstandingAdvance, status, meta }
}

export function validatePaymentSubmission({ order, method, paymentType = 'advance', trxId, amount, hasScreenshot, allowedMethods }) {
  if (!order?.id) return 'Order could not be found.'
  const cleanMethod = String(method || '').trim()
  const hasAllowedList = Array.isArray(allowedMethods) && allowedMethods.length > 0
  if (!cleanMethod || cleanMethod.length > 40 || (hasAllowedList && !allowedMethods.includes(cleanMethod))) {
    return 'Choose a valid payment method.'
  }
  const cleanTrx = String(trxId || '').trim()
  if (cleanTrx.length < 4 || cleanTrx.length > 60) return 'Enter a valid Transaction ID (TrxID).'
  if (!/^[A-Za-z0-9\-_]+$/.test(cleanTrx)) return 'Transaction ID can only contain letters, numbers, and dashes.'
  if (!hasScreenshot) return 'Upload a screenshot of your payment confirmation.'
  const numericAmount = Math.round(Number(amount))
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) return 'Enter a valid payment amount.'
  const remaining = remainingDueFor(order)
  if (remaining <= 0) return 'This order is already paid in full.'
  if (paymentType === 'full') {
    if (numericAmount !== remaining) return `Full payment amount must be ৳${remaining}.`
    return ''
  }
  const outstanding = outstandingAdvanceFor(order)
  if (outstanding <= 0) return 'The required advance payment for this order is already verified.'
  if (numericAmount > remaining) return `Payment amount cannot exceed the remaining order balance (৳${remaining}).`
  if (numericAmount > outstanding) return `Advance amount cannot exceed the remaining 30% advance (৳${outstanding}). Switch to Full Payment to pay ৳${remaining}.`
  return ''
}

export function buildPaymentNotification({ type, orderId, amount, method, trxId, remainingDue, reason }) {
  if (type === 'verified') {
    return {
      type: 'verified',
      at: new Date().toISOString(),
      amount,
      method,
      trxId,
      message: `Your advance payment of ৳${amount} via ${method} (TrxID: ${trxId}) for order #${orderId} has been verified. Remaining due on delivery: ৳${remainingDue}.`,
    }
  }
  const cleanReason = String(reason || '').trim()
  return {
    type: 'rejected',
    at: new Date().toISOString(),
    amount,
    method,
    trxId,
    reason: cleanReason,
    message: `Your payment submission (TrxID: ${trxId}) for order #${orderId} was rejected.${cleanReason ? ` Reason: ${cleanReason}` : ''} Please submit corrected payment details.`,
  }
}

export const PENDING_PAYMENT_KEY = 'pb:pending-payment'
const RECENT_PAYMENT_ORDERS_KEY = 'pb:recent-payment-orders'
const RECENT_TRACKED_KEY = 'pb:recent-tracked-orders'
export const PENDING_PAYMENT_EVENT = 'pb:pending-payment-change'
const PENDING_TTL_MS = 7 * 24 * 60 * 60 * 1000

const normalizeOrderKey = (value) => String(value || '').trim().replace(/^#+/, '').toUpperCase()

const emitPendingChange = () => {
  try {
    window.dispatchEvent(new Event(PENDING_PAYMENT_EVENT))
  } catch { /* non-browser environment */ }
}

export function rememberPaymentOrder(orderOrId) {
  const orderId = normalizeOrderKey(typeof orderOrId === 'string' ? orderOrId : orderOrId?.id || orderOrId?.orderId)
  if (!orderId) return []
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_PAYMENT_ORDERS_KEY) || '[]')
    const list = Array.isArray(raw) ? raw.filter((item) => item && item.orderId && item.orderId !== orderId) : []
    const next = [{ orderId, savedAt: Date.now() }, ...list].slice(0, 5)
    localStorage.setItem(RECENT_PAYMENT_ORDERS_KEY, JSON.stringify(next))
    return next.map((item) => item.orderId)
  } catch {
    return [orderId]
  }
}

export function readRecentPaymentOrderIds() {
  try {
    const fromPayments = JSON.parse(localStorage.getItem(RECENT_PAYMENT_ORDERS_KEY) || '[]')
    const fromTracked = JSON.parse(localStorage.getItem(RECENT_TRACKED_KEY) || '[]')
    const merged = [
      ...(Array.isArray(fromPayments) ? fromPayments.map((item) => normalizeOrderKey(typeof item === 'string' ? item : item?.orderId)) : []),
      ...(Array.isArray(fromTracked) ? fromTracked.map((id) => normalizeOrderKey(id)) : []),
    ].filter(Boolean)
    return [...new Set(merged)].slice(0, 5)
  } catch {
    return []
  }
}

export function readPendingPayment() {
  try {
    const raw = JSON.parse(localStorage.getItem(PENDING_PAYMENT_KEY) || 'null')
    if (!raw || typeof raw !== 'object' || !raw.orderId) return null
    if (raw.savedAt && Date.now() - Number(raw.savedAt) > PENDING_TTL_MS) {
      localStorage.removeItem(PENDING_PAYMENT_KEY)
      return null
    }
    return {
      orderId: normalizeOrderKey(raw.orderId),
      requiredAdvance: Math.max(0, Math.round(Number(raw.requiredAdvance) || 0)),
      total: Math.max(0, Math.round(Number(raw.total) || 0)),
      paymentType: raw.paymentType === 'full' ? 'full' : 'advance',
      method: String(raw.method || ''),
      selectedBankId: String(raw.selectedBankId || ''),
      savedAt: Number(raw.savedAt) || Date.now(),
    }
  } catch {
    return null
  }
}

export function savePendingPayment(entry) {
  const orderId = normalizeOrderKey(entry?.orderId || entry?.id)
  if (!orderId) return null
  const existing = readPendingPayment()
  const sameOrder = existing?.orderId === orderId ? existing : null
  const next = {
    orderId,
    requiredAdvance: entry?.requiredAdvance != null ? Math.max(0, Math.round(Number(entry.requiredAdvance) || 0)) : (sameOrder?.requiredAdvance || 0),
    total: entry?.total != null ? Math.max(0, Math.round(Number(entry.total) || 0)) : (sameOrder?.total || 0),
    paymentType: entry?.paymentType === 'full' ? 'full' : entry?.paymentType === 'advance' ? 'advance' : (sameOrder?.paymentType || 'advance'),
    method: entry?.method != null ? String(entry.method) : (sameOrder?.method || ''),
    selectedBankId: entry?.selectedBankId != null ? String(entry.selectedBankId) : (sameOrder?.selectedBankId || ''),
    savedAt: Date.now(),
  }
  try {
    localStorage.setItem(PENDING_PAYMENT_KEY, JSON.stringify(next))
  } catch { /* ignore storage errors */ }
  rememberPaymentOrder(orderId)
  emitPendingChange()
  return next
}

export function clearPendingPayment(orderId = '') {
  const target = normalizeOrderKey(orderId)
  try {
    if (target) {
      const current = readPendingPayment()
      if (current && current.orderId !== target) return
    }
    localStorage.removeItem(PENDING_PAYMENT_KEY)
  } catch { /* ignore storage errors */ }
  emitPendingChange()
}
