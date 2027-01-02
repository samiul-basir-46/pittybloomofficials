import { describe, expect, it } from 'vitest'
import worker from './index.js'

function createBucket(initial = {}) {
  const store = new Map(Object.entries(initial))
  const toObj = (entry) => ({
    body: entry.body,
    size: entry.body.byteLength,
    httpEtag: entry.etag,
    writeHttpMetadata(headers) {
      headers.set('Content-Type', entry.contentType || 'image/webp')
    },
  })
  return {
    async get(key) {
      const entry = store.get(key)
      return entry ? toObj(entry) : null
    },
    async head(key) {
      const entry = store.get(key)
      return entry ? { size: entry.body.byteLength, httpEtag: entry.etag, writeHttpMetadata: toObj(entry).writeHttpMetadata } : null
    },
    async put(key, body, opts = {}) {
      const bytes = body instanceof Uint8Array ? body : new Uint8Array(await new Response(body).arrayBuffer())
      store.set(key, { body: bytes, contentType: opts.httpMetadata?.contentType || 'image/webp', etag: `"etag-${key}"` })
    },
    async delete(keys) {
      const list = Array.isArray(keys) ? keys : [keys]
      list.forEach((key) => store.delete(key))
    },
  }
}

const envWith = (initial) => ({
  MEDIA_BUCKET: createBucket(initial),
  APP_ORIGIN: 'https://pittybloomofficials.web.app',
  FIREBASE_PROJECT_ID: 'pittybloomofficials',
})

describe('Worker catalog image thumbnails and caching', () => {
  it('serves the lightweight thumbnail when ?w=thumb is requested and -thumb exists', async () => {
    const env = envWith({
      'catalog-images/design123456': { body: new Uint8Array([1, 2, 3, 4, 5, 6]), contentType: 'image/jpeg', etag: '"orig-1"' },
      'catalog-images/design123456-thumb': { body: new Uint8Array([9, 8]), contentType: 'image/webp', etag: '"thumb-1"' },
    })
    const res = await worker.fetch(new Request('https://media.test/catalog-images/design123456?w=thumb'), env)
    expect(res.status).toBe(200)
    expect(res.headers.get('X-Image-Variant')).toBe('thumb')
    expect(res.headers.get('Cache-Control')).toContain('immutable')
    expect(res.headers.get('ETag')).toBe('"thumb-1"')
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([9, 8]))
  })

  it('falls back seamlessly to the original with a short cache when -thumb is not generated yet', async () => {
    const env = envWith({
      'catalog-images/legacy123456': { body: new Uint8Array([1, 2, 3]), contentType: 'image/jpeg', etag: '"orig-2"' },
    })
    const res = await worker.fetch(new Request('https://media.test/catalog-images/legacy123456?w=thumb'), env)
    expect(res.status).toBe(200)
    expect(res.headers.get('X-Image-Variant')).toBe('original')
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=300')
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
  })

  it('supports HEAD probe and 304 Not Modified via ETag', async () => {
    const env = envWith({
      'catalog-images/design123456-thumb': { body: new Uint8Array([7, 7, 7]), contentType: 'image/webp', etag: '"thumb-3"' },
    })
    const headRes = await worker.fetch(new Request('https://media.test/catalog-images/design123456?w=thumb', { method: 'HEAD' }), env)
    expect(headRes.status).toBe(200)
    expect(headRes.headers.get('X-Image-Variant')).toBe('thumb')
    expect(headRes.headers.get('Content-Length')).toBe('3')
    expect((await headRes.arrayBuffer()).byteLength).toBe(0)

    const notModified = await worker.fetch(
      new Request('https://media.test/catalog-images/design123456?w=thumb', { headers: { 'If-None-Match': '"thumb-3"' } }),
      env,
    )
    expect(notModified.status).toBe(304)
  })
})
