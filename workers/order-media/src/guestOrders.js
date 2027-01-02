const FIRESTORE = 'https://firestore.googleapis.com/v1/projects'
import { dateOffsetFromDhaka, expeditedSurcharge, minimumDeliveryOffset, ORDER_IMAGE_TYPES } from '../../../src/shared/utils/manualOrderRules.js'
import { borderColorsForFrameSize, findFrameBorderColor, frameSizeIdFor, parseFrameBorderColors } from '../../../src/shared/utils/frameSizeMapping.js'
import { MANUAL_ORDER_CATALOG_DEFAULTS, MANUAL_ORDER_TYPE_TO_CARD, mergeManualOrderCatalog, miniPhotoLimits } from '../../../src/pages/manual-order/catalog.js'
import { isProductStockOut, normalizeProductStock, stockKeyForManualType, stockProductLabel } from '../../../src/shared/utils/productStock.js'

const IMAGE_TYPES = ORDER_IMAGE_TYPES
// Customer photos are stored exactly as sent (no resizing), streamed straight into R2. 100 MB is the Workers request-body ceiling.
const MAX_ORDER_PHOTO_BYTES = 100 * 1024 * 1024
const MAX_BUFFERED_BYTES = 20 * 1024 * 1024 // only for the rare upload that arrives without a Content-Length
const MAX_PHOTOS_PER_ITEM = 1000
const SAFE_ID = /^[a-f0-9]{32}$/i
const CATEGORIES = ['Birthday', 'Couple', 'Anniversary', 'Personal', 'Parents', 'Marriage', 'Special Day', 'Farewell', 'Best Friends', 'Other']
const CATEGORY_REQUIRED = {
  Birthday: ['name', 'age', 'date'], Couple: ['names'], Anniversary: ['names', 'date', 'year'],
  Personal: ['name'], Parents: ['names'], Marriage: ['names', 'date'], 'Special Day': ['name'],
  Farewell: ['name'], 'Best Friends': ['names'], Other: ['occasion'],
}
const CATEGORY_LABELS = { name: 'Name', age: 'Age', date: 'Date', names: 'Names', year: 'Anniversary year', occasion: 'Occasion' }
const DEFAULT_SIZES = [
  ['a4-4', 'A4', 4, 299], ['a4-8', 'A4', 8, 549], ['a4-12', 'A4', 12, 749], ['a4-16', 'A4', 16, 949],
  ['a4-20', 'A4', 20, 1149], ['a4-24', 'A4', 24, 1349], ['a4-28', 'A4', 28, 1649], ['a4-32', 'A4', 32, 1949],
  ['a4-36', 'A4', 36, 2149], ['a4-40', 'A4', 40, 2349], ['a5-4', 'A5', 4, 200], ['a5-8', 'A5', 8, 0],
].map(([id, format, pages, price]) => ({ id, format, pages, price, photos: '' }))
const DEFAULT_FRAME_OPTIONS = [
  { id: 'Small (6×8 in)', label: 'Small (6×8 in)', price: 699 },
  { id: 'Medium (8×10 in)', label: 'Medium (8×10 in)', price: 999 },
  { id: 'Large (12×16 in)', label: 'Large (12×16 in)', price: 1499 },
]

const text = (value, max = 2000) => String(value ?? '').trim().slice(0, max)
const safeName = (value) => text(value, 180).replace(/[\u0000-\u001f]/g, '')
export const json = (body, status, cors) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cors } })

async function readLimitedBody(stream) {
  if (!stream) return new Uint8Array(0)
  const reader = stream.getReader()
  const chunks = []
  let size = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > MAX_BUFFERED_BYTES) { await reader.cancel(); return null }
    chunks.push(value)
  }
  const body = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength }
  return body
}

function decodeValue(value = {}) {
  if ('stringValue' in value) return value.stringValue
  if ('integerValue' in value) return Number(value.integerValue)
  if ('doubleValue' in value) return Number(value.doubleValue)
  if ('booleanValue' in value) return value.booleanValue
  if ('nullValue' in value) return null
  if ('timestampValue' in value) return value.timestampValue
  if ('arrayValue' in value) return (value.arrayValue.values ?? []).map(decodeValue)
  if ('mapValue' in value) return decodeFields(value.mapValue.fields ?? {})
  return null
}
export function decodeFields(fields = {}) { return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, decodeValue(value)])) }
function encodeValue(value) {
  if (value === null || value === undefined) return { nullValue: null }
  if (typeof value === 'string') return { stringValue: value }
  if (typeof value === 'boolean') return { booleanValue: value }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return { nullValue: null }
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value }
  }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encodeValue) } }
  return { mapValue: { fields: encodeFields(value) } }
}
export function encodeFields(value) { return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, encodeValue(entry)])) }

export const docsBase = (project) => `${FIRESTORE}/${encodeURIComponent(project)}/databases/(default)/documents`
async function getFirestoreDoc(project, path) {
  const response = await fetch(`${docsBase(project)}/${path}`)
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`Could not load trusted order settings (${response.status}).`)
  const doc = await response.json()
  return decodeFields(doc.fields ?? {})
}

function parseProductOptions(value = '') {
  return String(value).split('\n').map((line) => {
    const [label = '', rawPrice = '', rawMrp = '', tag = ''] = line.split('|').map((part) => part.trim())
    return { id: label, label, price: Number(rawPrice), mrp: Number(rawMrp) || 0, tag }
  }).filter((option) => option.label && Number.isFinite(option.price) && option.price > 0)
}

