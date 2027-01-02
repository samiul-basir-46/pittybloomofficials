const CATALOG_IMAGE_PATH = /\/catalog-images\/([a-zA-Z0-9_-]{8,80})$/

export function catalogImageIdFromUrl(url) {
  if (typeof url !== 'string' || !url) return ''
  try {
    const parsed = new URL(url, 'https://pittybloom.local')
    const match = parsed.pathname.match(CATALOG_IMAGE_PATH)
    return match ? match[1] : ''
  } catch {
    return ''
  }
}

// Rewrites Cloudflare R2 catalog-image URLs to request the lightweight 320px thumbnail variant.
// The Worker serves the pre-generated thumbnail if available and falls back seamlessly to the original.
export function catalogThumbUrl(url) {
  if (typeof url !== 'string' || !url) return url || ''
  if (url.startsWith('data:') || url.startsWith('blob:')) return url
  if (!catalogImageIdFromUrl(url)) return url
  if (/[?&]w=/.test(url)) return url
  return `${url}${url.includes('?') ? '&' : '?'}w=thumb`
}
