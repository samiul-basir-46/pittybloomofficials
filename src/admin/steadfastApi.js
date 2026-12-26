import { adminAuth } from '../shared/services/firebaseClient'

const MEDIA_API = import.meta.env.VITE_MEDIA_API_URL?.replace(/\/$/, '')

export function normalizeBangladeshPhone(value) {
  const digits = String(value || '').replace(/[^\d]/g, '')
  const local = digits.startsWith('8801') && digits.length === 13 ? `0${digits.slice(3)}` : digits
  return /^01[3-9]\d{8}$/.test(local) ? local : ''
}

async function adminHeaders(extra = {}) {
  const token = adminAuth?.currentUser ? await adminAuth.currentUser.getIdToken() : ''
  return {
    ...extra,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

export async function createSteadfastConsignment(details) {
  if (!MEDIA_API) throw new Error('Courier API is not configured. Set VITE_MEDIA_API_URL and try again.')
  const response = await fetch(`${MEDIA_API}/steadfast/dispatch`, {
    method: 'POST',
    headers: await adminHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(details),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Steadfast dispatch failed. Please try again.')
  return result
}

export async function checkSteadfastFraud(phone, { signal } = {}) {
  if (!MEDIA_API) throw new Error('Courier API is not configured. Set VITE_MEDIA_API_URL and try again.')
  const normalized = normalizeBangladeshPhone(phone)
  if (!normalized) throw new Error('Enter a valid 11-digit recipient phone number (01XXXXXXXXX).')
  const response = await fetch(`${MEDIA_API}/steadfast/fraud-check/${normalized}`, {
    method: 'GET',
    headers: await adminHeaders(),
    signal,
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Could not run fraud check right now.')
  return result
}

export async function refreshSteadfastStatus(orderId) {
  if (!MEDIA_API) throw new Error('Courier API is not configured. Set VITE_MEDIA_API_URL and try again.')
  const clean = String(orderId || '').trim().replace(/^#+/, '')
  if (!clean) throw new Error('Order ID is required to refresh courier status.')
  const response = await fetch(`${MEDIA_API}/steadfast/status/${encodeURIComponent(clean)}`, {
    method: 'GET',
    headers: await adminHeaders(),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Could not refresh tracking status from Steadfast.')
  return result
}

export async function fetchSteadfastWebhookLogs(orderId, limit = 20) {
  if (!MEDIA_API) throw new Error('Courier API is not configured. Set VITE_MEDIA_API_URL and try again.')
  const params = new URLSearchParams()
  if (orderId) params.set('orderId', String(orderId).trim().replace(/^#+/, ''))
  params.set('limit', String(limit))
  const response = await fetch(`${MEDIA_API}/steadfast/webhook-logs?${params.toString()}`, {
    method: 'GET',
    headers: await adminHeaders(),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Could not load webhook logs.')
  return Array.isArray(result.logs) ? result.logs : []
}

export async function clearUnauthorizedWebhookLogs() {
  if (!MEDIA_API) throw new Error('Courier API is not configured. Set VITE_MEDIA_API_URL and try again.')
  const response = await fetch(`${MEDIA_API}/steadfast/webhook-logs?outcome=unauthorized`, {
    method: 'DELETE',
    headers: await adminHeaders(),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Could not clear unauthorized logs.')
  return Number(result.deleted) || 0
}

const toInt = (value) => {
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? Math.round(number) : null
}

export function evaluateFraudRisk(record) {
  const deliveredCount = toInt(record?.delivered_count) ?? 0
  const cancelledCount = toInt(record?.cancelled_count) ?? 0
  const finishedCount = deliveredCount + cancelledCount
  const deliveryRatio = toInt(record?.delivery_ratio) ?? (finishedCount > 0 ? Math.round((deliveredCount / finishedCount) * 100) : null)
  const cancellationRatio = toInt(record?.cancellation_ratio) ?? (finishedCount > 0 ? Math.round((cancelledCount / finishedCount) * 100) : null)
  const totalReports = toInt(record?.total_reports) ?? 0
  const fraudCategories = Array.isArray(record?.fraud_categories) ? record.fraud_categories.filter(Boolean).map(String) : []
  const reasons = Array.isArray(record?.reasons) ? record.reasons.filter(Boolean).map(String) : []
  const doubtfulReports = Boolean(record?.doubtful_reports)
  const volumeBand = typeof record?.volume_band === 'string' ? record.volume_band.trim() : ''
  const volumeRange = typeof record?.volume_range === 'string' ? record.volume_range.trim() : ''
  const level = typeof record?.level === 'string' ? record.level.trim() : ''
  const score = record?.score != null && Number.isFinite(Number(record.score)) ? Number(record.score) : null
  const hasReports = totalReports > 0 || doubtfulReports || fraudCategories.length > 0

  let status = 'safe'
  let label = 'Safe'
  let summary = ''

  if (hasReports || /high|risk|fraud|danger|unsafe/i.test(level)) {
    status = 'unsafe'
    label = 'Not safe'
    if (totalReports > 0) summary = `${totalReports} merchant fraud ${totalReports === 1 ? 'report' : 'reports'} found.`
    else if (doubtfulReports) summary = 'Customer has doubtful merchant reports.'
    else if (fraudCategories.length) summary = `Flagged: ${fraudCategories.join(', ')}.`
    else summary = `Marked high risk (${level}).`
  } else if (finishedCount === 0 && deliveryRatio === null && !level) {
    status = 'new'
    label = 'No parcel history'
    summary = 'No completed Steadfast parcels or merchant reports found for this number.'
  } else if (finishedCount === 0 && deliveryRatio === 0 && cancellationRatio === 0 && !level) {
    status = 'new'
    label = 'No parcel history'
    summary = 'No completed Steadfast parcels or merchant reports found for this number.'
  } else if ((deliveryRatio !== null && deliveryRatio < 60) || (cancellationRatio !== null && cancellationRatio >= 40)) {
    status = 'unsafe'
    label = 'Not safe'
    summary = `${deliveryRatio ?? 0}% delivered · ${cancellationRatio ?? 0}% cancelled across ${finishedCount} finished ${finishedCount === 1 ? 'parcel' : 'parcels'}.`
  } else if (/med|mod|warn|caution/i.test(level) || (deliveryRatio !== null && deliveryRatio < 80) || (cancellationRatio !== null && cancellationRatio >= 20)) {
    status = 'caution'
    label = 'Caution'
    summary = `${deliveryRatio ?? 0}% delivered · ${cancellationRatio ?? 0}% cancelled. Confirm order carefully before dispatching.`
  } else {
    status = 'safe'
    label = 'Safe'
    summary = `${deliveryRatio ?? 100}% delivered · ${totalReports} reports across ${finishedCount} finished ${finishedCount === 1 ? 'parcel' : 'parcels'}.`
  }

  return {
    status,
    label,
    summary,
    phone: String(record?.phone || ''),
    deliveryRatio,
    cancellationRatio,
    deliveredCount,
    cancelledCount,
    finishedCount,
    totalReports,
    fraudCategories,
    reasons,
    doubtfulReports,
    volumeBand,
    volumeRange,
    level,
    score,
  }
}