// Every design uploaded in Admin > Frames, so the guest form only ever accepts active designs that really exist.
// Also tracks sizes where every configured frame product is Inactive so custom designs cannot bypass an out-of-stock frame.
async function loadFrameCatalog(project, frameOptions) {
  try {
    const response = await fetch(`${docsBase(project)}:runQuery`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'contentData' }], where: { fieldFilter: { field: { fieldPath: 'group' }, op: 'EQUAL', value: { stringValue: 'frameProducts' } } } } }),
    })
    if (!response.ok) return { designs: [], inactiveSizeIds: new Set(), frames: [] }
    const rows = await response.json()
    const designs = new Map()
    const frames = []
    const activeSizes = new Set()
    const seenSizes = new Set()
    for (const row of Array.isArray(rows) ? rows : []) {
      const value = row?.document ? decodeFields(row.document.fields ?? {}).value : null
      if (!value) continue
      const sizeId = frameSizeIdFor(value, frameOptions)
      if (sizeId) seenSizes.add(sizeId)
      if (value.status === 'Inactive') continue
      if (sizeId) activeSizes.add(sizeId)
      const frameId = String(value.id || '').slice(0, 80)
      const borderColors = parseFrameBorderColors(value.borderColors)
      frames.push({ id: frameId, sizeId, title: value.title || '', description: value.description || '', status: value.status || 'Available', borderColors })
      if (!Array.isArray(value.designs)) continue
      for (const design of value.designs) {
        if (design?.id && design.image && sizeId && !designs.has(String(design.id))) designs.set(String(design.id), { id: String(design.id).slice(0, 80), name: text(design.name, 80), image: String(design.image).slice(0, 600), sizeId, frameId, price: Number(value.price) || 0 })
      }
    }
    const inactiveSizeIds = new Set([...seenSizes].filter((sizeId) => !activeSizes.has(sizeId)))
    return { designs: [...designs.values()], inactiveSizeIds, frames }
  } catch { return { designs: [], inactiveSizeIds: new Set(), frames: [] } }
}

async function loadCatalogGroup(project, group) {
  try {
    const response = await fetch(`${docsBase(project)}:runQuery`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'contentData' }], where: { fieldFilter: { field: { fieldPath: 'group' }, op: 'EQUAL', value: { stringValue: group } } } } }),
    })
    if (!response.ok) return []
    const rows = await response.json()
    return (Array.isArray(rows) ? rows : []).map((row) => row?.document ? decodeFields(row.document.fields ?? {}).value : null)
      .filter((item) => item?.id && item.status !== 'Inactive')
      .sort((a, b) => Number(a.order ?? 99) - Number(b.order ?? 99))
  } catch { return [] }
}

async function trustedCatalog(project) {
  const frameDoc = await getFirestoreDoc(project, 'contentData/products--frame')
  const photoStripDoc = await getFirestoreDoc(project, 'contentData/products--photo-strip')
  const polaroidCatalogDoc = await getFirestoreDoc(project, 'contentData/polaroidProducts--polaroids')
  const legacyPolaroidDoc = polaroidCatalogDoc ? null : await getFirestoreDoc(project, 'contentData/products--polaroids')
  const [miniMagazines, songBooks, giftCards, wishCards, polaroidCatalogItems, addonRows] = await Promise.all([loadCatalogGroup(project, 'miniMagazines'), loadCatalogGroup(project, 'songBooks'), loadCatalogGroup(project, 'giftCards'), loadCatalogGroup(project, 'wishCards'), loadCatalogGroup(project, 'polaroidProducts'), loadCatalogGroup(project, 'addons')])
  const catalogAddons = await Promise.all(addonRows.map(async (addon) => ({ ...addon, product: (await getFirestoreDoc(project, `contentData/products--${encodeURIComponent(addon.id)}`))?.value ?? null })))
  const sizeDocs = await Promise.all(DEFAULT_SIZES.map((size) => getFirestoreDoc(project, `contentData/printSizes--${encodeURIComponent(size.id)}`)))
  const settingsDoc = await getFirestoreDoc(project, 'contentData/orderSettings--singleton')
  const manualOrderDoc = await getFirestoreDoc(project, 'contentData/manualOrderCatalog--singleton')
  const productStockDoc = await getFirestoreDoc(project, 'contentData/productStock--singleton')
  const frameProduct = frameDoc?.value
  const frameOptions = frameProduct ? parseProductOptions(frameProduct.options) : DEFAULT_FRAME_OPTIONS
  const { designs: frameDesigns, inactiveSizeIds: inactiveFrameSizeIds, frames: frameProducts } = await loadFrameCatalog(project, frameOptions)
  const legacyStripOptions = parseProductOptions(photoStripDoc?.value?.options)
  const stripQuantities = legacyStripOptions.map((option) => Number(option.label.match(/\d+/)?.[0]) || 1)
  const photoStripProduct = photoStripDoc?.value ? {
    ...photoStripDoc.value,
    unitPrice: Number(photoStripDoc.value.unitPrice) || (legacyStripOptions[0] ? Math.max(1, Math.round(legacyStripOptions[0].price / stripQuantities[0])) : 0),
    packs: Array.isArray(photoStripDoc.value.packs) ? photoStripDoc.value.packs : legacyStripOptions.slice(1).map((option, index) => ({ id: `legacy-${stripQuantities[index + 1]}`, pieces: stripQuantities[index + 1], price: option.price, tag: option.tag || '' })),
  } : null
  const polaroidProducts = polaroidCatalogItems.length ? polaroidCatalogItems : [polaroidCatalogDoc?.value ?? legacyPolaroidDoc?.value].filter(Boolean)
  const normalizedPolaroids = polaroidProducts.map((product) => !Array.isArray(product.packs) && product.options ? { ...product, packs: parseProductOptions(product.options).flatMap((option) => {
      const pieces = Number(option.label.match(/\d+/)?.[0])
      return Number.isInteger(pieces) && pieces > 0 ? [{ pieces, price: option.price, tag: option.tag || '' }] : []
    }) } : product)
  const configuredSizes = DEFAULT_SIZES.map((fallback, index) => {
    const saved = sizeDocs[index]?.value
    return saved ? { ...fallback, ...saved, id: fallback.id } : fallback
  })
  return {
    frameDesigns,
    frameProducts,
    inactiveFrameSizeIds,
    frameOptions,
    photoStripProduct,
    polaroidProducts: normalizedPolaroids,
    miniMagazines,
    songBooks,
    giftCards,
    wishCards,
    catalogAddons,
    sizes: configuredSizes,
    deliverySettings: settingsDoc?.value ?? {},
    manualOrderCatalog: mergeManualOrderCatalog(manualOrderDoc?.value ?? MANUAL_ORDER_CATALOG_DEFAULTS),
    productStock: normalizeProductStock(productStockDoc?.value ?? {}),
  }
}

