// Valid offer packs for a Polaroid item, cheapest quantity first.
export const validPacks = (item) => (Array.isArray(item?.packs) ? item.packs : [])
  .map((pack) => ({ id: pack.id || `pack-${pack.pieces}`, pieces: Math.floor(Number(pack.pieces)), price: Number(pack.price), tag: String(pack.tag || '') }))
  .filter((pack) => pack.pieces >= 1 && Number.isFinite(pack.price) && pack.price >= 1)
  .sort((a, b) => a.pieces - b.pieces)

// Price for `qty` pieces. Customers can order any quantity; reaching an offer's piece count gives that offer's
// per-piece rate on every piece, and the price never exceeds that of a larger offer that already covers the quantity.
export const polaroidPricing = (item, qty) => {
  const pieces = Math.max(0, Math.floor(Number(qty)) || 0)
  const base = Number(item?.unitPrice) || 0
  const packs = validPacks(item)
  const regular = Math.round(base * pieces)
  const reached = [...packs].reverse().find((pack) => pack.pieces <= pieces) ?? null
  const covering = packs.find((pack) => pack.pieces >= pieces) ?? null
  let total = regular
  let applied = null
  if (reached && Math.round((reached.price / reached.pieces) * pieces) < total) { total = Math.round((reached.price / reached.pieces) * pieces); applied = reached }
  if (covering && covering.price < total) { total = covering.price; applied = covering }
  return { pieces, total, regular, saving: Math.max(0, regular - total), applied }
}

// Photo Strip combo + single remainder pricing:
// Combines whole combo packs with single-strip remainder pricing (e.g., single ৳40, 3-combo ৳100, 6-combo ৳180:
// 1→40, 2→80, 3→100, 4→140, 5→180, 6→180, 7→220, 8→260, 9→280...), and ensures ordering fewer strips
// never costs more than a larger combo bundle.
export const photoStripPricing = (item, qty) => {
  const pieces = Math.min(9999, Math.max(0, Math.floor(Number(qty)) || 0))
  const base = Number(item?.unitPrice) || 0
  const packs = validPacks(item)
  const regular = Math.round(base * pieces)
  if (pieces === 0 || !packs.length) {
    return { pieces, total: regular, regular, saving: 0, applied: null, breakdown: '' }
  }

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
    return { pieces, total: regular, regular, saving: 0, applied: null, breakdown: '' }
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
  const applied = usedPacks[0]?.pack ?? null
  const parts = usedPacks.map(({ pack, count }) => `${count}× ${pack.pieces}-combo`)
  if (singles > 0) parts.push(`${singles} single`)
  const total = Math.round(bestTotal)

  return {
    pieces,
    total,
    regular,
    saving: Math.max(0, regular - total),
    applied,
    breakdown: parts.join(' + '),
  }
}
