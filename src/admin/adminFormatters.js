export const localDateKey = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export const monthKey = (date) => localDateKey(date).slice(0, 7)

export const compactCurrency = (amount) => {
  if (Math.abs(amount) >= 100000) return `৳${(amount / 1000).toFixed(0)}k`
  if (Math.abs(amount) >= 1000) {
    const k = amount / 1000
    return `৳${Number.isInteger(k) ? k : k.toFixed(1)}k`
  }
  return `৳${Math.round(amount)}`
}

export const niceAxisCeiling = (peak, isCurrency = true) => {
  if (!isCurrency) return Math.max(4, Math.ceil(peak / 4) * 4)
  if (peak <= 0) return 1000
  const magnitude = Math.pow(10, Math.floor(Math.log10(peak)))
  const normalized = peak / magnitude
  const step = normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10
  return Math.max(500, Math.ceil(peak / (magnitude * step * 0.25)) * (magnitude * step * 0.25))
}

export const PILL_TONES = {
  positive: 'bg-[#E5F0E4] text-[#2F5230]',
  negative: 'bg-[#F7E4E0] text-[#8F3A31]',
  warning: 'bg-[#F4EAD2] text-[#7A5915]',
  warm: 'bg-[#F4EAD2] text-[#7A5915]',
  info: 'bg-[#E3EAF0] text-[#33495C]',
  neutral: 'bg-[#EFECE4] text-[#5E5A52]',
}