function dhakaNow(now = new Date()) {
  return Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(({ type, value }) => [type, value]))
}
async function verifyOne(env, sessionKey, file) {
  const id = String(file?.id ?? '')
  const key = String(file?.storageKey ?? '')
  const size = Number(file?.size)
  const type = String(file?.type ?? '')
  if (!SAFE_ID.test(id) || key !== `manual-orders/${sessionKey}/${id}` || !IMAGE_TYPES.has(type) || !Number.isInteger(size) || size < 1 || size > MAX_ORDER_PHOTO_BYTES) {
    throw new Error('An uploaded photo is invalid. Please remove it and add it again.')
  }
  const object = await env.MEDIA_BUCKET.head(key)
  if (!object || Number(object.size) !== size || object.httpMetadata?.contentType !== type) throw new Error(`The uploaded photo ${safeName(file.name)} could not be verified. Please upload it again.`)
  return { id, name: safeName(file.name) || 'order-photo', size, type, storageKey: key }
}
// No practical photo-count limit: orders with 80+ photos (e.g. Polaroids) are normal. Checked in small parallel batches to stay fast.
async function verifyMedia(env, sessionKey, files, allowEmpty = true) {
  if (!Array.isArray(files) || (!allowEmpty && !files.length) || files.length > MAX_PHOTOS_PER_ITEM) throw new Error('This item has an invalid number of photos.')
  const verified = []
  for (let i = 0; i < files.length; i += 10) verified.push(...await Promise.all(files.slice(i, i + 10).map((file) => verifyOne(env, sessionKey, file))))
  return verified
}
async function verifyReference(env, sessionKey, file) {
  if (!file) return null
  const verified = await verifyMedia(env, sessionKey, [file], false)
  return verified[0]
}

const GIFT_SIZES = [
  { id: 'a4', label: 'A4', priceKey: 'priceA4', cm: '21 × 29.7 cm', letterLimit: 1500 },
  { id: 'a3', label: 'A3', priceKey: 'priceA3', cm: '29.7 × 42 cm', letterLimit: 2500 },
]
function coverName(files, id) { return files.find((file) => file.id === id)?.name ?? '' }
function assertCovers(files, item) {
  if (files.length < 2) throw new Error('Add at least two photos so every front and back cover can be selected.')
  if (!files.some((file) => file.id === item.frontId) || !files.some((file) => file.id === item.backId)) throw new Error('Choose front and back cover photos from this item’s uploaded photos.')
}

