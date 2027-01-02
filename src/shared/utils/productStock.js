// Single source of truth for product-level Stock Out status across the Main Website,
// Guest Order (/order-form), Cart checkout, Admin Panel, and Cloudflare Worker.

export const STOCK_PRODUCTS = [
  { key: 'magazines', label: 'Magazine', route: '/magazines', manualCardId: 'magazines' },
  { key: 'frames', label: 'Frames', route: '/frame', manualCardId: 'frames' },
  { key: 'polaroids', label: 'Polaroids', route: '/polaroids', manualCardId: 'polaroids' },
  { key: 'photoStrip', label: 'Photo Strip', route: '/photo-strip', manualCardId: 'photoStrip' },
  { key: 'miniMagazines', label: 'Mini Pocket Magazine', route: '/mini-magazines', manualCardId: 'miniMagazines' },
  { key: 'songBooks', label: 'Song Books', route: '/song-books', manualCardId: 'songBooks' },
  { key: 'giftCards', label: 'Gift Card', route: '/gift-card', manualCardId: 'giftCards' },
  { key: 'wishCards', label: 'Wish Card', route: '/wish-card', manualCardId: 'wishCards' },
  { key: 'sticker', label: 'Sticker', route: '/sticker', manualCardId: 'addon-sticker' },
]

export const DEFAULT_STOCK_OUT_NOTE = 'Currently out of stock. Check back soon!'

const ID_TO_STOCK_KEY = {
  magazine: 'magazines',
  magazines: 'magazines',
  'custom-magazine': 'magazines',
  frame: 'frames',
  frames: 'frames',
  polaroid: 'polaroids',
  polaroids: 'polaroids',
  'photo-strip': 'photoStrip',
  photoStrip: 'photoStrip',
  'mini-magazine': 'miniMagazines',
  'mini-magazines': 'miniMagazines',
  'mini-pocket-magazine': 'miniMagazines',
  'pocket-magazine': 'miniMagazines',
  miniMagazines: 'miniMagazines',
  'song-book': 'songBooks',
  'song-books': 'songBooks',
  songBooks: 'songBooks',
  'gift-card': 'giftCards',
  'gift-cards': 'giftCards',
  giftCards: 'giftCards',
  'wish-card': 'wishCards',
  'wish-cards': 'wishCards',
  wishCards: 'wishCards',
  sticker: 'sticker',
  stickers: 'sticker',
}

export function normalizeProductStock(raw) {
  if (!raw || typeof raw !== 'object') return {}
  const source = raw.products && typeof raw.products === 'object' ? raw.products : raw
  const out = {}
  for (const [key, entry] of Object.entries(source)) {
    if (!key || !entry || typeof entry !== 'object') continue
    if (typeof entry.stockOut !== 'boolean' && !entry.note && !entry.updatedAt) continue
    out[key] = {
      stockOut: Boolean(entry.stockOut),
      note: String(entry.note ?? '').trim().slice(0, 200),
      updatedAt: String(entry.updatedAt ?? ''),
    }
  }
  return out
}

export function stockKeyForProductId(id) {
  const clean = String(id ?? '').trim()
  if (!clean) return ''
  if (clean.startsWith('addon-')) return stockKeyForProductId(clean.slice(6))
  return ID_TO_STOCK_KEY[clean] ?? ID_TO_STOCK_KEY[clean.toLowerCase()] ?? clean
}

export function stockKeyForRoute(to = '') {
  const clean = String(to ?? '').trim().replace(/^https?:\/\/[^/]+/i, '').split(/[?#]/)[0].replace(/\/+$/, '')
  if (!clean || clean === '/') return ''
  const segments = clean.replace(/^\/+/, '').split('/')
  if (segments[0] === 'products' && segments[1]) return stockKeyForProductId(segments[1])
  return stockKeyForProductId(segments[0])
}

export function stockKeyForCartItem(item) {
  if (!item) return ''
  const kind = String(item.kind ?? '').trim().toLowerCase()
  if (kind && ID_TO_STOCK_KEY[kind]) return ID_TO_STOCK_KEY[kind]
  const idKey = stockKeyForProductId(item.id)
  if (idKey) return idKey
  return stockKeyForRoute(item.to)
}

export function stockKeyForManualType(type, productId = '') {
  if (type === 'catalog-addon') return stockKeyForProductId(productId)
  return stockKeyForProductId(type)
}

export function stockKeyForManualCardId(cardId) {
  return stockKeyForProductId(cardId)
}

export function isProductStockOut(stockMap, key) {
  const resolved = stockKeyForProductId(key)
  if (!resolved || !stockMap) return false
  return Boolean(stockMap[resolved]?.stockOut)
}

export function isItemInactive(item) {
  return Boolean(item && String(item.status ?? '').trim().toLowerCase() === 'inactive')
}

export function areAllItemsInactive(items) {
  return Array.isArray(items) && items.length > 0 && items.every(isItemInactive)
}

export function stockOutNote(stockMap, key) {
  const resolved = stockKeyForProductId(key)
  const note = resolved ? String(stockMap?.[resolved]?.note ?? '').trim() : ''
  return note || DEFAULT_STOCK_OUT_NOTE
}

export function stockProductLabel(key, fallback = 'This product') {
  const resolved = stockKeyForProductId(key)
  return STOCK_PRODUCTS.find((item) => item.key === resolved)?.label || fallback
}

export function countStockOutProducts(stockMap) {
  return Object.values(normalizeProductStock(stockMap)).filter((entry) => entry.stockOut).length
}
