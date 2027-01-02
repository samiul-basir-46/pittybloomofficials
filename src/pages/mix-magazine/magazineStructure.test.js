import { describe, expect, it } from 'vitest'
import {
  buildPageStructure,
  canPlaceTemplateAt,
  isValidConnectedSpread,
  normalizePageCount,
  reorderSpreadSlots,
  resizeSpreadSlots,
} from './magazineStructure'

describe('magazineStructure 4-page fold & Connected Spread rules', () => {
  it('snaps page counts strictly to multiples of 4 (4, 8, 12, ... 40)', () => {
    expect(normalizePageCount(4)).toBe(4)
    expect(normalizePageCount(8)).toBe(8)
    expect(normalizePageCount(12)).toBe(12)
    expect(normalizePageCount(1)).toBe(4)
    expect(normalizePageCount(6)).toBe(8)
    expect(normalizePageCount(100)).toBe(40)
  })

  it('builds exact Front Cover, Connected Spread pairs, and Back Cover for 4, 8, and 12 pages', () => {
    const s4 = buildPageStructure(4)
    expect(s4.front.pageNumber).toBe(1)
    expect(s4.spreads.map((s) => `${s.leftPage}-${s.rightPage}`)).toEqual(['2-3'])
    expect(s4.back.pageNumber).toBe(4)

    const s8 = buildPageStructure(8)
    expect(s8.front.pageNumber).toBe(1)
    expect(s8.spreads.map((s) => `${s.leftPage}-${s.rightPage}`)).toEqual(['2-3', '4-5', '6-7'])
    expect(s8.back.pageNumber).toBe(8)

    const s12 = buildPageStructure(12)
    expect(s12.front.pageNumber).toBe(1)
    expect(s12.spreads.map((s) => `${s.leftPage}-${s.rightPage}`)).toEqual(['2-3', '4-5', '6-7', '8-9', '10-11'])
    expect(s12.back.pageNumber).toBe(12)
  })

  it('validates connected spread positions and strictly rejects split pairs like 3–4', () => {
    expect(isValidConnectedSpread(2, 3, 8)).toBe(true)
    expect(isValidConnectedSpread(4, 5, 8)).toBe(true)
    expect(isValidConnectedSpread(6, 7, 8)).toBe(true)

    // Invalid / split pairs must ALWAYS be rejected
    expect(isValidConnectedSpread(3, 4, 8)).toBe(false)
    expect(isValidConnectedSpread(5, 6, 8)).toBe(false)
    expect(isValidConnectedSpread(1, 2, 8)).toBe(false)
    expect(isValidConnectedSpread(7, 8, 8)).toBe(false)
    expect(isValidConnectedSpread(8, 9, 8)).toBe(false)
  })

  it('enforces strict template role-to-position matching so no template can land in the wrong spot', () => {
    const frontTpl = { id: 'front-1', role: 'front' }
    const spreadTpl = { id: 'spread-1', role: 'spread' }
    const backTpl = { id: 'back-1', role: 'back' }

    // Front template ONLY on Page 1
    expect(canPlaceTemplateAt(frontTpl, { type: 'front', pageNumber: 1, totalPages: 8 })).toBe(true)
    expect(canPlaceTemplateAt(frontTpl, { type: 'spread', leftPage: 2, rightPage: 3, totalPages: 8 })).toBe(false)
    expect(canPlaceTemplateAt(frontTpl, { type: 'back', pageNumber: 8, totalPages: 8 })).toBe(false)

    // Connected Spread template ONLY on valid even-odd connected pairs (2–3, 4–5, 6–7)
    expect(canPlaceTemplateAt(spreadTpl, { type: 'spread', leftPage: 2, rightPage: 3, totalPages: 8 })).toBe(true)
    expect(canPlaceTemplateAt(spreadTpl, { type: 'spread', leftPage: 4, rightPage: 5, totalPages: 8 })).toBe(true)
    expect(canPlaceTemplateAt(spreadTpl, { type: 'spread', leftPage: 3, rightPage: 4, totalPages: 8 })).toBe(false)
    expect(canPlaceTemplateAt(spreadTpl, { type: 'front', pageNumber: 1, totalPages: 8 })).toBe(false)
    expect(canPlaceTemplateAt(spreadTpl, { type: 'back', pageNumber: 8, totalPages: 8 })).toBe(false)

    // Back template ONLY on final Page N
    expect(canPlaceTemplateAt(backTpl, { type: 'back', pageNumber: 8, totalPages: 8 })).toBe(true)
    expect(canPlaceTemplateAt(backTpl, { type: 'back', pageNumber: 4, totalPages: 8 })).toBe(false)
    expect(canPlaceTemplateAt(backTpl, { type: 'front', pageNumber: 1, totalPages: 8 })).toBe(false)
    expect(canPlaceTemplateAt(backTpl, { type: 'spread', leftPage: 6, rightPage: 7, totalPages: 8 })).toBe(false)

    // Single interior template ONLY on interior pages 2..N-1 (never Page 1, Page N, or Connected Spread slot)
    const singleTpl = { id: 'single-1', role: 'single' }
    expect(canPlaceTemplateAt(singleTpl, { type: 'single', pageNumber: 2, totalPages: 8 })).toBe(true)
    expect(canPlaceTemplateAt(singleTpl, { type: 'single', pageNumber: 7, totalPages: 8 })).toBe(true)
    expect(canPlaceTemplateAt(singleTpl, { type: 'single', pageNumber: 1, totalPages: 8 })).toBe(false)
    expect(canPlaceTemplateAt(singleTpl, { type: 'single', pageNumber: 8, totalPages: 8 })).toBe(false)
    expect(canPlaceTemplateAt(singleTpl, { type: 'spread', leftPage: 2, rightPage: 3, totalPages: 8 })).toBe(false)
    expect(canPlaceTemplateAt(spreadTpl, { type: 'single', pageNumber: 2, totalPages: 8 })).toBe(false)
  })

  it('resizes and reorders connected spread slots without breaking existing selections', () => {
    let seq = 0
    const uid = () => `u-${++seq}`
    const initial = [
      { uid: 's1', templateId: 't1' },
      { uid: 's2', templateId: 't2' },
      { uid: 's3', templateId: 't3' },
    ]
    const expanded = resizeSpreadSlots(initial, 12, uid)
    expect(expanded).toHaveLength(5)
    expect(expanded.slice(0, 3)).toEqual(initial)

    const reordered = reorderSpreadSlots(initial, 0, 1)
    expect(reordered.map((s) => s.uid)).toEqual(['s2', 's1', 's3'])

    const shrunk = resizeSpreadSlots(initial, 4, uid)
    expect(shrunk).toEqual([{ uid: 's1', templateId: 't1' }])
  })
})