function buildItem(input, config, photos, referenceFile) {
  const quantity = Number(input.quantity ?? 1)
  const notes = text(input.notes, 2000)
  if (!Number.isSafeInteger(quantity) || quantity < 1) throw new Error('One item has an invalid quantity.')
  const cardId = MANUAL_ORDER_TYPE_TO_CARD[input.type]
  const card = cardId ? config.manualOrderCatalog[cardId] : null
  const stockKey = stockKeyForManualType(input.type, input.productId)
  if (isProductStockOut(config.productStock, stockKey)) {
    throw new Error(`${stockProductLabel(stockKey, card?.title || 'This product')} is currently out of stock. Remove it and try again.`)
  }
  if (input.type !== 'catalog-addon' && !card?.enabled) throw new Error('One of the selected products is no longer available. Remove it and try again.')
  if (input.type === 'catalog-addon') {
    const addon = config.catalogAddons?.find((row) => row.id === String(input.productId) && row.status !== 'Inactive')
    const product = addon?.product
    if (!addon || !product || product.status === 'Inactive' || product.status === 'Coming soon') throw new Error('This add-on is no longer available. Remove it and try again.')
    const options = parseProductOptions(product.options)
    const option = options.length ? options.find((row) => row.id === String(input.optionId)) : null
    const unitPrice = Number(option?.price ?? product.unitPrice)
    if ((options.length && !option) || !Number.isFinite(unitPrice) || unitPrice <= 0) throw new Error('Choose an available add-on option.')
    if (quantity > 999 || !photos.length) throw new Error('Add at least one photo and choose a quantity from 1 to 999 for this add-on.')
    return { kind: 'product', id: product.id, name: product.name || addon.name, image: product.image || addon.image || '', optionLabel: `${option?.label || 'Standard'}${quantity > 1 ? ` × ${quantity}` : ''}`, qty: quantity, price: unitPrice, note: notes, details: option?.tag ? [{ label: 'Offer', value: option.tag }] : [], photos: { count: photos.length, files: photos, names: photos.map((file) => file.name) } }
  }
  if (input.type === 'polaroids') {
    const product = (config.polaroidProducts ?? []).find((row) => row.id === String(input.productId)) ?? config.polaroidProducts?.[0] ?? null
    if (!product || product.status === 'Inactive' || product.status === 'Coming soon') throw new Error('Polaroids are not currently available.')
    const unitPrice = Number(product.unitPrice)
    const minimum = Math.max(1, Number(product.minQuantity) || 9)
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) throw new Error('Polaroid pricing is not available. Please contact us.')
    if (quantity < minimum) throw new Error(`Polaroids must be ordered in quantities of ${minimum} or more.`)
    if (photos.length !== quantity) throw new Error(`Upload exactly ${quantity} photos, one for each Polaroid.`)
    const packs = (Array.isArray(product?.packs) ? product.packs : []).map((pack) => ({ pieces: Number(pack.pieces), price: Number(pack.price) })).filter((pack) => Number.isInteger(pack.pieces) && pack.pieces > 0 && Number.isFinite(pack.price) && pack.price > 0).sort((a, b) => a.pieces - b.pieces)
    const priced = priceWithOffers(unitPrice, packs, quantity)
    return { kind: 'polaroids', id: 'polaroids', name: product?.title || product?.name || card.title, optionLabel: `${quantity} pieces${priced.applied ? ` · offer ${priced.applied.pieces}+` : ''}`, qty: packs.length ? 1 : quantity, price: packs.length ? priced.total : unitPrice, note: notes, photos: { count: photos.length, files: photos, reference: referenceFile, names: photos.map((file) => file.name) } }
  }
  if (input.type === 'photo-strip') {
    const product = config.photoStripProduct
    const designs = (Array.isArray(product?.designs) ? product.designs : []).filter((design) => design?.id && design.image)
    if (!product || product.status !== 'Available') throw new Error('Photo Strip is not currently available.')
    const unitPrice = Number(product.unitPrice)
    if (!Number.isFinite(unitPrice) || unitPrice < 1) throw new Error('Photo Strip pricing is not available. Please contact us.')
    if (quantity > 9999) throw new Error('Photo Strip quantity cannot be greater than 9999.')
    if (!photos.length) throw new Error('Add at least one photo for your Photo Strip.')
    // "My own design": no template; the customer's uploaded picture is printed as sent.
    const ownDesign = String(input.designId) === 'custom'
    const design = ownDesign ? { id: 'custom', name: 'My own design', image: '', custom: true } : designs.find((row) => row.id === String(input.designId))
    if (!design) throw new Error('Choose an available Photo Strip design.')
    return { kind: 'product', id: 'photo-strip', name: product.name || 'Photo Strip', image: design.image || product.image || '', optionLabel: `${quantity} strip${quantity === 1 ? '' : 's'}${ownDesign ? ' · Own design' : design.name ? ` · ${design.name}` : ''}`, design: { id: design.id, name: text(design.name, 100), image: design.image, ...(ownDesign ? { custom: true } : {}) }, qty: quantity, price: unitPrice, note: notes, meta: { photoStripDesignId: design.id, photoStripQuantity: quantity }, photos: { count: photos.length, files: photos, names: photos.map((file) => file.name) } }
  }
  if (input.type === 'frame') {
    if (!photos.length) throw new Error('Add at least one print photo for this frame.')
    if (quantity > Number(card.maxQuantity || 20)) throw new Error(`A repeated frame setup cannot exceed ${Number(card.maxQuantity || 20)} frames.`)
    const option = config.frameOptions.find((row) => row.id === input.optionId)
    if (!option) throw new Error('A selected frame size is no longer available. Please choose another size.')
    if (config.inactiveFrameSizeIds?.has(option.id)) throw new Error('This frame is currently out of stock. Remove it and try again.')
    const designs = config.frameDesigns ?? []
    const ownDesign = String(input.designId) === 'custom'
    const design = ownDesign ? { id: 'custom', name: 'My own design', image: '', sizeId: option.id, custom: true } : designs.find((row) => row.id === String(input.designId))
    if (!design) throw new Error('Choose a design for each frame.')
    if (design.sizeId !== option.id) throw new Error('The selected design is not available for this frame size. Choose a matching design.')
    const borderColors = borderColorsForFrameSize(config.frameProducts, option.id, config.frameOptions, {
      frameId: ownDesign ? '' : (design.frameId || ''),
    })
    const borderColor = borderColors.length
      ? findFrameBorderColor(borderColors, input.borderColorId || input.borderColor)
      : null
    if (borderColors.length && !borderColor) throw new Error('Choose a border color for each frame.')
    return {
      kind: 'frame',
      id: 'frame',
      name: card.title,
      optionLabel: `${option.label} - ${design.name || 'Selected design'}${borderColor ? ` · ${borderColor.name} border` : ''}${quantity > 1 ? ` × ${quantity}` : ''}`,
      design: { id: design.id, name: design.name, image: design.image, ...(ownDesign ? { custom: true } : {}) },
      qty: quantity,
      price: Number(design.price) > 0 ? Number(design.price) : option.price,
      note: notes,
      meta: {
        frameSizeId: option.id,
        frameDesignId: design.id,
        frameGroupId: text(input.groupKey, 80),
        frameConfigurationId: text(input.key, 80),
        ...(borderColor ? { borderColor: borderColor.name, borderColorId: borderColor.id, borderColorHex: borderColor.hex } : {}),
      },
      details: [
        { label: 'Frame size', value: option.label },
        { label: 'Selected design', value: design.name || 'Selected design' },
        ...(borderColor ? [{ label: 'Border color', value: borderColor.name }] : []),
        ...(quantity > 1 ? [{ label: 'Quantity', value: String(quantity) }] : []),
      ],
      photos: { count: photos.length, files: photos, names: photos.map((file) => file.name) },
    }
  }
  if (input.type === 'mini-magazine') {
    const product = config.miniMagazines?.find((row) => row.id === String(input.productId)) ?? config.miniMagazines?.[0]
    if (!product) throw new Error('Mini Magazine is not currently available.')
    const unitPrice = Number(product.price)
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) throw new Error('Mini Magazine pricing is not available. Please contact us.')
    const limits = miniPhotoLimits(product ?? card)
    if (quantity !== 1 || photos.length < limits.min || (limits.max && photos.length > limits.max)) throw new Error(`Each Mini Pocket Magazine needs ${limits.max ? (limits.max === limits.min ? limits.min : `${limits.min} to ${limits.max}`) : `at least ${limits.min}`} photos.`)
    assertCovers(photos, input)
    return { kind: 'mini-magazine', id: product?.id || 'mini-pocket-magazine', name: product?.title || card.title, image: product?.image || '', optionLabel: `${photos.length} photos`, qty: 1, price: unitPrice, note: notes, details: notes ? [{ label: 'Notes', value: notes }] : [], meta: { pages: 8 }, photos: { count: photos.length, files: photos, names: photos.map((file) => file.name), front: coverName(photos, input.frontId), back: coverName(photos, input.backId), frontId: input.frontId, backId: input.backId } }
  }
  if (input.type === 'magazine') {
    const size = config.sizes.find((row) => row.id === input.sizeId && Number(row.price) > 0)
    if (!size || (size.format === 'A4' && (size.pages < 4 || size.pages > 40 || size.pages % 4 !== 0)) || (size.format === 'A5' && ![4, 8].includes(size.pages))) throw new Error('A selected magazine size or page count is unavailable. Please choose a configured option.')
    if (quantity !== 1 || !CATEGORIES.includes(input.category)) throw new Error('Each magazine must be configured separately with a valid category.')
    for (const key of CATEGORY_REQUIRED[input.category] ?? []) if (!text(input.custom?.[key], 300)) throw new Error(`${CATEGORY_LABELS[key]} is required for this magazine.`)
    assertCovers(photos, input)
    const wrapping = input.wrapping === true
    const details = [{ label: 'Occasion', value: input.category }, ...(wrapping ? [{ label: 'Wrapping', value: 'Yes · ৳30' }] : [])]
    for (const [key, value] of Object.entries(input.custom ?? {})) if (text(value, 300)) details.push({ label: CATEGORY_LABELS[key] ?? key, value: text(value, 300) })
    if (notes) details.push({ label: 'Additional notes', value: notes })
    return { kind: 'magazine', id: 'custom-magazine', name: card.title, optionLabel: `${size.format} · ${size.pages} Pages`, qty: 1, price: Number(size.price) + (wrapping ? 30 : 0), meta: { pages: size.pages, photos: size.photos || '', format: size.format, wrapping }, details, photos: { count: photos.length, files: photos, names: photos.map((file) => file.name), front: coverName(photos, input.frontId), back: coverName(photos, input.backId), frontId: input.frontId, backId: input.backId } }
  }
  if (input.type === 'song-book') {
    const book = config.songBooks?.find((row) => row.id === String(input.productId)) ?? config.songBooks?.[0]
    if (!book) throw new Error('Song Book is not currently available.')
    const pages = Number(input.pages) === 16 ? 16 : 12
    const unitPrice = Number(pages === 16 ? book.price16 : book.price12)
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) throw new Error('Song Book pricing is not available. Please contact us.')
    if (quantity !== 1 || !text(input.songName, 200) || !text(input.lyrics, 20000)) throw new Error('Enter a song name and lyrics for each Song Book.')
    assertCovers(photos, input)
    const details = [{ label: 'Song name', value: text(input.songName, 200) }, { label: 'Lyrics', value: text(input.lyrics, 20000) }]
    if (notes) details.push({ label: 'Additional notes', value: notes })
    return { kind: 'song-book', id: book?.id || 'song-book', name: book?.title || card.title, image: book?.image || '', optionLabel: `${pages} pages`, qty: 1, price: unitPrice, meta: { pages }, details, photos: { count: photos.length, files: photos, names: photos.map((file) => file.name), front: coverName(photos, input.frontId), back: coverName(photos, input.backId), frontId: input.frontId, backId: input.backId } }
  }
  if (input.type === 'gift-card') {
    const gift = config.giftCards?.find((row) => row.id === String(input.productId)) ?? config.giftCards?.[0]
    const size = GIFT_SIZES.find((row) => row.id === String(input.sizeId))
    const unitPrice = Number(gift?.[size?.priceKey])
    if (!gift || !size || !Number.isFinite(unitPrice) || unitPrice <= 0) throw new Error('This Gift Card size is not currently available.')
    const letter = text(input.letter, 5000)
    if (quantity !== 1 || !letter) throw new Error('Write the letter for each Gift Card.')
    if (letter.length > size.letterLimit) throw new Error(`The Gift Card letter is too long for ${size.label}.`)
    const from = text(input.from, 60)
    const left = text(input.leftNote, 300)
    const right = text(input.rightNote, 300)
    if (photos.length > 6) throw new Error('A Gift Card can have up to 6 photos.')
    const details = [{ label: 'Size', value: `${size.label} (${size.cm})` }, ...(from ? [{ label: 'From', value: from }] : []), { label: 'Letter', value: letter }, ...(left ? [{ label: 'Left side note', value: left }] : []), ...(right ? [{ label: 'Right side note', value: right }] : [])]
    return { kind: 'gift-card', id: gift.id, name: gift.title || card.title, image: gift.image || '', optionLabel: size.label, qty: 1, price: unitPrice, ...(notes ? { note: notes } : {}), meta: { size: size.id }, details, ...(photos.length ? { photos: { count: photos.length, files: photos, names: photos.map((file) => file.name) } } : {}) }
  }
  if (input.type === 'wish-card') {
    const wish = config.wishCards?.find((row) => row.id === String(input.productId)) ?? config.wishCards?.[0]
    const size = GIFT_SIZES.find((row) => row.id === String(input.sizeId))
    const unitPrice = Number(wish?.[size?.priceKey])
    if (!wish || !size || !Number.isFinite(unitPrice) || unitPrice <= 0) throw new Error('This Wish Card size is not currently available.')
    if (quantity !== 1 || photos.length !== 1) throw new Error('Upload one picture for each Wish Card.')
    const from = text(input.from, 60)
    const details = [{ label: 'Size', value: `${size.label} (${size.cm})` }, ...(from ? [{ label: 'From', value: from }] : []), { label: 'Wish Card picture', value: photos[0].name }, ...(notes ? [{ label: 'Other notes', value: notes }] : [])]
    return { kind: 'wish-card', id: wish.id, name: wish.title || 'Wish Card', image: wish.image || '', optionLabel: size.label, qty: 1, price: unitPrice, note: notes, meta: { size: size.id }, details, photos: { count: 1, files: photos, names: photos.map((file) => file.name) } }
  }
  throw new Error('This product is not available in the manual order form.')
}

