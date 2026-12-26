// Safe, privacy-preserving returning-customer delivery autofill helper.
// - In Admin AddOrderPage: searches authenticated admin's full order history (ordersApi.list).
// - In Google website orders: searches ONLY the signed-in customer's own past orders + own profile + local device book.
// - In Guest orders: searches ONLY the customer's own browser localStorage delivery book (never leaks other customers' PII).

const STORAGE_KEY = 'pb_saved_deliveries_v1'
const MAX_SAVED_ENTRIES = 10

export function normalizePhoneKey(value = '') {
  const digits = String(value ?? '').replace(/\D/g, '')
  if (!digits) return ''
  const stripped = digits.startsWith('00') && digits.length > 9 ? digits.slice(2) : digits
  if (stripped.startsWith('8801') && stripped.length === 13) return stripped.slice(2)
  if (stripped.startsWith('880') && stripped.length === 13) return stripped.slice(2)
  return stripped
}

const cleanAddressWithoutCity = (address = '', city = '') => {
  const raw = String(address ?? '').trim()
  const c = String(city ?? '').trim()
  if (!raw || !c) return raw
  const suffix = `, ${c}`
  if (raw.toLowerCase().endsWith(suffix.toLowerCase())) {
    return raw.slice(0, -suffix.length).trim()
  }
  return raw
}

const inferArea = (order) => {
  const loc = String(order?.deliveryInfo?.location || '').trim().toLowerCase()
  if (loc === 'inside' || loc === 'outside') return loc
  const text = `${order?.deliveryInfo?.locationLabel || ''} ${order?.delivery || ''}`.toLowerCase()
  if (text.includes('outside')) return 'outside'
  if (text.includes('inside')) return 'inside'
  return ''
}

export function extractDeliveryFromOrder(order) {
  if (!order || typeof order !== 'object') return null
  const c = order.customer ?? {}
  const d = order.deliveryInfo ?? {}
  const city = String(d.city ?? '').trim()
  const rawAddress = String(d.address || c.deliveryAddress || c.address || '').trim()
  const address = cleanAddressWithoutCity(rawAddress, city)
  const recipient = String(c.recipient || d.recipient || c.name || '').trim()
  const name = String(c.name || c.ordererName || recipient || '').trim()
  const deliveryPhone = String(c.deliveryPhone || d.phone || c.phone || '').trim()
  const whatsapp = String(c.whatsapp || c.phone || deliveryPhone || '').trim()
  const instagram = String(c.instagram || '').trim().replace(/^@+/, '')
  const area = inferArea(order)

  if (!deliveryPhone && !whatsapp && !address) return null
  return {
    name,
    recipient: recipient || name,
    deliveryPhone,
    whatsapp,
    instagram,
    address,
    city,
    area,
    savedAt: order.createdAt || new Date().toISOString(),
  }
}

export function findReturningCustomerInOrders(orders = [], phoneInput = '') {
  const target = normalizePhoneKey(phoneInput)
  if (target.length < 10 || !Array.isArray(orders) || !orders.length) return null

  const matches = []
  for (const order of orders) {
    if (!order || typeof order !== 'object') continue
    const c = order.customer ?? {}
    const d = order.deliveryInfo ?? {}
    const candidates = [c.deliveryPhone, d.phone, c.whatsapp, c.phone, order.customerPhone]
      .map(normalizePhoneKey)
      .filter(Boolean)
    if (candidates.includes(target)) matches.push(order)
  }

  if (!matches.length) return null
  matches.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  const latest = matches[0]
  const extracted = extractDeliveryFromOrder(latest)
  if (!extracted) return null

  return {
    ...extracted,
    orderCount: matches.length,
    lastOrderId: latest.id || '',
    lastOrderDate: latest.createdAt || '',
    source: 'orders',
  }
}

function readSavedEntries() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeSavedEntries(entries) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_SAVED_ENTRIES)))
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

export function rememberSavedDelivery(record) {
  if (!record || typeof record !== 'object') return
  const deliveryPhone = String(record.deliveryPhone || record.phone || '').trim()
  const whatsapp = String(record.whatsapp || record.phone || deliveryPhone || '').trim()
  const phoneKey = normalizePhoneKey(deliveryPhone)
  const whatsappKey = normalizePhoneKey(whatsapp)
  if (!phoneKey && !whatsappKey) return

  const city = String(record.city || '').trim()
  const entry = {
    name: String(record.name || record.recipient || '').trim(),
    recipient: String(record.recipient || record.name || '').trim(),
    deliveryPhone,
    whatsapp,
    instagram: String(record.instagram || '').trim().replace(/^@+/, ''),
    address: cleanAddressWithoutCity(record.address || '', city),
    city,
    area: record.area === 'inside' || record.area === 'outside' ? record.area : '',
    phoneKey,
    whatsappKey,
    savedAt: new Date().toISOString(),
  }

  const existing = readSavedEntries().filter((item) => {
    const samePrimary = phoneKey && item.phoneKey && item.phoneKey === phoneKey
    const sameWa = !phoneKey && whatsappKey && item.whatsappKey && item.whatsappKey === whatsappKey
    return !samePrimary && !sameWa
  })
  writeSavedEntries([entry, ...existing])
}

export function findSavedDeliveryByPhone(phoneInput = '') {
  const target = normalizePhoneKey(phoneInput)
  if (target.length < 10) return null
  const entries = readSavedEntries()
  const match = entries.find((item) => {
    const pKey = item.phoneKey || normalizePhoneKey(item.deliveryPhone)
    const wKey = item.whatsappKey || normalizePhoneKey(item.whatsapp)
    return pKey === target || wKey === target
  })
  return match ? { ...match, source: 'device' } : null
}

export function getLastSavedDelivery() {
  const entries = readSavedEntries()
  return entries[0] ? { ...entries[0], source: 'device' } : null
}

export function lookupDeliveryByPhone(phoneInput = '', ownOrders = []) {
  const fromOrders = findReturningCustomerInOrders(ownOrders, phoneInput)
  if (fromOrders) return fromOrders
  return findSavedDeliveryByPhone(phoneInput)
}
