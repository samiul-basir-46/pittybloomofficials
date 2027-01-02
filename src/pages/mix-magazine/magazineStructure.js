// Core structural rules for Build Your Own Magazine.
// Magazines are folded in signatures of 4 pages (4, 8, 12, 16, 20, ...):
//   - Page 1: Front Cover (single page, role = 'front')
//   - Pages 2–3, 4–5, ..., (N-2)–(N-1): Connected Spreads (paired facing pages, role = 'spread')
//   - Page N: Back Cover / End Page (single page, role = 'back')

export const MAGAZINE_FOLD_SIZE = 4
export const MAGAZINE_MIN_PAGES = 4
export const MAGAZINE_MAX_PAGES = 40
export const MAGAZINE_DEFAULT_PAGES = 8

export function getAllowedPageCounts({
  min = MAGAZINE_MIN_PAGES,
  max = MAGAZINE_MAX_PAGES,
  step = MAGAZINE_FOLD_SIZE,
} = {}) {
  const counts = []
  for (let p = min; p <= max; p += step) counts.push(p)
  return counts
}

export function normalizePageCount(
  rawCount,
  { min = MAGAZINE_MIN_PAGES, max = MAGAZINE_MAX_PAGES, step = MAGAZINE_FOLD_SIZE } = {},
) {
  const numeric = Number(rawCount)
  if (!Number.isFinite(numeric)) return MAGAZINE_DEFAULT_PAGES
  const clamped = Math.max(min, Math.min(max, Math.round(numeric)))
  const snapped = min + Math.round((clamped - min) / step) * step
  return Math.max(min, Math.min(max, snapped))
}

export function spreadCountForPages(totalPages) {
  const count = normalizePageCount(totalPages)
  return Math.max(1, (count - 2) / 2)
}

/**
 * Generates the exact page structure for any valid multiple-of-4 page count.
 * Example (8 pages):
 *   - front:  { type: 'front', allowedRole: 'front', pageNumber: 1 }
 *   - spreads: [
 *       { type: 'spread', allowedRole: 'spread', spreadIndex: 0, spreadNumber: 1, leftPage: 2, rightPage: 3 },
 *       { type: 'spread', allowedRole: 'spread', spreadIndex: 1, spreadNumber: 2, leftPage: 4, rightPage: 5 },
 *       { type: 'spread', allowedRole: 'spread', spreadIndex: 2, spreadNumber: 3, leftPage: 6, rightPage: 7 },
 *     ]
 *   - back:   { type: 'back', allowedRole: 'back', pageNumber: 8 }
 */
export function buildPageStructure(totalPages) {
  const pageCount = normalizePageCount(totalPages)
  const spreads = []
  for (let left = 2; left <= pageCount - 2; left += 2) {
    const spreadIndex = (left - 2) / 2
    spreads.push({
      type: 'spread',
      allowedRole: 'spread',
      spreadIndex,
      spreadNumber: spreadIndex + 1,
      leftPage: left,
      rightPage: left + 1,
    })
  }
  return {
    pageCount,
    front: { type: 'front', allowedRole: 'front', pageNumber: 1 },
    spreads,
    back: { type: 'back', allowedRole: 'back', pageNumber: pageCount },
  }
}

/**
 * Verifies whether a (leftPage, rightPage) pair is a genuine connected facing spread.
 * Rejects split/invalid pairs like 3–4, 1–2, or (N-1)–N.
 */
export function isValidConnectedSpread(leftPage, rightPage, totalPages) {
  const total = Number(totalPages)
  const left = Number(leftPage)
  const right = Number(rightPage)
  if (!Number.isInteger(total) || total < MAGAZINE_MIN_PAGES || total % MAGAZINE_FOLD_SIZE !== 0) return false
  if (!Number.isInteger(left) || !Number.isInteger(right)) return false
  if (left < 2 || right > total - 1) return false
  if (left % 2 !== 0) return false
  return right === left + 1
}

/**
 * Strict guard ensuring a template can ONLY be placed in its exact designated position.
 * - 'front'  templates -> ONLY Page 1 ('front')
 * - 'spread' templates -> ONLY valid Connected Spreads (2–3, 4–5, 6–7, ...)
 * - 'back'   templates -> ONLY Page N ('back')
 * - 'single' templates -> ONLY single interior pages (2 <= pageNumber <= totalPages - 1)
 */
export function canPlaceTemplateAt(template, target) {
  if (!template || typeof template !== 'object' || !target || typeof target !== 'object') return false
  const role = template.role
  if (target.type === 'front') {
    if (role !== 'front') return false
    return target.pageNumber === undefined || target.pageNumber === 1
  }
  if (target.type === 'back') {
    if (role !== 'back') return false
    if (target.pageNumber !== undefined && target.totalPages !== undefined) {
      return target.pageNumber === target.totalPages
    }
    return true
  }
  if (target.type === 'spread') {
    if (role !== 'spread') return false
    if (target.leftPage !== undefined || target.rightPage !== undefined) {
      return isValidConnectedSpread(target.leftPage, target.rightPage, target.totalPages)
    }
    return true
  }
  if (target.type === 'single') {
    if (role !== 'single') return false
    if (target.pageNumber !== undefined && target.totalPages !== undefined) {
      const pageNum = Number(target.pageNumber)
      const total = Number(target.totalPages)
      return Number.isInteger(pageNum) && Number.isInteger(total) && pageNum >= 2 && pageNum <= total - 1
    }
    return true
  }
  return false
}

export function createInitialSlots(pageCount, makeUid) {
  const normalized = normalizePageCount(pageCount)
  const spreadTotal = spreadCountForPages(normalized)
  return {
    pageCount: normalized,
    frontSlot: { uid: makeUid(), templateId: '' },
    spreadSlots: Array.from({ length: spreadTotal }, () => ({ uid: makeUid(), templateId: '' })),
    backSlot: { uid: makeUid(), templateId: '' },
  }
}

export function resizeSpreadSlots(currentSpreads, nextPageCount, makeUid) {
  const targetCount = spreadCountForPages(nextPageCount)
  if (targetCount === currentSpreads.length) return currentSpreads
  if (targetCount > currentSpreads.length) {
    const added = Array.from({ length: targetCount - currentSpreads.length }, () => ({
      uid: makeUid(),
      templateId: '',
    }))
    return [...currentSpreads, ...added]
  }
  return currentSpreads.slice(0, targetCount)
}

export function reorderSpreadSlots(spreadSlots, fromIndex, toIndex) {
  if (!Array.isArray(spreadSlots)) return []
  if (fromIndex < 0 || fromIndex >= spreadSlots.length) return spreadSlots
  if (toIndex < 0 || toIndex >= spreadSlots.length || fromIndex === toIndex) return spreadSlots
  const next = [...spreadSlots]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved)
  return next
}