function priceWithOffers(unitPrice, packs, quantity) {
  const regular = Math.round(unitPrice * quantity)
  const reached = [...packs].reverse().find((pack) => pack.pieces <= quantity) ?? null
  const covering = packs.find((pack) => pack.pieces >= quantity) ?? null
  let total = regular
  let applied = null
  if (reached && Math.round((reached.price / reached.pieces) * quantity) < total) { total = Math.round((reached.price / reached.pieces) * quantity); applied = reached }
  if (covering && covering.price < total) { total = covering.price; applied = covering }
  return { total, applied }
}

// Photo Strip combo + single remainder pricing (mirrors frontend photoStripPricing).
function pricePhotoStrips(unitPrice, packs, quantity) {
  const pieces = Math.min(9999, Math.max(0, Math.floor(Number(quantity)) || 0))
  const base = Number(unitPrice) || 0
  const regular = Math.round(base * pieces)
  if (pieces === 0 || !packs.length) return { total: regular, applied: null, breakdown: '' }

  const maxPackPieces = packs[packs.length - 1].pieces
  const limit = pieces + maxPackPieces
  const dp = new Array(limit + 1).fill(Infinity)
  const choice = new Array(limit + 1).fill(null)
  dp[0] = 0

  for (let i = 1; i <= limit; i += 1) {
    if (base > 0 && dp[i - 1] + base < dp[i]) {
      dp[i] = dp[i - 1] + base
      choice[i] = null
    }
    for (const pack of packs) {
      if (pack.pieces <= i && dp[i - pack.pieces] + pack.price < dp[i]) {
        dp[i] = dp[i - pack.pieces] + pack.price
        choice[i] = pack
      }
    }
  }

  let bestCount = pieces
  let bestTotal = dp[pieces]
  for (let k = pieces + 1; k <= limit; k += 1) {
    if (dp[k] < bestTotal) {
      bestTotal = dp[k]
      bestCount = k
    }
  }

  if (!Number.isFinite(bestTotal) || bestTotal >= regular) {
    return { total: regular, applied: null, breakdown: '' }
  }

  const packCounts = new Map()
  let singles = 0
  let cursor = bestCount
  while (cursor > 0) {
    const picked = choice[cursor]
    if (picked) {
      const current = packCounts.get(picked.pieces)
      packCounts.set(picked.pieces, { pack: picked, count: (current?.count || 0) + 1 })
      cursor -= picked.pieces
    } else {
      singles += 1
      cursor -= 1
    }
  }
  const usedPacks = [...packCounts.values()].sort((a, b) => b.pack.pieces - a.pack.pieces)
  const parts = usedPacks.map(({ pack, count }) => `${count}× ${pack.pieces}-combo`)
  if (singles > 0) parts.push(`${singles} single`)
  return { total: Math.round(bestTotal), applied: usedPacks[0]?.pack ?? null, breakdown: parts.join(' + ') }
}

