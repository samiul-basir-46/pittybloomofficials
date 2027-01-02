import { store } from './storage'
import { bookStore } from './bookStore'
import { deleteCatalogImage } from './catalogImageStore'
import { bestSelling, moreProducts } from '../../pages/home/data'
import { magazines } from '../../pages/magazines/data'
import { songBooks } from '../../pages/song-book/data'
import { SIZES } from '../../pages/magazine-detail/data'
import { products } from '../../pages/products/data'
import { frameProducts } from '../../pages/frame/data'
import { addons } from '../../pages/addons/data'
import { ORDER_DEFAULTS, OCCASIONS } from '../../pages/order/data'
import { faqs } from '../../pages/faq/data'
import { policies } from '../../pages/policy/data'
import { navLinks } from '../layout/navLinks'
import { ABOUT_LAYOUT, SITE } from '../config/site'
import { frameSizeIdFor, parseFrameBorderColors } from '../utils/frameSizeMapping'
import { parseOptions } from '../utils/options'
import { requiredAdvanceFor } from '../utils/advancePayment'
import { appendTrackingHistory } from '../utils/steadfastTracking'
import { MANUAL_ORDER_CATALOG_DEFAULTS } from '../../pages/manual-order/catalog'
import { normalizeProductStock } from '../utils/productStock'
import {
  DEFAULT_MAGAZINE_BUILDER_CONFIG,
  normalizeMagazineBuilderConfig,
  normalizeMagazineTemplate,
  sortMagazineTemplates,
} from '../utils/magazineTemplates'
import { extractDeliveryFromOrder, rememberSavedDelivery } from '../utils/customerAutofill'
import { adminAuth, adminDb, auth, db, firebaseConfigured } from './firebaseClient'
import { collection as fsCollection, deleteDoc, doc, documentId, getDoc, getDocs, onSnapshot, orderBy, query, runTransaction, setDoc, updateDoc, where } from 'firebase/firestore'

const collection = (key, seed, sort = (items) => items) => ({
  list: async () => sort(await store.get(key, seed)),
  save: async (item) => {
    const items = await store.get(key, seed)
    const exists = items.some((i) => i.id === item.id)
    return store.set(key, exists ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item])
  },
  remove: async (id) => store.set(key, (await store.get(key, seed)).filter((i) => i.id !== id)),
})

export const bestSellingApi = collection('bestSelling', bestSelling)
const sortMoreProducts = (items) => items
  .map((item, index) => ({ ...item, order: Number.isFinite(Number(item.order)) ? Number(item.order) : (index + 1) * 10 }))
  .sort((a, b) => a.order - b.order)
const moreProductsCollection = collection('moreProducts', moreProducts, sortMoreProducts)
const SONG_BOOK_TILE_ID = 'song-books'
const isSongBookTile = (item) => item.id === SONG_BOOK_TILE_ID || item.to === '/song-books'
const songBookTile = (book) => ({ id: SONG_BOOK_TILE_ID, name: 'Song Books', image: book.image || '/images/products/song-book.jpg', to: '/song-books' })
const SONG_BOOK_TILE_MIGRATION_KEY = 'moreProductsSongBookSeeded'
const MINI_TILE_ID = 'mini-magazines'
const MINI_TILE_MIGRATION_KEY = 'moreProductsMiniMagazineSeeded'
const isMiniTile = (item) => item.id === MINI_TILE_ID || ['/mini-magazines', '/pocket-magazine'].includes(String(item.to || '').replace(/\/+$/, ''))
const normalizeMiniTile = (item) => isMiniTile(item)
  ? { ...item, id: MINI_TILE_ID, name: item.name || 'Mini Pocket Magazine', to: '/mini-magazines' }
  : item
