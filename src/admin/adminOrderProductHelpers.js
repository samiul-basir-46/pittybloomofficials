// Shared admin product-line definitions and magazine-size helpers used by AddOrderPage & OrderItemAddPanel.

export const ADMIN_PRODUCT_TYPES = [
  { id: 'magazine', label: 'Magazine', line: { kind: 'magazine', id: 'custom-magazine' } },
  { id: 'song-book', label: 'Song Book', line: { kind: 'song-book', id: 'song-book' } },
  { id: 'frame', label: 'Frame', line: { kind: 'frame', id: 'frame' } },
  { id: 'polaroids', label: 'Polaroids', line: { kind: 'polaroids', id: 'polaroids' } },
  { id: 'photo-strip', label: 'Photo Strip', line: { kind: 'product', id: 'photo-strip' } },
  { id: 'mini-magazine', label: 'Mini Pocket Magazine', line: { kind: 'mini-magazine', id: 'mini-magazine' } },
  { id: 'gift-card', label: 'Gift Card', line: { kind: 'gift-card', id: 'gift-card' } },
  { id: 'wish-card', label: 'Wish Card', line: { kind: 'wish-card', id: 'wish-card' } },
  { id: 'sticker', label: 'Sticker', line: { kind: 'product', id: 'sticker' } },
  { id: 'other', label: 'Other', line: { kind: 'product', id: 'other' } },
]

export const OFFER_TYPES = ['polaroids', 'photo-strip']
export const MAGAZINE_FORMATS = ['A4', 'A5']
export const WRAPPING_FEE = 30

export function sizesForFormat(magazineSizes, format) {
  return magazineSizes
    .filter((size) => String(size.format || '').toUpperCase() === format && Number(size.pages) > 0)
    .sort((a, b) => Number(a.pages) - Number(b.pages))
}

export function defaultPagesForFormat(magazineSizes, format) {
  const options = sizesForFormat(magazineSizes, format)
  const preferred = format === 'A4'
    ? options.find((s) => Number(s.pages) === 8 && Number(s.price) > 0)
    : options.find((s) => Number(s.pages) === 4 && Number(s.price) > 0)
  const firstPriced = options.find((s) => Number(s.price) > 0)
  return String(preferred?.pages ?? firstPriced?.pages ?? options[0]?.pages ?? (format === 'A5' ? 4 : 8))
}

export function resolvedMagazinePages(line) {
  const raw = line.pages === 'custom' ? Number(line.customPages) : Number(line.pages)
  return Number.isInteger(raw) && raw > 0 ? raw : 0
}