function labelArea(area) { return area === 'inside' ? 'Inside Dhaka' : 'Outside Dhaka' }
function bdShortDate(date = new Date()) {
  const { year, month, day } = dhakaNow(date)
  return `${year.slice(-2)}${month}${day}`
}
function firestoreDoc(data) { return { fields: encodeFields(data) } }

async function findOrderBySubmissionKey(project, submissionKey) {
  try {
    const response = await fetch(`${docsBase(project)}:runQuery`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'orders' }],
          where: { fieldFilter: { field: { fieldPath: 'submissionKey' }, op: 'EQUAL', value: { stringValue: submissionKey } } },
          limit: 1,
        },
      }),
    })
    if (!response.ok) return null
    const rows = await response.json()
    const doc = (Array.isArray(rows) ? rows : []).find((row) => row?.document)?.document
    return doc ? decodeFields(doc.fields ?? {}) : null
  } catch { return null }
}

async function nextGuestSerial(project, day) {
  const prefix = `PB-${day}-G`
  const endPrefix = `PB-${day}-H`
  const docRoot = `projects/${project}/databases/(default)/documents/orders`
  try {
    const response = await fetch(`${docsBase(project)}:runQuery`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'orders' }],
          where: {
            compositeFilter: {
              op: 'AND',
              filters: [
                { fieldFilter: { field: { fieldPath: '__name__' }, op: 'GREATER_THAN_OR_EQUAL', value: { referenceValue: `${docRoot}/${prefix}` } } },
                { fieldFilter: { field: { fieldPath: '__name__' }, op: 'LESS_THAN', value: { referenceValue: `${docRoot}/${endPrefix}` } } },
              ],
            },
          },
          select: { fields: [{ fieldPath: 'id' }] },
        },
      }),
    })
    if (!response.ok) return 1
    const rows = await response.json()
    const pattern = new RegExp(`^PB-${day}-G(\\d+)$`)
    let highest = 0
    for (const row of Array.isArray(rows) ? rows : []) {
      const name = row?.document?.name?.split('/').pop() || decodeFields(row?.document?.fields ?? {}).id || ''
      const match = String(name).match(pattern)
      if (match) highest = Math.max(highest, Number(match[1]) || 0)
    }
    return highest + 1
  } catch { return 1 }
}

async function createOrder(baseOrder, project, day) {
  const existingByKey = await findOrderBySubmissionKey(project, baseOrder.submissionKey)
  if (existingByKey) return { order: existingByKey, created: false }

  const startSerial = await nextGuestSerial(project, day)
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const orderId = `PB-${day}-G${String(startSerial + attempt).padStart(2, '0')}`
    const order = { ...baseOrder, id: orderId }
    const collection = `${docsBase(project)}/orders?documentId=${encodeURIComponent(orderId)}`
    const response = await fetch(collection, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(firestoreDoc(order)) })
    if (response.ok) return { order, created: true }
    if (response.status === 409) {
      const existing = await fetch(`${docsBase(project)}/orders/${encodeURIComponent(orderId)}`)
      if (existing.ok) {
        const saved = decodeFields((await existing.json()).fields ?? {})
        if (saved.submissionKey === baseOrder.submissionKey) return { order: saved, created: false }
      }
      continue
    }
    const problem = await response.json().catch(() => null)
    console.error('Guest order save failed', response.status, problem?.error?.status)
    throw new Error('We could not save your order right now. Please retry in a moment.')
  }
  throw new Error('We could not assign an order number right now. Please retry in a moment.')
}

