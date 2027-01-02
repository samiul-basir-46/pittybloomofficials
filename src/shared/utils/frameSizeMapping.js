export const frameDimensions = (value = '') => {
  const match = String(value).match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i)
  if (!match) return ''
  return [Number(match[1]), Number(match[2])].sort((a, b) => a - b).join('x')
}

export const frameSizeIdFor = (frame, options = []) => {
  const explicit = String(frame?.sizeId || '')
  if (explicit && options.some((option) => option.id === explicit)) return explicit
  const dimensions = frameDimensions(`${frame?.title || ''} ${frame?.description || ''}`)
  if (!dimensions) return ''
  const matches = options.filter((option) => frameDimensions(option.label) === dimensions)
  return matches.length === 1 ? matches[0].id : ''
}

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i

const colorSlug = (value = '') =>
  String(value)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

export function parseFrameBorderColors(raw) {
  if (!Array.isArray(raw)) return []
  const seen = new Set()
  const result = []
  for (const entry of raw) {
    const isString = typeof entry === 'string'
    const name = String(isString ? entry : (entry?.name ?? entry?.label ?? '')).trim().slice(0, 60)
    if (!name) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    const rawId = isString ? '' : String(entry?.id ?? '').trim().slice(0, 60)
    const id = rawId || colorSlug(name) || `color-${result.length + 1}`
    const rawHex = isString ? '' : String(entry?.hex ?? entry?.color ?? '').trim()
    const hex = HEX_COLOR.test(rawHex) ? rawHex : '#2A2824'
    result.push({ id, name, hex })
  }
  return result
}

export function findFrameBorderColor(colors = [], value = '') {
  const target = String(value ?? '').trim()
  if (!target || !Array.isArray(colors) || !colors.length) return null
  const lower = target.toLowerCase()
  return colors.find((c) => c.id === target || c.id.toLowerCase() === lower || c.name.toLowerCase() === lower) ?? null
}

// Resolve the border colors configured for a specific frame product or frame size.
// Prefers an exact frame product match (when a specific frame or design is selected),
// otherwise merges unique border colors from active frames matching the chosen size.
export function borderColorsForFrameSize(
  frameProducts = [],
  sizeId = '',
  frameOptions = [],
  { frameId = '', frameDesigns = [] } = {},
) {
  const list = Array.isArray(frameProducts) ? frameProducts : []
  const activeFrames = list.filter((frame) => frame && frame.status !== 'Inactive')
  const designs = Array.isArray(frameDesigns) ? frameDesigns : []

  if (frameId) {
    const exact = activeFrames.find((frame) => frame.id === frameId) ?? list.find((frame) => frame?.id === frameId)
    if (exact) return parseFrameBorderColors(exact.borderColors)
    const exactDesign = designs.find((design) => design?.frameId === frameId && !design.inactive)
      ?? designs.find((design) => design?.frameId === frameId)
    if (exactDesign) return parseFrameBorderColors(exactDesign.borderColors)
  }

  if (sizeId) {
    const matchingFrames = activeFrames.filter((frame) => frameSizeIdFor(frame, frameOptions) === sizeId)
    if (matchingFrames.length) {
      return parseFrameBorderColors(matchingFrames.flatMap((frame) => (Array.isArray(frame.borderColors) ? frame.borderColors : [])))
    }
    const matchingDesigns = designs.filter((design) => design?.sizeId === sizeId && !design.inactive)
    if (matchingDesigns.length) {
      return parseFrameBorderColors(matchingDesigns.flatMap((design) => (Array.isArray(design.borderColors) ? design.borderColors : [])))
    }
  }

  return []
}
