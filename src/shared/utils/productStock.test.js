import { describe, expect, it } from 'vitest'
import {
  DEFAULT_STOCK_OUT_NOTE,
  countStockOutProducts,
  isProductStockOut,
  normalizeProductStock,
  stockKeyForCartItem,
  stockKeyForManualCardId,
  stockKeyForManualType,
  stockKeyForProductId,
  stockKeyForRoute,
  stockOutNote,
  stockProductLabel,
} from './productStock'

describe('productStock shared helpers', () => {
  it('normalizes both wrapped and flat stock payloads safely', () => {
    const wrapped = normalizeProductStock({
      products: {
        frames: { stockOut: true, note: '  Restocking Friday  ', updatedAt: '2026-12-31T10:00:00Z' },
        magazines: { stockOut: false, note: '' },
      },
      updatedAt: '2026-12-31T10:00:00Z',
    })
    expect(wrapped.frames).toEqual({
      stockOut: true,
      note: 'Restocking Friday',
      updatedAt: '2026-12-31T10:00:00Z',
    })
    expect(wrapped.magazines.stockOut).toBe(false)
    expect(countStockOutProducts(wrapped)).toBe(1)

    const flat = normalizeProductStock({
      polaroids: { stockOut: true },
    })
    expect(isProductStockOut(flat, 'polaroids')).toBe(true)
    expect(stockOutNote(flat, 'polaroids')).toBe(DEFAULT_STOCK_OUT_NOTE)
    expect(stockOutNote(wrapped, 'frames')).toBe('Restocking Friday')
  })

  it('maps main website routes, cart items, manual order types, and cards to the exact same canonical key', () => {
    expect(stockKeyForRoute('/magazines')).toBe('magazines')
    expect(stockKeyForRoute('/magazines/4-page-birthday')).toBe('magazines')
    expect(stockKeyForRoute('/frame')).toBe('frames')
    expect(stockKeyForRoute('/frame/mini-size')).toBe('frames')
    expect(stockKeyForRoute('/polaroids')).toBe('polaroids')
    expect(stockKeyForRoute('/photo-strip')).toBe('photoStrip')
    expect(stockKeyForRoute('/mini-magazines')).toBe('miniMagazines')
    expect(stockKeyForRoute('/pocket-magazine')).toBe('miniMagazines')
    expect(stockKeyForRoute('/song-books')).toBe('songBooks')
    expect(stockKeyForRoute('/gift-card')).toBe('giftCards')
    expect(stockKeyForRoute('/wish-card')).toBe('wishCards')
    expect(stockKeyForRoute('/sticker')).toBe('sticker')
    expect(stockKeyForRoute('/products/sticker')).toBe('sticker')

    expect(stockKeyForCartItem({ kind: 'magazine', id: 'bday-1' })).toBe('magazines')
    expect(stockKeyForCartItem({ kind: 'frame', id: 'mini' })).toBe('frames')
    expect(stockKeyForCartItem({ kind: 'product', id: 'photo-strip' })).toBe('photoStrip')
    expect(stockKeyForCartItem({ kind: 'product', id: 'sticker' })).toBe('sticker')
    expect(stockKeyForCartItem({ kind: 'song-book', id: 's-1' })).toBe('songBooks')
    expect(stockKeyForCartItem({ kind: 'mini-magazine', id: 'm-1' })).toBe('miniMagazines')
    expect(stockKeyForCartItem({ kind: 'gift-card', id: 'g-1' })).toBe('giftCards')
    expect(stockKeyForCartItem({ kind: 'wish-card', id: 'w-1' })).toBe('wishCards')

    expect(stockKeyForManualType('magazine')).toBe('magazines')
    expect(stockKeyForManualType('frame')).toBe('frames')
    expect(stockKeyForManualType('polaroids')).toBe('polaroids')
    expect(stockKeyForManualType('photo-strip')).toBe('photoStrip')
    expect(stockKeyForManualType('mini-magazine')).toBe('miniMagazines')
    expect(stockKeyForManualType('song-book')).toBe('songBooks')
    expect(stockKeyForManualType('gift-card')).toBe('giftCards')
    expect(stockKeyForManualType('wish-card')).toBe('wishCards')
    expect(stockKeyForManualType('catalog-addon', 'sticker')).toBe('sticker')

    expect(stockKeyForManualCardId('frames')).toBe('frames')
    expect(stockKeyForManualCardId('addon-sticker')).toBe('sticker')
    expect(stockKeyForProductId('frame')).toBe('frames')
    expect(stockProductLabel('photoStrip')).toBe('Photo Strip')
  })
})