export async function handleGuestOrder(request, env, cors) {
  const contentLength = Number(request.headers.get('Content-Length') || 0)
  if (contentLength > 1024 * 1024) return json({ error: 'The order details are too large.' }, 413, cors)
  let input
  try { input = await request.json() } catch { return json({ error: 'Order details are not valid JSON.' }, 400, cors) }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return json({ error: 'Order details are not valid JSON.' }, 400, cors)
  const submissionKey = String(input.submissionKey ?? '')
  if (!SAFE_ID.test(submissionKey)) return json({ error: 'Please refresh the order form and try again.' }, 400, cors)
  try {
    const customerInput = input.customer ?? {}
    const deliveryInput = input.delivery ?? {}
    const orderName = text(customerInput.name, 100)
    const instagram = text(customerInput.instagram, 30).replace(/^@+/, '')
    const whatsapp = text(customerInput.whatsapp, 40)
    const recipient = text(deliveryInput.recipient, 100)
    const phone = text(deliveryInput.phone, 40)
    const address = text(deliveryInput.address, 500)
    const city = text(deliveryInput.city, 100)
    const area = deliveryInput.area === 'inside' || deliveryInput.area === 'outside' ? deliveryInput.area : ''
    const date = text(deliveryInput.date, 10)
    const whatsappValid = (() => {
      if (!whatsapp || !/^\+?[\d\s().-]+$/.test(whatsapp)) return false
      const digits = whatsapp.replace(/\D/g, '')
      const normalized = digits.startsWith('00') ? digits.slice(2) : digits
      return normalized.length >= 7 && normalized.length <= 15
    })()
    if (!orderName || !recipient || !address || !city || !area || !/^[A-Za-z0-9._]{1,30}$/.test(instagram)
      || !/^(?:\+?88)?01[3-9]\d{8}$/.test(phone.replace(/[\s()-]/g, ''))
      || !whatsappValid) throw new Error('Check the required contact and delivery details.')
    const now = new Date()
    const offset = dateOffsetFromDhaka(date, now)
    if (!Number.isInteger(offset) || !Array.isArray(input.items) || input.items.length < 1 || input.items.length > 80) throw new Error('Choose a valid delivery date and at least one product.')
    const project = String(env.FIREBASE_PROJECT_ID || '')
    if (!project) throw new Error('Order storage is not configured. Please contact us on WhatsApp.')
    const config = await trustedCatalog(project)
    if (offset < minimumDeliveryOffset({ area, now })) throw new Error('The selected delivery date is too soon for these products. Choose a later date.')
    const orderItems = []
    const itemCounts = new Map()
    const frameGroupSizes = new Map()
    const frameSizeCounts = new Map()
    for (const item of input.items) {
      const cardId = MANUAL_ORDER_TYPE_TO_CARD[item.type]
      const card = cardId ? config.manualOrderCatalog[cardId] : null
      const countKey = item.type === 'catalog-addon' ? `addon:${String(item.productId)}` : cardId
      const itemCount = (itemCounts.get(countKey) || 0) + (item.type === 'frame' ? Number(item.quantity ?? 1) : 1)
      if (item.type === 'catalog-addon') {
        const addon = config.catalogAddons?.find((row) => row.id === String(item.productId) && row.status !== 'Inactive')
        if (!addon || itemCount > 20) throw new Error('One of the selected add-ons is unavailable or has too many items. Please update your order.')
      } else if (!card?.enabled || itemCount > (item.type === 'photo-strip' ? 20 : Number(card.maxItems || 20))) throw new Error('One of the selected products is unavailable or has too many items. Please update your order.')
      itemCounts.set(countKey, itemCount)
      if (item.type === 'frame') {
        const groupKey = text(item.groupKey, 80)
        if (!groupKey) throw new Error('Each frame needs its own configuration. Please update your order.')
        const optionId = text(item.optionId, 100)
        if (frameGroupSizes.has(groupKey) && frameGroupSizes.get(groupKey) !== optionId) throw new Error('A frame quantity group cannot contain different sizes. Please update your order.')
        frameGroupSizes.set(groupKey, optionId)
        const sizeCount = (frameSizeCounts.get(optionId) || 0) + Number(item.quantity ?? 1)
        if (sizeCount > Number(card.maxQuantity || 20)) throw new Error('A frame size has too many individual frames. Please reduce the quantity.')
        frameSizeCounts.set(optionId, sizeCount)
      }
      const photos = await verifyMedia(env, submissionKey, item.photos ?? [], item.type === 'gift-card')
      const reference = item.type === 'frame' ? null : await verifyReference(env, submissionKey, item.referenceFile)
      orderItems.push(buildItem(item, config, photos, reference))
    }
    const photoStripItems = orderItems.filter((item) => Number(item.meta?.photoStripQuantity) > 0)
    if (photoStripItems.length) {
      const stripQuantity = photoStripItems.reduce((sum, item) => sum + Number(item.meta.photoStripQuantity), 0)
      if (stripQuantity > 9999) throw new Error('The total Photo Strip quantity cannot be greater than 9999.')
      const product = config.photoStripProduct
      const packs = (Array.isArray(product?.packs) ? product.packs : []).map((pack) => ({ pieces: Number(pack.pieces), price: Number(pack.price) })).filter((pack) => Number.isInteger(pack.pieces) && pack.pieces > 0 && Number.isFinite(pack.price) && pack.price > 0).sort((a, b) => a.pieces - b.pieces)
      const aggregatePrice = pricePhotoStrips(Number(product.unitPrice), packs, stripQuantity)
      let allocated = 0
      photoStripItems.forEach((item, index) => {
        const quantity = Number(item.meta.photoStripQuantity)
        const linePrice = index === photoStripItems.length - 1 ? aggregatePrice.total - allocated : Math.floor(aggregatePrice.total * quantity / stripQuantity)
        allocated += linePrice
        item.qty = 1
        item.price = linePrice
        if (index === 0 && (aggregatePrice.breakdown || aggregatePrice.applied)) {
          item.optionLabel += ` · ${aggregatePrice.breakdown || `combo ${aggregatePrice.applied.pieces}+ offer`}`
        }
      })
    }
    const hasRush = orderItems.some((item) => item.kind === 'magazine' || item.kind === 'song-book')
    const rushCharge = expeditedSurcharge({ date, area, hasRushProducts: hasRush, now })
    if (rushCharge === null) throw new Error('The selected delivery date is unavailable. Choose a later date.')
    const configuredStandardCharge = Number(area === 'inside' ? config.deliverySettings.insideDhakaCharge : config.deliverySettings.outsideDhakaCharge)
    const standardCharge = Number.isFinite(configuredStandardCharge) && configuredStandardCharge >= 0
      ? configuredStandardCharge
      : area === 'inside' ? 60 : 110
    const magazineTotal = orderItems.filter((item) => item.kind === 'magazine').reduce((sum, item) => sum + item.price * item.qty, 0)
    const otherTotal = orderItems.filter((item) => item.kind !== 'magazine').reduce((sum, item) => sum + item.price * item.qty, 0)
    const productSubtotal = magazineTotal + otherTotal
    const displayDate = new Date(`${date}T12:00:00+06:00`).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'long', year: 'numeric' })
    const day = bdShortDate(now)
    const createdAt = now.toISOString()
    const totalAmount = productSubtotal + standardCharge + rushCharge
    const rawAdvance = Math.round(totalAmount * 0.3)
    const roundedAdvance = Math.round(rawAdvance / 10) * 10
    const advanceRequired = orderItems.some((item) => item.kind === 'magazine')
      ? Math.min(Math.round(totalAmount), roundedAdvance > 0 ? roundedAdvance : Math.min(Math.round(totalAmount), 10))
      : 0
    const order = {
      id: '', createdAt, status: 'New', source: 'Manual guest order', submissionKey,
      customer: {
        name: orderName, phone: whatsapp, whatsapp, instagram: `@${instagram}`,
        address: `${address}, ${city}`, recipient, deliveryPhone: phone,
        deliveryAddress: address, ordererName: orderName,
      },
      items: orderItems, magazineTotal, addonTotal: 0, otherTotal,
      delivery: `${labelArea(area)} · ${displayDate}`,
      deliveryInfo: { location: area, locationLabel: labelArea(area), city, date, phone, recipient, address, daysAhead: offset, standardCharge, rushCharge },
      deliveryCharge: standardCharge, rushCharge, total: totalAmount,
      advanceRequired, advancePaid: 0, remainingDue: totalAmount,
      paymentStatus: 'not_submitted',
      orderType: 'manual-multi-product',
    }
    const saved = await createOrder(order, project, day)
    return json({ order: saved.order }, saved.created ? 201 : 200, cors)
  } catch (error) {
    return json({ error: text(error.message || 'We could not validate this order.', 240) }, 400, cors)
  }
}

