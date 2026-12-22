import { describe, expect, it } from 'vitest'
import { photoStripPricing, polaroidPricing } from './packs'

describe('photoStripPricing (combo + single remainder)', () => {
  const stripProduct = {
    unitPrice: 40,
    packs: [
      { id: 'p3', pieces: 3, price: 100, tag: 'Combo' },
      { id: 'p6', pieces: 6, price: 180, tag: 'Best Value' },
    ],
  }

  it.each([
    [1, 40, 0, ''],
    [2, 80, 0, ''],
    [3, 100, 20, '1× 3-combo'],
    [4, 140, 20, '1× 3-combo + 1 single'],
    [5, 180, 20, '1× 3-combo + 2 single'],
    [6, 180, 60, '1× 6-combo'],
    [7, 220, 60, '1× 6-combo + 1 single'],
    [8, 260, 60, '1× 6-combo + 2 single'],
    [9, 280, 80, '1× 6-combo + 1× 3-combo'],
    [10, 320, 80, '1× 6-combo + 1× 3-combo + 1 single'],
    [11, 360, 80, '1× 6-combo + 1× 3-combo + 2 single'],
    [12, 360, 120, '2× 6-combo'],
  ])('%i strips costs ৳%i (saves ৳%i)', (qty, expectedTotal, expectedSaving, expectedBreakdown) => {
    const priced = photoStripPricing(stripProduct, qty)
    expect(priced.total).toBe(expectedTotal)
    expect(priced.saving).toBe(expectedSaving)
    expect(priced.breakdown).toBe(expectedBreakdown)
  })

  it('caps price at a larger combo when buying fewer strips would otherwise cost more', () => {
    const product = {
      unitPrice: 40,
      packs: [
        { id: 'p3', pieces: 3, price: 100 },
        { id: 'p6', pieces: 6, price: 170 },
      ],
    }
    expect(photoStripPricing(product, 4).total).toBe(140)
    expect(photoStripPricing(product, 5).total).toBe(170)
    expect(photoStripPricing(product, 6).total).toBe(170)
  })

  it('keeps polaroidPricing bulk per-piece behavior unchanged', () => {
    const polaroids = {
      unitPrice: 9,
      packs: [
        { id: 'p30', pieces: 30, price: 240 },
        { id: 'p50', pieces: 50, price: 350 },
      ],
    }
    expect(polaroidPricing(polaroids, 10).total).toBe(90)
    expect(polaroidPricing(polaroids, 30).total).toBe(240)
    expect(polaroidPricing(polaroids, 35).total).toBe(280)
    expect(polaroidPricing(polaroids, 50).total).toBe(350)
  })
})
