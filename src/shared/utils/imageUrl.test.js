import { describe, expect, it } from 'vitest'
import { catalogImageIdFromUrl, catalogThumbUrl } from './imageUrl'

describe('catalog image thumbnail URL helper', () => {
  it('rewrites Cloudflare Worker catalog-images URLs to ?w=thumb', () => {
    const url = 'https://pittybloom-order-media.pittybloomofficials.workers.dev/catalog-images/abc123456789'
    expect(catalogImageIdFromUrl(url)).toBe('abc123456789')
    expect(catalogThumbUrl(url)).toBe(`${url}?w=thumb`)
  })

  it('does not double-append ?w=thumb or rewrite non-catalog URLs', () => {
    const alreadyThumb = 'https://pittybloom-order-media.pittybloomofficials.workers.dev/catalog-images/abc123456789?w=thumb'
    expect(catalogThumbUrl(alreadyThumb)).toBe(alreadyThumb)
    expect(catalogThumbUrl('/images/frame.jpg')).toBe('/images/frame.jpg')
    expect(catalogThumbUrl('data:image/jpeg;base64,abc')).toBe('data:image/jpeg;base64,abc')
    expect(catalogThumbUrl('blob:https://pittybloomofficials.web.app/123')).toBe('blob:https://pittybloomofficials.web.app/123')
    expect(catalogThumbUrl('https://example.com/photo.jpg')).toBe('https://example.com/photo.jpg')
  })
})