function validSignature(type, body) {
  const ascii = (start, end) => new TextDecoder().decode(body.slice(start, end))
  const brands = body.length >= 12
    ? [ascii(8, 12), ascii(16, 20), ascii(20, 24), ascii(24, 28), ascii(28, 32)]
    : []
  return type === 'image/jpeg' ? body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff
    : type === 'image/png' ? body[0] === 0x89 && ascii(1, 4) === 'PNG'
      : type === 'image/webp' ? ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP'
        : type === 'image/gif' ? ascii(0, 3) === 'GIF'
          : type === 'image/bmp' ? ascii(0, 2) === 'BM'
            : type === 'image/tiff' ? (ascii(0, 2) === 'II' && body[2] === 42 && body[3] === 0) || (ascii(0, 2) === 'MM' && body[2] === 0 && body[3] === 42)
              : ['image/heic', 'image/heif', 'image/avif'].includes(type) && body.length >= 12 && ascii(4, 8) === 'ftyp'
                && brands.some((brand) => ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1', 'miaf', 'avif', 'avis'].includes(brand))
}

export async function handleGuestMedia(request, env, url, cors) {
  const route = url.pathname.match(/^\/guest-media\/([a-f0-9]{32})\/([a-f0-9]{32})$/i)
  if (request.method === 'PUT' && route) {
    const [, sessionKey, fileId] = route
    const type = request.headers.get('Content-Type')?.split(';')[0]?.trim() || ''
    const rawName = request.headers.get('X-File-Name') || 'order-photo'
    let name = 'order-photo'
    try { name = decodeURIComponent(rawName).slice(0, 180).replace(/[\u0000-\u001f]/g, '') || name } catch { return json({ error: 'The file name is invalid.' }, 400, cors) }
    if (!IMAGE_TYPES.has(type)) return json({ error: 'Use a supported image format.' }, 415, cors)
    const key = `manual-orders/${sessionKey}/${fileId}`
    const length = Number(request.headers.get('Content-Length') || 0)
    if (length > MAX_ORDER_PHOTO_BYTES) return json({ error: 'Each image must be 100 MB or smaller.' }, 413, cors)
    let size
    if (length > 0) {
      // Stream the original bytes straight into R2: nothing is resized, recompressed or held in memory.
      try { await env.MEDIA_BUCKET.put(key, request.body, { httpMetadata: { contentType: type }, customMetadata: { originalName: name } }) }
      catch (error) { console.error('Guest photo upload failed', error); return json({ error: 'Could not store this photo. Please retry.' }, 502, cors) }
      const stored = await env.MEDIA_BUCKET.head(key)
      if (!stored || stored.size !== length) { await env.MEDIA_BUCKET.delete(key); return json({ error: 'The upload was cut off. Please retry.' }, 502, cors) }
      const head = await env.MEDIA_BUCKET.get(key, { range: { offset: 0, length: 32 } })
      const headBytes = head ? new Uint8Array(await head.arrayBuffer()) : new Uint8Array(0)
      if (!validSignature(type, headBytes)) { await env.MEDIA_BUCKET.delete(key); return json({ error: 'This file does not appear to be a valid image.' }, 415, cors) }
      size = length
    } else {
      const body = await readLimitedBody(request.body)
      if (!body) return json({ error: 'This upload could not be sized, so it must be 20 MB or smaller. Please retry.' }, 413, cors)
      if (!validSignature(type, body)) return json({ error: 'This file does not appear to be a valid image.' }, 415, cors)
      await env.MEDIA_BUCKET.put(key, body, { httpMetadata: { contentType: type }, customMetadata: { originalName: name } })
      size = body.length
    }
    return json({ key, size, type }, 201, cors)
  }
  if (request.method === 'GET' && url.pathname === '/guest-media') {
    const key = url.searchParams.get('key') || ''
    if (!/^manual-orders\/[a-f0-9]{32}\/[a-f0-9]{32}$/i.test(key)) return json({ error: 'Photo not found.' }, 404, cors)
    const object = await env.MEDIA_BUCKET.get(key)
    if (!object) return json({ error: 'Photo not found.' }, 404, cors)
    const headers = new Headers(cors)
    object.writeHttpMetadata(headers)
    headers.set('Cache-Control', 'private, max-age=600')
    headers.set('Content-Disposition', 'inline')
    return new Response(object.body, { headers })
  }
  if (request.method === 'DELETE' && route) {
    await env.MEDIA_BUCKET.delete(`manual-orders/${route[1]}/${route[2]}`)
    return json({ ok: true }, 200, cors)
  }
  return json({ error: 'Unsupported photo action.' }, 405, cors)
}
