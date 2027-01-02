// Returns the real physical quantity ordered for an item, even when combo/pack pricing stores
// qty: 1 with price = pack total (e.g., Photo Strip combo or Polaroid pack orders).
export function itemDisplayQty(item) {
  if (!item || typeof item !== 'object') return 1
  const rawQty = Math.max(1, Math.floor(Number(item.qty) || 1))
  const metaStripQty = Number(item.meta?.photoStripQuantity ?? item.meta?.stripQuantity)
  if (Number.isInteger(metaStripQty) && metaStripQty > 0) return metaStripQty
  const explicitPieces = Number(item.pieces ?? item.meta?.pieces)
  if (Number.isInteger(explicitPieces) && explicitPieces > 0) return explicitPieces
  if (rawQty === 1) {
    const isStrip = item.id === 'photo-strip' || /photo\s*strip/i.test(`${item.name ?? ''} ${item.optionLabel ?? ''}`)
    const isPolaroid = item.kind === 'polaroids' || item.id === 'polaroids' || /polaroid/i.test(String(item.name ?? ''))
    if (isStrip || isPolaroid) {
      const match = String(item.optionLabel ?? '').match(/^(\d+)\s*(?:strips?|pieces?|pcs?)\b/i)
      const parsed = match ? Number(match[1]) : 0
      if (Number.isInteger(parsed) && parsed > 0) return parsed
    }
  }
  return rawQty
}

export function itemQtyBadge(item) {
  const count = itemDisplayQty(item)
  const nameAndOption = `${item?.name ?? ''} ${item?.optionLabel ?? ''}`
  if (item?.id === 'photo-strip' || /photo\s*strip/i.test(nameAndOption)) {
    return `Qty ${count} (${count === 1 ? '1 strip' : `${count} strips`})`
  }
  if (item?.kind === 'polaroids' || item?.id === 'polaroids' || /polaroid/i.test(String(item?.name ?? ''))) {
    return `Qty ${count} (${count === 1 ? '1 pc' : `${count} pcs`})`
  }
  return `Qty ${count}`
}

// Uploaded images are big data URLs; a few per order would fill browser storage, so oversized ones are
// dropped from the order. The admin page falls back to the product's current image.
const slimImage = (src = '') => (src.startsWith('data:') && src.length > 40000 ? '' : src)

const sumOf = (items, test) => items.filter(test).reduce((sum, i) => sum + i.price * i.qty, 0)

// extras (optional, used by the magazine order form): delivery charges and the delivery details.
// Without extras this builds exactly the same order as before, so the cart checkout is unaffected.
export const buildOrder = ({ id, cartItems, customer, extras = {} }) => {
  const items = cartItems.map((i) => ({
    kind: i.kind,
    id: i.id,
    name: i.name,
    image: slimImage(i.image),
    optionLabel: i.optionLabel || '',
    qty: i.qty,
    price: i.price,
    note: i.note || '',
    meta: i.meta || null,
    ...(i.details ? { details: i.details } : {}),
    ...(i.photos ? { photos: i.photos } : {}),
    ...(i.design ? { design: i.design } : {}),
  }))
  const magazineTotal = sumOf(items, (i) => i.kind === 'magazine')
  const addonTotal = sumOf(items, (i) => i.kind === 'addon')
  const otherTotal = sumOf(items, (i) => i.kind !== 'magazine' && i.kind !== 'addon')
  const deliveryCharge = Number(extras.deliveryCharge) || 0
  const rushCharge = Number(extras.rushCharge) || 0
  return {
    id,
    createdAt: new Date().toISOString(),
    status: 'New',
    customer,
    items,
    magazineTotal,
    addonTotal,
    otherTotal,
    total: magazineTotal + addonTotal + otherTotal + deliveryCharge + rushCharge,
    delivery: extras.deliveryLabel || 'To be confirmed',
    ...(extras.deliveryInfo ? { deliveryInfo: extras.deliveryInfo, deliveryCharge, rushCharge } : {}),
  }
}