const GIFT_TILE_ID = 'gift-card'
const isGiftTile = (item) => item.id === GIFT_TILE_ID || ['/gift-card', '/gift-cards'].includes(String(item.to || '').replace(/\/+$/, ''))
const WISH_TILE_ID = 'wish-card'
const isWishTile = (item) => item.id === WISH_TILE_ID || ['/wish-card', '/wish-cards'].includes(String(item.to || '').replace(/\/+$/, ''))
const isPhotoStripTile = (item) => item.id === 'photo-strip' || ['/photo-strip', '/products/photo-strip'].includes(String(item.to || '').replace(/\/+$/, ''))
export const moreProductsApi = {
  ...moreProductsCollection,
  save: async (item) => {
    const items = await moreProductsCollection.list()
    if (isPhotoStripTile(item) && items.some((existing) => existing.id !== item.id && isPhotoStripTile(existing))) {
      throw new Error('Photo Strip can appear only once on the home page.')
    }
    let tile = { ...item, name: item.name || item.homeName || '' }
    if (isMiniTile(tile)) {
      tile = { ...normalizeMiniTile(tile), ...(tile.homeName ? { homeName: tile.homeName } : {}), ...(tile.homeImage ? { homeImage: tile.homeImage } : {}) }
      // Collapse old/duplicate Pocket Magazine links onto the single catalog page.
      for (const existing of items.filter((row) => isMiniTile(row) && row.id !== tile.id)) await moreProductsCollection.remove(existing.id)
    }
    if (isGiftTile(tile)) {
      tile = { ...tile, id: GIFT_TILE_ID, name: tile.name || 'Gift Card', to: '/gift-card' }
      for (const existing of items.filter((row) => isGiftTile(row) && row.id !== tile.id)) await moreProductsCollection.remove(existing.id)
    }
    if (isWishTile(tile)) {
      tile = { ...tile, id: WISH_TILE_ID, name: tile.name || 'Wish Card', to: '/wish-card' }
      for (const existing of items.filter((row) => isWishTile(row) && row.id !== tile.id)) await moreProductsCollection.remove(existing.id)
    }
    return moreProductsCollection.save(isPhotoStripTile(tile) ? { ...tile, to: '/photo-strip' } : tile)
  },
  list: async () => {
    let items = (await moreProductsCollection.list()).map(normalizeMiniTile)
    if (!(await store.get(SONG_BOOK_TILE_MIGRATION_KEY, false))) {
      if (items.some(isSongBookTile)) {
        try { await store.set(SONG_BOOK_TILE_MIGRATION_KEY, true) } catch { /* visitors cannot write */ }
      } else {
        const book = (await getSongBooks().catch(() => []))[0]
        if (book) {
          const tile = songBookTile(book)
          try { await moreProductsCollection.save(tile); await store.set(SONG_BOOK_TILE_MIGRATION_KEY, true) } catch { /* visitors cannot write; show the tile anyway */ }
          items = sortMoreProducts([...items, { ...tile, order: (items.length + 1) * 10 }])
        }
      }
    }
    // Keep the catalog reachable even when the original one-time seed ran before designs were added.
    const mini = (await getMiniMagazines().catch(() => []))[0]
    if (mini) {
      let miniTile = items.find(isMiniTile)
      if (!miniTile) {
        miniTile = { id: MINI_TILE_ID, name: 'Mini Pocket Magazine', image: mini.image || '', to: '/mini-magazines', order: (items.length + 1) * 10 }
        try { await moreProductsCollection.save(miniTile); await store.set(MINI_TILE_MIGRATION_KEY, true) } catch { /* visitors cannot write; show the tile anyway */ }
        items = sortMoreProducts([...items, miniTile])
      } else {
        miniTile = { ...miniTile, image: miniTile.homeImage || miniTile.image || mini.image || '' }
        items = items.map((item) => isMiniTile(item) ? miniTile : item)
        if (!(await store.get(MINI_TILE_MIGRATION_KEY, false))) await store.set(MINI_TILE_MIGRATION_KEY, true).catch(() => {})
      }
    } else {
      items = items.filter((item) => !isMiniTile(item))
    }
    // Gift Card: the home tile appears as soon as a priced gift card exists, and goes away when none is available.
    const giftCard = (await getGiftCards().catch(() => []))[0]
    if (giftCard) {
      const existing = items.find(isGiftTile)
      if (!existing) {
        const giftTile = { id: GIFT_TILE_ID, name: giftCard.title || 'Gift Card', image: giftCard.image || '', to: '/gift-card', order: (items.length + 1) * 10 }
        try { await moreProductsCollection.save(giftTile) } catch { /* visitors cannot write; show the tile anyway */ }
        items = sortMoreProducts([...items, giftTile])
      } else {
        items = items.map((item) => isGiftTile(item) ? { ...item, to: '/gift-card', image: item.homeImage || item.image || giftCard.image || '' } : item)
      }
    } else {
      items = items.filter((item) => !isGiftTile(item))
    }
    const wishCard = (await getWishCards().catch(() => []))[0]
    if (wishCard) {
      const existing = items.find(isWishTile)
      if (!existing) {
        const wishTile = { id: WISH_TILE_ID, name: wishCard.title || 'Wish Card', image: wishCard.image || '', to: '/wish-card', order: (items.length + 1) * 10 }
        try { await moreProductsCollection.save(wishTile) } catch { /* visitors cannot write; show the tile anyway */ }
        items = sortMoreProducts([...items, wishTile])
      } else {
        items = items.map((item) => isWishTile(item) ? { ...item, to: '/wish-card', image: item.homeImage || item.image || wishCard.image || '' } : item)
      }
    } else {
      items = items.filter((item) => !isWishTile(item))
    }
    const [shop, frames, polaroids] = await Promise.all([
      productsApi.list().catch(() => []),
      getFrameProducts().catch(() => []),
      getPolaroidProducts().catch(() => []),
    ])
    let photoStripSeen = false
    return items.map((tile) => {
      if (isPhotoStripTile(tile)) {
        if (photoStripSeen) return null
        photoStripSeen = true
        tile = { ...tile, to: '/photo-strip' }
      }
      const path = String(tile.to || '').replace(/\/+$/, '')
      const product = shop.find((item) => path === `/${item.id}` || path === `/products/${item.id}`)
      const canonical = path === '/frame' ? frames[0] : path === '/polaroids' ? polaroids[0] : product
      const ownName = String(tile.homeName || '').trim() // name chosen in Admin → Home page products wins over the catalog name
      const own = String(tile.homeImage || '').trim() // picture chosen in Admin → Home page products wins over the catalog picture
      return canonical ? { ...tile, name: ownName || canonical.title || canonical.name || tile.name, image: own || canonical.image || tile.image } : { ...tile, ...(ownName ? { name: ownName } : {}), ...(own ? { image: own } : {}) }
    }).filter((tile) => {
      if (!tile) return false
      const path = String(tile.to || '').replace(/\/+$/, '')
      if (path === '/sticker' || path === '/products/sticker') return shop.some((item) => item.id === 'sticker')
      if (path !== '/photo-strip' && path !== '/products/photo-strip') return true
      const product = shop.find((item) => item.id === 'photo-strip')
      return Array.isArray(product?.designs) && product.designs.some((design) => design?.id && design.image)
    })
  },
}
const magazinesCollection = collection('magazines', magazines)
const songBooksCollection = collection('songBooks', songBooks, (items) => [...items].sort((a, b) => Number(a.order ?? 99) - Number(b.order ?? 99)))
export const songBooksApi = {
  ...songBooksCollection,
  list: async () => (await songBooksCollection.list()).map((book) => {
    const { preview12, preview16, ...current } = book
    return { ...current, previewBook: current.previewBook ?? preview12 ?? preview16 ?? null }
  }),
  save: async (item) => {
    const previous = (await songBooksCollection.list()).find((book) => book.id === item.id)
    const { preview12, preview16, ...current } = item
    current.previewBook ??= preview12 ?? preview16 ?? null
    const result = await songBooksCollection.save(current)
    for (const field of ['image', 'backImage']) {
      if (previous?.[field] && previous[field] !== current[field]) await deleteCatalogImage(previous[field]).catch(() => {})
    }
    const oldPreviewKeys = new Set([previous?.previewBook?.key, previous?.preview12?.key, previous?.preview16?.key].filter(Boolean))
    for (const key of oldPreviewKeys) {
      if (key !== current.previewBook?.key) await bookStore.remove(key).catch(() => {})
    }
    return result
  },
  remove: async (id) => {
    const previous = (await songBooksCollection.list()).find((book) => book.id === id)
    const result = await songBooksCollection.remove(id)
    for (const field of ['image', 'backImage']) {
      if (previous?.[field]) await deleteCatalogImage(previous[field]).catch(() => {})
    }
    const previewKeys = new Set([previous?.previewBook?.key, previous?.preview12?.key, previous?.preview16?.key].filter(Boolean))
    for (const key of previewKeys) await bookStore.remove(key).catch(() => {})
    return result
  },
}
export const getSongBooks = async () => songBooksApi.list()
export const getSongBook = async (id) => (await songBooksApi.list()).find((item) => item.id === id) ?? null
// Filter names on the Magazines page (Couple, Birthday, Personal…). Admin → Magazine filters adds, renames or removes them.
export const magazineCategoriesApi = collection('magazineCategories', [
  { id: 'couple', name: 'Couple', order: 10 },
  { id: 'birthday', name: 'Birthday', order: 20 },
  { id: 'personal', name: 'Personal', order: 30 },
], (items) => [...items].sort((a, b) => Number(a.order ?? 99) - Number(b.order ?? 99)))
export const getMagazineCategories = magazineCategoriesApi.list
export const magazineCategoryIds = (magazine, categories = []) => {
  if (Array.isArray(magazine?.categories)) return magazine.categories
  // Magazines saved before filters existed are matched by the filter name in their title until an admin picks filters.
  const title = String(magazine?.title ?? '').toLowerCase()
  return categories.filter((category) => category.name && title.includes(String(category.name).toLowerCase())).map((category) => category.id)
}
export const magazinesApi = {
  ...magazinesCollection,
  save: async (item) => {
    const previous = (await magazinesCollection.list()).find((magazine) => magazine.id === item.id)
    const result = await magazinesCollection.save(item)
    if (previous?.book?.key && previous.book.key !== item.book?.key) {
      await bookStore.remove(previous.book.key).catch(() => {})
    }
    return result
  },
  remove: async (id) => {
    const previous = (await magazinesCollection.list()).find((magazine) => magazine.id === id)
    const result = await magazinesCollection.remove(id)
    if (previous?.book?.key) await bookStore.remove(previous.book.key).catch(() => {})
    return result
  },
}
// Stored under a new key: the old 'sizes' list used a different layout (no A4/A5), so it is left untouched.
const sizesCollection = collection('printSizes', SIZES, (items) =>
  [...items].sort((a, b) => (a.format ?? '').localeCompare(b.format ?? '') || a.pages - b.pages),
)
export const sizesApi = { ...sizesCollection, saveAll: (items) => store.set('printSizes', items) }
export const occasionsApi = collection('occasions', OCCASIONS, (items) => [...items].sort((a, b) => (a.order ?? 99) - (b.order ?? 99)))
const storedProductsApi = collection('products', products)
const CONFIGURABLE_PRODUCT_KEYS = { 'photo-strip': 'photoStripConfigured', sticker: 'stickerConfigured' }
export const productsApi = {
  ...storedProductsApi,
  list: async () => {
    const items = await storedProductsApi.list()
    const configured = Object.fromEntries(await Promise.all(Object.entries(CONFIGURABLE_PRODUCT_KEYS).map(async ([id, key]) => [id, await store.get(key, false)])))
    return items.filter((item) => !CONFIGURABLE_PRODUCT_KEYS[item.id] || configured[item.id])
  },
  save: async (item) => {
    const result = await storedProductsApi.save(item)
    const key = CONFIGURABLE_PRODUCT_KEYS[item.id]
    if (key) await store.set(key, true)
    return result
  },
  remove: async (id) => {
    const result = await storedProductsApi.remove(id)
    const key = CONFIGURABLE_PRODUCT_KEYS[id]
    if (key) await store.set(key, false)
    return result
  },
}
export const frameProductsApi = collection('frameProducts', frameProducts, (items) => [...items].sort((a, b) => Number(a.order ?? 99) - Number(b.order ?? 99)))
export const addonsApi = collection('addons', addons)
const localOrdersApi = collection('orders', [], (items) => [...items].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))))
const STATUS_HISTORY_LABEL = {
  New: 'Order placed.',
  Confirmed: 'Order confirmed by admin.',
  'In production': 'Order moved to preparing / production.',
  Shipped: 'Order marked as dispatched.',
  Delivered: 'Order marked as delivered.',
  Cancelled: 'Order cancelled by admin.',
}
const changeLocalOrderStatus = async (id, status, fields = {}) => {
  const order = (await localOrdersApi.list()).find((item) => item.id === id)
  if (!order) throw new Error('Order not found.')
  const changedAt = fields.statusUpdatedAt || new Date().toISOString()
  const trackingHistory = fields.trackingHistory ?? appendTrackingHistory(order.trackingHistory, {
    status,
    timestamp: changedAt,
    source: 'Admin',
    description: STATUS_HISTORY_LABEL[status] || `Order status changed to ${status}.`,
  })
  return localOrdersApi.save({ ...order, ...fields, status, statusUpdatedAt: changedAt, trackingHistory })
}
const dhakaOrderDay = (date = new Date()) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en', {
    timeZone: 'Asia/Dhaka', year: '2-digit', month: '2-digit', day: '2-digit',
  }).formatToParts(date).map(({ type, value }) => [type, value]))
  return `${parts.year}${parts.month}${parts.day}`
}
const nextLocalOrderId = async (prefix = '') => {
  const day = dhakaOrderDay()
  const orders = await localOrdersApi.list()
  const pattern = new RegExp(`^PB-${day}-${prefix}(\\d+)$`)
  const highest = orders.reduce((max, order) => {
    const match = order.id?.match(pattern)
    return match ? Math.max(max, Number(match[1])) : max
  }, 0)
  return `PB-${day}-${prefix}${String(highest + 1).padStart(2, '0')}`
}
const withoutUndefined = (value) => JSON.parse(JSON.stringify(value ?? {}))
const requireSignedIn = () => {
  if (!auth?.currentUser) throw new Error('Sign in to your customer account before placing an order.')
  return auth.currentUser
}
const customerOrderQueries = (user) => {
  const ref = fsCollection(db, 'orders')
  const queries = [
    query(ref, where('ownerUid', '==', user.uid)),
    query(ref, where('customer.uid', '==', user.uid)),
  ]
  const email = String(user.email || '').trim().toLowerCase()
  if (email) {
    queries.push(query(ref, where('customer.email', '==', email)))
    queries.push(query(ref, where('customer.contactEmail', '==', email)))
  }
  return queries
}
const customerOrdersFromSnapshots = (snapshots) => [...new Map(
  snapshots.flatMap((snapshot) => snapshot.docs.map((entry) => [entry.id, entry.data()])),
).values()].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
const claimMatchingLegacyOrders = async (orders, user) => {
  const email = String(user.email || '').trim().toLowerCase()
  return Promise.all(orders.map(async (order) => {
    const orderEmail = String(order.customer?.email || order.customer?.contactEmail || '').trim().toLowerCase()
    const belongsByIdentity = order.ownerUid === user.uid || order.customer?.uid === user.uid
    if (!belongsByIdentity && (!email || orderEmail !== email)) return null
    if (order.ownerUid !== user.uid || order.customer?.uid !== user.uid) {
      const claimed = { ...order, ownerUid: user.uid, customer: { ...order.customer, uid: user.uid } }
      await setDoc(doc(db, 'orders', order.id), claimed)
      return claimed
    }
    return order
  })).then((ordersForUser) => ordersForUser.filter(Boolean))
}
export const ordersApi = !firebaseConfigured ? {
  ...localOrdersApi,
  listMine: async () => localOrdersApi.list(),
  mine: async () => localOrdersApi.list(),
  watchAdmin: (onChange, onError) => {
    let active = true
    void localOrdersApi.list().then((orders) => { if (active) onChange(orders) }).catch((error) => { if (active) onError?.(error) })
    return () => { active = false }
  },
  watch: (onChange) => {
    let active = true
    void localOrdersApi.list().then((orders) => { if (active) onChange(orders) })
    return () => { active = false }
  },
  watchOne: (id, onChange) => {
    let active = true
    void localOrdersApi.list().then((orders) => { if (active) onChange(orders.find((order) => order.id === id) ?? null) })
    return () => { active = false }
  },
  watchPublicById: (id, onChange) => {
    const clean = String(id || '').trim().replace(/^#+/, '').toUpperCase()
    if (!clean) { onChange(null); return () => {} }
    let active = true
    void localOrdersApi.list().then((orders) => { if (active) onChange(orders.find((order) => String(order.id || '').toUpperCase() === clean) ?? null) })
    return () => { active = false }
  },
  updateStatus: changeLocalOrderStatus,
  recordShipment: async (id, fields) => {
    const order = (await localOrdersApi.list()).find((item) => item.id === id)
    if (!order) throw new Error('Order not found.')
    return localOrdersApi.save({ ...order, ...withoutUndefined(fields) })
  },
  place: async (order) => {
    const id = await nextLocalOrderId()
    const total = Math.max(0, Math.round(Number(order.total) || 0))
    const advanceRequired = requiredAdvanceFor(order)
    const saved = { ...order, id, advanceRequired, advancePaid: Number(order.advancePaid) || 0, remainingDue: Math.max(0, total - (Number(order.advancePaid) || 0)), paymentStatus: order.paymentStatus || 'not_submitted' }
    await localOrdersApi.save(saved)
    return saved
  },
  createManual: async (order) => {
    const id = await nextLocalOrderId('M')
    const saved = { ...order, id }
    await localOrdersApi.save(saved)
    return saved
  },
  placeCustomMagazine: async (order) => {
    const id = await nextLocalOrderId('BM')
    const now = order.createdAt || new Date().toISOString()
    const total = Math.max(0, Math.round(Number(order.total) || 0))
    const advanceRequired = requiredAdvanceFor(order)
    const trackingHistory = appendTrackingHistory(order.trackingHistory, {
      status: order.status || 'New',
      timestamp: now,
      source: 'Customer',
      description: 'Custom Build Your Own Magazine order placed.',
    })
    const saved = withoutUndefined({
      ...order,
      id,
      status: order.status || 'New',
      createdAt: now,
      statusUpdatedAt: now,
      trackingHistory,
      advanceRequired,
      advancePaid: Number(order.advancePaid) || 0,
      remainingDue: Math.max(0, total - (Number(order.advancePaid) || 0)),
      paymentStatus: order.paymentStatus || 'not_submitted',
    })
    await localOrdersApi.save(saved)
    return saved
  },
} : {
  list: async () => {
    const ref = fsCollection(adminDb, 'orders')
    const snapshot = await getDocs(query(ref, orderBy('createdAt', 'desc')))
    const remote = snapshot.docs.map((d) => d.data())
    const known = new Set(remote.map((order) => order.id))
    // Bring this browser's pre-Firestore orders into the shared admin queue once.
    for (const legacy of await localOrdersApi.list()) {
      if (known.has(legacy.id)) continue
      const imported = { ...legacy, ownerUid: legacy.ownerUid || 'legacy-local-order' }
      await setDoc(doc(adminDb, 'orders', imported.id), imported)
      remote.push(imported)
    }
    return remote.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  },
  watchAdmin: (onChange, onError) => {
    let active = true
    let unsubscribe = () => {}
    void (async () => {
      const ref = fsCollection(adminDb, 'orders')
      const orderQuery = query(ref, orderBy('createdAt', 'desc'))
      const snapshot = await getDocs(orderQuery)
      const known = new Set(snapshot.docs.map((entry) => entry.id))
      for (const legacy of await localOrdersApi.list()) {
        if (known.has(legacy.id)) continue
        const imported = { ...legacy, ownerUid: legacy.ownerUid || 'legacy-local-order' }
        await setDoc(doc(adminDb, 'orders', imported.id), imported)
      }
      if (!active) return
      unsubscribe = onSnapshot(orderQuery, (current) => {
        onChange(current.docs.map((entry) => entry.data()))
      }, onError)
    })().catch((error) => { if (active) onError?.(error) })
    return () => { active = false; unsubscribe() }
  },
  listMine: async () => {
    const user = requireSignedIn()
    const snapshots = await Promise.all(customerOrderQueries(user).map((customerQuery) => getDocs(customerQuery)))
    return claimMatchingLegacyOrders(customerOrdersFromSnapshots(snapshots), user)
  },
  mine: async () => {
    const user = requireSignedIn()
    const snapshots = await Promise.all(customerOrderQueries(user).map((customerQuery) => getDocs(customerQuery)))
    return claimMatchingLegacyOrders(customerOrdersFromSnapshots(snapshots), user)
  },
  watch: (onChange, onError) => {
    const user = requireSignedIn()
    const queries = customerOrderQueries(user)
    const snapshots = new Map()
    let closed = false
    let seq = 0
    const unsubscribers = queries.map((customerQuery, index) => onSnapshot(customerQuery, (snapshot) => {
      snapshots.set(index, snapshot)
      if (snapshots.size === queries.length) {
        const currentSeq = ++seq
        void claimMatchingLegacyOrders(customerOrdersFromSnapshots([...snapshots.values()]), user)
          .then((orders) => { if (!closed && currentSeq === seq) onChange(orders) })
          .catch((error) => { if (!closed) onError?.(error) })
      }
    }, onError))
    return () => { closed = true; unsubscribers.forEach((unsubscribe) => unsubscribe()) }
  },
  watchOne: (id, onChange, onError) => {
    requireSignedIn()
    return onSnapshot(doc(db, 'orders', id), (snapshot) => onChange(snapshot.exists() ? snapshot.data() : null), onError)
  },
  watchPublicById: (id, onChange, onError) => {
    const clean = String(id || '').trim().replace(/^#+/, '').toUpperCase()
    if (!clean || clean.includes('/')) { onChange(null); return () => {} }
    return onSnapshot(doc(db, 'orders', clean), (snapshot) => onChange(snapshot.exists() ? snapshot.data() : null), onError)
  },
  updateStatus: async (id, status, fields = {}) => {
    const changedAt = fields.statusUpdatedAt || new Date().toISOString()
    const localOrder = (await localOrdersApi.list()).find((order) => order.id === id)
    if (localOrder) {
      const localHistory = fields.trackingHistory ?? appendTrackingHistory(localOrder.trackingHistory, {
        status,
        timestamp: changedAt,
        source: 'Admin',
        description: STATUS_HISTORY_LABEL[status] || `Order status changed to ${status}.`,
      })
      await localOrdersApi.save({ ...localOrder, ...fields, status, statusUpdatedAt: changedAt, trackingHistory: localHistory })
    }
    const ref = doc(adminDb, 'orders', id)
    let trackingHistory = fields.trackingHistory
    if (!trackingHistory) {
      try {
        const snapshot = await getDoc(ref)
        const existingHistory = snapshot.exists() ? snapshot.data()?.trackingHistory : []
        trackingHistory = appendTrackingHistory(existingHistory, {
          status,
          timestamp: changedAt,
          source: 'Admin',
          description: STATUS_HISTORY_LABEL[status] || `Order status changed to ${status}.`,
        })
      } catch {
        // Still update the status even if reading existing history fails.
      }
    }
    await updateDoc(ref, {
      ...fields,
      status,
      statusUpdatedAt: changedAt,
      ...(trackingHistory ? { trackingHistory } : {}),
    })
  },
  save: async (order) => {
    const ref = doc(adminDb, 'orders', order.id)
    const existing = await getDoc(ref)
    const user = adminAuth?.currentUser
    const next = existing.exists()
      ? {
          ...order,
          // Guest/manual orders are created by the Worker without an ownerUid; `undefined` makes Firestore reject the write.
          ownerUid: existing.data().ownerUid ?? order.ownerUid ?? user?.uid ?? 'admin',
          customer: {
            ...order.customer,
            ...((existing.data().customer?.uid ?? order.customer?.uid)
              ? { uid: existing.data().customer?.uid ?? order.customer?.uid }
              : {}),
          },
        }
      : {
          ...order,
          ownerUid: order.ownerUid || user?.uid || 'admin',
          customer: { ...order.customer, uid: order.customer?.uid || user?.uid || '', contactEmail: order.customer?.email || '', email: user?.email || '' },
        }
    const clean = withoutUndefined(next)
    await setDoc(ref, clean)
    return clean
  },
  // Allocates a short daily manual-order ID (PB-YYMMDD-M01, M02...) without colliding with website (01) or guest (G01) orders.
  createManual: async (order) => {
    const day = dhakaOrderDay()
    const prefix = `PB-${day}-M`
    const endPrefix = `PB-${day}-N`
    const ref = fsCollection(adminDb, 'orders')
    const snapshot = await getDocs(query(ref, where(documentId(), '>=', prefix), where(documentId(), '<', endPrefix)))
    const pattern = new RegExp(`^PB-${day}-M(\\d+)$`)
    const highest = snapshot.docs.reduce((max, entry) => {
      const match = entry.id.match(pattern)
      return match ? Math.max(max, Number(match[1]) || 0) : max
    }, 0)
    const user = adminAuth?.currentUser
    for (let attempt = 0; attempt < 25; attempt += 1) {
      const id = `PB-${day}-M${String(highest + 1 + attempt).padStart(2, '0')}`
      const targetRef = doc(adminDb, 'orders', id)
      const created = await runTransaction(adminDb, async (transaction) => {
        const existing = await transaction.get(targetRef)
        if (existing.exists()) return null
        const clean = withoutUndefined({
          ...order,
          id,
          ownerUid: order.ownerUid || user?.uid || 'admin',
          customer: {
            ...order.customer,
            ...(order.customer?.uid ? { uid: order.customer.uid } : {}),
            ...(order.customer?.email ? { email: order.customer.email, contactEmail: order.customer.email } : {}),
          },
        })
        transaction.set(targetRef, clean)
        return clean
      })
      if (created) return created
    }
    throw new Error('Could not assign a manual order number right now. Please try again.')
  },
  // Writes only the shipment fields so a courier hand-off never rewrites (or trips over) the rest of the order.
  recordShipment: async (id, fields) => {
    const clean = withoutUndefined(fields)
    const localOrder = (await localOrdersApi.list()).find((order) => order.id === id)
    if (localOrder) await localOrdersApi.save({ ...localOrder, ...clean })
    await updateDoc(doc(adminDb, 'orders', id), clean)
    return clean
  },
  place: async (order, requestKey) => {
    const user = requireSignedIn()
    if (!requestKey) throw new Error('Could not prepare a unique order request. Please try again.')
    const day = dhakaOrderDay()
    const counterRef = doc(db, 'orderSequences', day)
    const requestRef = doc(db, 'orderRequests', requestKey)
    let placedOrder

    await runTransaction(db, async (transaction) => {
      const requestSnapshot = await transaction.get(requestRef)
      if (requestSnapshot.exists()) {
        const savedRef = doc(db, 'orders', requestSnapshot.data().orderId)
        const savedSnapshot = await transaction.get(savedRef)
        if (!savedSnapshot.exists() || savedSnapshot.data().ownerUid !== user.uid) {
          throw new Error('The previous order attempt could not be verified. Please contact support before retrying.')
        }
        placedOrder = savedSnapshot.data()
        return
      }

      const sequenceSnapshot = await transaction.get(counterRef)
      const sequenceNumber = (sequenceSnapshot.exists() ? Number(sequenceSnapshot.data().count) : 0) + 1
      const id = `PB-${day}-${String(sequenceNumber).padStart(2, '0')}`
      const total = Math.max(0, Math.round(Number(order.total) || 0))
      const advanceRequired = requiredAdvanceFor(order)
      placedOrder = withoutUndefined({
        ...order,
        id,
        ownerUid: user.uid,
        sequenceDay: day,
        sequenceNumber,
        submissionKey: requestKey,
        advanceRequired,
        advancePaid: 0,
        remainingDue: total,
        paymentStatus: 'not_submitted',
        customer: { ...order.customer, uid: user.uid, contactEmail: order.customer?.email || '', email: user.email || '' },
      })

      transaction.set(counterRef, { count: sequenceNumber, lastOrderId: id, updatedAt: new Date().toISOString() })
      transaction.set(doc(db, 'orders', id), placedOrder)
      transaction.set(requestRef, { ownerUid: user.uid, orderId: id })
    })

    const savedDelivery = extractDeliveryFromOrder(placedOrder)
    if (savedDelivery) {
      rememberSavedDelivery(savedDelivery)
      customerProfileApi.save({
        name: savedDelivery.name,
        recipient: savedDelivery.recipient,
        phone: savedDelivery.whatsapp || savedDelivery.deliveryPhone,
        deliveryPhone: savedDelivery.deliveryPhone,
        instagram: savedDelivery.instagram,
        address: savedDelivery.address,
        city: savedDelivery.city,
        area: savedDelivery.area,
      }).catch(() => {})
    }

    return placedOrder
  },
  // Saves a Build Your Own Magazine order directly into the shared `orders` collection so Admin Panel
  // immediately receives all selected templates, page positions, Name/Notes, and configuration — works
  // for both signed-in customers and guest visitors.
  placeCustomMagazine: async (order) => {
    const day = dhakaOrderDay()
    const prefix = `PB-${day}-BM`
    const endPrefix = `PB-${day}-BN`
    const ref = fsCollection(db, 'orders')
    const snapshot = await getDocs(query(ref, where(documentId(), '>=', prefix), where(documentId(), '<', endPrefix)))
    const pattern = new RegExp(`^PB-${day}-BM(\\d+)$`)
    const highest = snapshot.docs.reduce((max, entry) => {
      const match = entry.id.match(pattern)
      return match ? Math.max(max, Number(match[1]) || 0) : max
    }, 0)
    const user = auth?.currentUser
    const now = order.createdAt || new Date().toISOString()
    const total = Math.max(0, Math.round(Number(order.total) || 0))
    const advanceRequired = requiredAdvanceFor(order)
    const trackingHistory = appendTrackingHistory(order.trackingHistory, {
      status: order.status || 'New',
      timestamp: now,
      source: 'Customer',
      description: 'Custom Build Your Own Magazine order placed.',
    })
    for (let attempt = 0; attempt < 25; attempt += 1) {
      const id = `PB-${day}-BM${String(highest + 1 + attempt).padStart(2, '0')}`
      const targetRef = doc(db, 'orders', id)
      const created = await runTransaction(db, async (transaction) => {
        const existing = await transaction.get(targetRef)
        if (existing.exists()) return null
        const clean = withoutUndefined({
          ...order,
          id,
          status: order.status || 'New',
          createdAt: now,
          statusUpdatedAt: now,
          trackingHistory,
          advanceRequired,
          advancePaid: 0,
          remainingDue: total,
          paymentStatus: 'not_submitted',
          ...(user?.uid ? { ownerUid: user.uid } : {}),
          customer: {
            ...order.customer,
            ...(user?.uid ? { uid: user.uid } : {}),
            ...(user?.email ? { email: user.email, contactEmail: order.customer?.email || user.email } : {}),
          },
        })
        transaction.set(targetRef, clean)
        return clean
      })
      if (created) {
        const savedDelivery = extractDeliveryFromOrder(created)
        if (savedDelivery) rememberSavedDelivery(savedDelivery)
        return created
      }
    }
    throw new Error('Could not assign an order number right now. Please try again.')
  },
  remove: async (id) => {
    await localOrdersApi.remove(id)
    await deleteDoc(doc(adminDb, 'orders', id))
  },
}

export const customerProfileApi = {
  get: async (uid = auth?.currentUser?.uid) => {
    if (!firebaseConfigured || !uid) return {}
    if (auth.currentUser?.uid !== uid) throw new Error('Sign in to view your saved details.')
    const snapshot = await getDoc(doc(db, 'customerProfiles', uid))
    return snapshot.exists() ? snapshot.data() : {}
  },
  save: async (profile) => {
    const user = requireSignedIn()
    const record = {
      uid: user.uid,
      name: String(profile.name || '').trim().slice(0, 100),
      ...(profile.recipient ? { recipient: String(profile.recipient).trim().slice(0, 100) } : {}),
      phone: String(profile.phone || '').trim().slice(0, 40),
      ...(profile.deliveryPhone ? { deliveryPhone: String(profile.deliveryPhone).trim().slice(0, 40) } : {}),
      instagram: String(profile.instagram || '').trim().replace(/^@/, '').slice(0, 40),
      address: String(profile.address || '').trim().slice(0, 300),
      city: String(profile.city || '').trim().slice(0, 100),
      ...(profile.area === 'inside' || profile.area === 'outside' ? { area: profile.area } : {}),
      updatedAt: new Date().toISOString(),
    }
    await setDoc(doc(db, 'customerProfiles', user.uid), record, { merge: true })
    return record
  },
}

export const faqsApi = collection('faqs', faqs)
export const policiesApi = collection('policies', policies)
export const navLinksApi = collection('navLinks', navLinks)

export const settingsApi = {
  get: async () => {
    const saved = await store.get('settings', {})
    // Older defaults pointed to image files that were never included in public/.
    // Drop those stale URLs so the homepage and admin previews do not request 404s.
    const removeMissingLocalImage = (source) =>
      typeof source === 'string' && /^\/images\/(?:hero|about)\/\d+\.jpg(?:\?.*)?$/i.test(source)
        ? ''
        : source
    return {
      ...SITE,
      ...saved,
      heroImages: (Array.isArray(saved.heroImages) ? saved.heroImages : SITE.heroImages).map(removeMissingLocalImage).filter(Boolean),
      // The About photos are positional (Magazine, Frame, Gift box), so keep a fixed number of slots and never shift empty ones away.
      aboutImages: ABOUT_LAYOUT.map((_, index) => removeMissingLocalImage((Array.isArray(saved.aboutImages) ? saved.aboutImages : SITE.aboutImages)[index]) || ''),
      // The checked-in logo asset is the current brand logo. Ignore any older
      // logo URL that may still be saved in the site's settings.
      logo: SITE.logo,
      whatsapp: saved.whatsapp || SITE.whatsapp,
      instagram: !saved.instagram || saved.instagram === '@pittybloomofficials' ? SITE.instagram : saved.instagram,
      instagramUrl: !saved.instagramUrl || saved.instagramUrl === 'https://www.instagram.com/pittybloomofficials' ? SITE.instagramUrl : saved.instagramUrl,
      facebookUrl: saved.facebookUrl || SITE.facebookUrl,
    }
  },
  save: (settings) => store.set('settings', settings),
}

export const orderSettingsApi = {
  get: async () => ({ ...ORDER_DEFAULTS, ...(await store.get('orderSettings', {})) }),
  save: (settings) => store.set('orderSettings', settings),
}
export const getOrderSettings = orderSettingsApi.get

export const manualOrderCatalogApi = {
  get: async () => ({ ...MANUAL_ORDER_CATALOG_DEFAULTS, ...(await store.get('manualOrderCatalog', {})) }),
  save: (catalog) => store.set('manualOrderCatalog', catalog),
}
export const getManualOrderCatalog = manualOrderCatalogApi.get

export const productStockApi = {
  get: async () => normalizeProductStock(await store.get('productStock', {})),
  save: async (stock) => {
    const clean = normalizeProductStock(stock)
    await store.set('productStock', { products: clean, updatedAt: new Date().toISOString() })
    return clean
  },
}
export const getProductStock = productStockApi.get

export const getBestSelling = bestSellingApi.list
// Home cards take their name, image and availability from each product's own catalog section.
export const getMoreProducts = async () => {
  return moreProductsApi.list()
}
export const getMagazines = magazinesApi.list
// Customers only see sizes that have a price.
export const getSizes = async () => (await sizesApi.list()).filter((s) => s.price > 0)
export const getOccasions = async () => (await occasionsApi.list()).filter((o) => o.status !== 'Inactive')
export const withPhotoStripPricing = (product) => {
  if (!product || product.id !== 'photo-strip' || Number(product.unitPrice) > 0) return product
  const oldOptions = parseOptions(product.options)
  if (!oldOptions.length) return { ...product, packs: Array.isArray(product.packs) ? product.packs : [] }
  const quantities = oldOptions.map((option) => Number(option.label.match(/\d+/)?.[0]) || 1)
  return {
    ...product,
    unitPrice: Math.max(1, Math.round(oldOptions[0].price / quantities[0])),
    packs: oldOptions.slice(1).map((option, index) => ({ id: `legacy-${quantities[index + 1]}`, pieces: quantities[index + 1], price: option.price, tag: option.tag || '' })),
  }
}
export const getProducts = async () => {
  const [items, frames, polaroids] = await Promise.all([productsApi.list(), getFrameProducts(), getPolaroidProducts()])
  const firstFrame = frames.find((item) => item.status !== 'Inactive') ?? frames[0]
  const firstPolaroid = polaroids.find((item) => item.status !== 'Inactive') ?? polaroids[0]
  const allFramesInactive = frames.length > 0 && frames.every((item) => item.status === 'Inactive')
  const allPolaroidsInactive = polaroids.length > 0 && polaroids.every((item) => item.status === 'Inactive')
  return items.map((product) => product.id === 'frame' && firstFrame
    ? { ...product, name: firstFrame.title || product.name, image: firstFrame.image || product.image, ...(allFramesInactive ? { status: 'Inactive' } : {}) }
    : product.id === 'polaroids' && firstPolaroid
      ? { ...product, name: firstPolaroid.title || product.name, image: firstPolaroid.image || product.image, unitPrice: firstPolaroid.unitPrice, minQuantity: firstPolaroid.minQuantity, packs: firstPolaroid.packs ?? [], ...(allPolaroidsInactive ? { status: 'Inactive' } : {}) }
      : product.id === 'photo-strip' ? withPhotoStripPricing(product) : product)
}
export const getProduct = async (id) => (await getProducts()).find((p) => p.id === id) ?? null
// All designs uploaded in Admin > Frames, de-duplicated; used by the guest/manual order form.
export const getFrameDesigns = async () => {
  const seen = new Map()
  const [frameProducts, frameCatalog] = await Promise.all([getFrameProducts(), getProduct('frame')])
  const frameOptions = parseOptions(frameCatalog?.options)
  for (const frame of frameProducts) {
    const inactive = frame.status === 'Inactive'
    const borderColors = parseFrameBorderColors(frame.borderColors)
    for (const design of Array.isArray(frame.designs) ? frame.designs : []) {
      if (!design?.id || !design.image) continue
      const existing = seen.get(design.id)
      if (!existing || (existing.inactive && !inactive)) {
        seen.set(design.id, { id: design.id, name: design.name || '', image: design.image, sizeId: frameSizeIdFor(frame, frameOptions), price: Number(frame.price) || 0, frameId: frame.id, borderColors, inactive })
      }
    }
  }
  return [...seen.values()]
}
const polaroidProductsApi = collection('polaroidProducts', [], (items) => [...items].sort((a, b) => Number(a.order ?? 99) - Number(b.order ?? 99)))
const POLAROID_CATALOG_MIGRATED_KEY = 'polaroidCatalogManaged'
const legacyPolaroidCatalogItem = async () => {
  if (await store.get(POLAROID_CATALOG_MIGRATED_KEY, false)) return null
  const product = (await productsApi.list()).find((item) => item.id === 'polaroids')
  if (!product) return null
  const packs = parseOptions(product.options).flatMap((option) => {
    const pieces = Number(String(option.label).match(/\d+/)?.[0])
    return Number.isInteger(pieces) && pieces > 0 ? [{ id: `pack-${pieces}`, pieces, price: option.price, tag: option.tag }] : []
  })
  return { id: 'polaroids', title: product.name || 'Polaroids', image: product.image || '', description: product.description || '', unitPrice: Number(product.unitPrice) || 8, minQuantity: Number(product.minQuantity) || 9, packs, status: product.status === 'Coming soon' || product.status === 'Inactive' ? 'Inactive' : 'Available', order: 10 }
}
export const getPolaroidProducts = async () => {
  const items = await polaroidProductsApi.list()
  if (items.length) return items
  const legacy = await legacyPolaroidCatalogItem()
  return legacy ? [legacy] : []
}
const getPolaroidCatalogItems = async () => {
  const items = await polaroidProductsApi.list()
  if (items.length || await store.get(POLAROID_CATALOG_MIGRATED_KEY, false)) return items
  const legacy = await legacyPolaroidCatalogItem()
  return legacy ? [legacy] : []
}
export const polaroidCatalogApi = {
  list: getPolaroidCatalogItems,
  save: async (item) => {
    await store.set(POLAROID_CATALOG_MIGRATED_KEY, true)
    return polaroidProductsApi.save(item)
  },
  remove: async (id) => {
    await store.set(POLAROID_CATALOG_MIGRATED_KEY, true)
    return polaroidProductsApi.remove(id)
  },
}
export const getPolaroidProduct = async (id) => (await getPolaroidProducts()).find((item) => item.id === id) ?? null
export const miniMagazinesApi = collection('miniMagazines', [], (items) => [...items].sort((a, b) => Number(a.order ?? 99) - Number(b.order ?? 99)))
export const getMiniMagazines = async () => miniMagazinesApi.list()
export const getMiniMagazine = async (id) => (await getMiniMagazines()).find((item) => item.id === id) ?? null
export const giftCardsApi = collection('giftCards', [], (items) => [...items].sort((a, b) => Number(a.order ?? 99) - Number(b.order ?? 99)))
export const getGiftCards = async () => (await giftCardsApi.list()).filter((item) => Number(item.priceA4) > 0 || Number(item.priceA3) > 0)
export const getGiftCard = async (id) => { const cards = await getGiftCards(); return (id && cards.find((item) => item.id === id)) || cards.find((item) => item.status !== 'Inactive') || cards[0] || null }
export const wishCardsApi = collection('wishCards', [], (items) => [...items].sort((a, b) => Number(a.order ?? 99) - Number(b.order ?? 99)))
export const getWishCards = async () => (await wishCardsApi.list()).filter((item) => Number(item.priceA4) > 0 || Number(item.priceA3) > 0)
export const getWishCard = async (id) => { const cards = await getWishCards(); return (id && cards.find((item) => item.id === id)) || cards.find((item) => item.status !== 'Inactive') || cards[0] || null }
export const getFrameProducts = async () => frameProductsApi.list()
export const getFrameProduct = async (id) => (await getFrameProducts()).find((item) => item.id === id) ?? null
const mapAddonsToCatalog = async (items) => {
  const [products, frames, polaroids] = await Promise.all([productsApi.list(), getFrameProducts(), getPolaroidProducts()])
  const activeFrame = frames.find((item) => item.status !== 'Inactive') ?? frames[0]
  const activePolaroid = polaroids.find((item) => item.status !== 'Inactive') ?? polaroids[0]
  const allFramesInactive = frames.length > 0 && frames.every((item) => item.status === 'Inactive')
  const allPolaroidsInactive = polaroids.length > 0 && polaroids.every((item) => item.status === 'Inactive')
  return items.map((addon) => {
    const product = addon.id === 'frame' ? activeFrame : addon.id === 'polaroids' ? activePolaroid : products.find((item) => item.id === addon.id)
    const catalogAvailable = addon.id === 'photo-strip'
      ? Boolean(product?.designs?.some((design) => design?.id && design.image))
      : addon.id === 'sticker' ? Boolean(product) : true
    const catalogInactive = addon.id === 'frame'
      ? allFramesInactive
      : addon.id === 'polaroids'
        ? allPolaroidsInactive
        : Boolean(product?.status === 'Inactive')
    return { ...addon, ...(product ? { name: product.title || product.name || addon.name, image: product.image || addon.image, options: product.options, unitPrice: product.unitPrice, packs: product.packs } : {}), catalogAvailable, catalogInactive }
  }).filter((addon) => addon.catalogAvailable)
}
export const getAddonCatalog = async () => mapAddonsToCatalog(await addonsApi.list())
export const getActiveAddons = async () => getAddonCatalog()
export const getFaqs = faqsApi.list
export const getPolicies = policiesApi.list
export const getNavLinks = navLinksApi.list
export const getMagazine = async (id) => (await magazinesApi.list()).find((m) => m.id === id) ?? null
export const getPolicy = async (id) => (await policiesApi.list()).find((p) => p.id === id) ?? null

const MAGAZINE_TEMPLATES_KEY = 'magazineTemplates'
const templateImageFields = ['image', 'leftImage', 'rightImage']

export const magazineTemplatesApi = {
  list: async () => sortMagazineTemplates(await store.get(MAGAZINE_TEMPLATES_KEY, [])),
  save: async (rawItem) => {
    const items = sortMagazineTemplates(await store.get(MAGAZINE_TEMPLATES_KEY, []))
    const now = new Date().toISOString()
    const previous = items.find((item) => item.id === rawItem.id)
    const normalized = normalizeMagazineTemplate(
      {
        ...rawItem,
        createdAt: previous?.createdAt || rawItem.createdAt || now,
        updatedAt: now,
      },
      items.length,
    )
    const next = previous
      ? items.map((item) => (item.id === normalized.id ? normalized : item))
      : [...items, normalized]
    const saved = await store.set(MAGAZINE_TEMPLATES_KEY, sortMagazineTemplates(next))
    if (previous) {
      const stillUsed = new Set(templateImageFields.map((field) => normalized[field]).filter(Boolean))
      for (const field of templateImageFields) {
        if (previous[field] && !stillUsed.has(previous[field])) {
          await deleteCatalogImage(previous[field]).catch(() => {})
        }
      }
    }
    return saved
  },
  saveAll: async (rawItems) => store.set(MAGAZINE_TEMPLATES_KEY, sortMagazineTemplates(rawItems)),
  remove: async (id) => {
    const items = sortMagazineTemplates(await store.get(MAGAZINE_TEMPLATES_KEY, []))
    const previous = items.find((item) => item.id === id)
    const saved = await store.set(MAGAZINE_TEMPLATES_KEY, items.filter((item) => item.id !== id))
    if (previous) {
      for (const field of templateImageFields) {
        if (previous[field]) await deleteCatalogImage(previous[field]).catch(() => {})
      }
    }
    return saved
  },
}

const MAGAZINE_BUILDER_CONFIG_KEY = 'magazineBuilderConfig'
export const magazineBuilderConfigApi = {
  get: async () =>
    normalizeMagazineBuilderConfig(
      await store.get(MAGAZINE_BUILDER_CONFIG_KEY, DEFAULT_MAGAZINE_BUILDER_CONFIG),
    ),
  save: async (rawConfig) => {
    const normalized = normalizeMagazineBuilderConfig(rawConfig)
    await store.set(MAGAZINE_BUILDER_CONFIG_KEY, normalized)
    return normalized
  },
}
