import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleGuestOrder } from './guestOrders'
import { dateOffsetFromDhaka, minimumDeliveryDate } from '../../../src/shared/utils/manualOrderRules'

const sessionKey = 'f'.repeat(32)
let sequence = 0
const photo = (name) => {
  const id = (++sequence).toString(16).padStart(32, '0')
  return { id, name, size: 100, type: 'image/jpeg', storageKey: `manual-orders/${sessionKey}/${id}` }
}
const values = (map) => ({ mapValue: { fields: Object.fromEntries(Object.entries(map).map(([key, value]) => [key, typeof value === 'number' ? { integerValue: String(value) } : { stringValue: String(value) }])) } })
const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

afterEach(() => { vi.unstubAllGlobals(); sequence = 0 })

describe('guest multi-product order endpoint', () => {
  it('reprices and saves several independent items, and safely returns the same order on retry', async () => {
    const now = new Date()
    const area = 'inside'
    const hasPolaroids = true
    const date = minimumDeliveryDate({ area, hasPolaroids, now })
    const files = []
    const addPhotos = (count, prefix) => Array.from({ length: count }, (_, index) => {
      const saved = photo(`${prefix}-${index + 1}.jpg`); files.push(saved); return saved
    })
    const polaroids = addPhotos(9, 'polaroid')
    const frameOne = addPhotos(1, 'frame-one')
    const frameTwo = addPhotos(1, 'frame-two')
    const miniOne = addPhotos(2, 'mini-one')
    const miniTwo = addPhotos(2, 'mini-two')
    const magazineA4 = addPhotos(2, 'mag-a4')
    const magazineA5 = addPhotos(2, 'mag-a5')
    const songOne = addPhotos(2, 'song-one')
    const songTwo = addPhotos(2, 'song-two')
    const input = {
      submissionKey: sessionKey,
      customer: { name: 'Mina', instagram: 'mina.gifts', whatsapp: '01712345678' },
      delivery: { recipient: 'Rafi', phone: '01812345678', address: 'House 4, Road 2', city: 'Dhaka', area, date },
      items: [
        { type: 'polaroids', quantity: 9, photos: polaroids },
        { type: 'frame', key: 'frame-config-1', groupKey: 'frame-group', optionId: 'Medium (8×10 in)', quantity: 1, designId: 'medium-design', photos: frameOne, price: 1 },
        { type: 'frame', key: 'frame-config-2', groupKey: 'frame-group', optionId: 'Medium (8×10 in)', quantity: 1, designId: 'medium-design', photos: frameTwo, price: 1 },
        { type: 'mini-magazine', quantity: 1, photos: miniOne, frontId: miniOne[0].id, backId: miniOne[1].id },
        { type: 'mini-magazine', quantity: 1, photos: miniTwo, frontId: miniTwo[1].id, backId: miniTwo[0].id },
        { type: 'magazine', sizeId: 'a4-20', category: 'Birthday', custom: { name: 'Asha', age: '20', date: '2026-11-05' }, photos: magazineA4, frontId: magazineA4[0].id, backId: magazineA4[1].id },
        { type: 'magazine', sizeId: 'a5-4', category: 'Couple', custom: { names: 'Mina & Rafi' }, photos: magazineA5, frontId: magazineA5[1].id, backId: magazineA5[0].id },
        { type: 'song-book', songName: 'Our Song', lyrics: 'A song with enough lyrics to lay out across the twelve printed pages.', photos: songOne, frontId: songOne[0].id, backId: songOne[1].id },
        { type: 'song-book', songName: 'Another Song', lyrics: 'A second independent song book with its own photos and cover selections.', photos: songTwo, frontId: songTwo[1].id, backId: songTwo[0].id },
      ],
    }
    const documentFields = []
    const existingById = new Map()
    const frameDesignRecord = {
      document: {
        fields: {
          value: {
            mapValue: { fields: {
              title: { stringValue: 'Medium Frame' },
              description: { stringValue: 'Medium frame size 8×10 inches' },
              status: { stringValue: 'Available' },
              designs: { arrayValue: { values: [{ mapValue: { fields: {
                id: { stringValue: 'medium-design' }, name: { stringValue: 'Medium design' }, image: { stringValue: 'https://example.test/medium.jpg' },
              } } }] } },
            } },
          },
        },
      },
    }
    const fetchMock = vi.fn(async (url, options = {}) => {
      const target = String(url)
      if (target.endsWith(':runQuery')) {
        const query = JSON.parse(options.body)?.structuredQuery
        const collectionId = query?.from?.[0]?.collectionId
        if (collectionId === 'orders') {
          const submissionFilter = query?.where?.fieldFilter
          if (submissionFilter?.field?.fieldPath === 'submissionKey') {
            const key = submissionFilter.value?.stringValue
            const match = [...existingById.entries()].find(([, body]) => body.fields?.submissionKey?.stringValue === key)
            return jsonResponse(match ? [{ document: { name: `projects/test-project/databases/(default)/documents/orders/${match[0]}`, fields: match[1].fields } }] : [{ readTime: '2026-01-01T00:00:00Z' }])
          }
          const rows = [...existingById.entries()].map(([id, body]) => ({ document: { name: `projects/test-project/databases/(default)/documents/orders/${id}`, fields: body.fields } }))
          return jsonResponse(rows.length ? rows : [{ readTime: '2026-01-01T00:00:00Z' }])
        }
        const group = query?.where?.fieldFilter?.value?.stringValue
        const record = (item) => ({ document: { fields: { value: values(item) } } })
        if (group === 'frameProducts') return jsonResponse([frameDesignRecord])
        if (group === 'miniMagazines') return jsonResponse([record({ id: 'mini-1', title: 'Mini Pocket Magazine', price: 150, minPhotos: 2, maxPhotos: 8, status: 'Available', order: 10 })])
        if (group === 'songBooks') return jsonResponse([record({ id: 'song-1', title: 'Song Book', price12: 849, price16: 1049, status: 'Available', order: 10 })])
        if (group === 'polaroidProducts') return jsonResponse([record({ id: 'polaroids', title: 'Polaroids', unitPrice: 8, minQuantity: 9, status: 'Available', order: 10 })])
        return jsonResponse([{ readTime: '2026-01-01T00:00:00Z' }])
      }
      if (target.includes('/contentData/')) {
        if (target.endsWith('printSizes--a4-20')) return jsonResponse({ fields: { value: values({ id: 'a4-20', format: 'A4', pages: 20, price: 1149, photos: '45–50' }) } })
        return jsonResponse({ error: { status: 'NOT_FOUND' } }, 404)
      }
      if (target.includes('/orders?documentId=') && options.method === 'POST') {
        const body = JSON.parse(options.body)
        const id = new URL(target).searchParams.get('documentId')
        if (existingById.has(id)) return jsonResponse({ error: { status: 'ALREADY_EXISTS' } }, 409)
        documentFields.push(body)
        existingById.set(id, body)
        return jsonResponse({ name: id })
      }
      const existing = target.match(/\/orders\/([^/?]+)$/)
      if (existing) return existingById.has(existing[1]) ? jsonResponse({ fields: existingById.get(existing[1]).fields }) : jsonResponse({}, 404)
      throw new Error(`Unexpected fetch in test: ${target}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    const env = { FIREBASE_PROJECT_ID: 'test-project', MEDIA_BUCKET: { head: vi.fn(async (key) => {
      const entry = files.find((file) => file.storageKey === key)
      return entry ? { size: entry.size, httpMetadata: { contentType: entry.type } } : null
    }) } }
    const request = () => new Request('https://worker.test/guest-orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) })

    const earliestDate = input.delivery.date
    const tooSoon = new Date(`${earliestDate}T00:00:00Z`)
    tooSoon.setUTCDate(tooSoon.getUTCDate() - 1)
    input.delivery.date = tooSoon.toISOString().slice(0, 10)
    const rejected = await handleGuestOrder(request(), env, {})
    expect(rejected.status).toBe(400)
    expect((await rejected.json()).error).toMatch(/too soon/)
    input.delivery.date = earliestDate

    input.items[1].optionId = 'Small (6×8 in)'
    const mismatchedDesign = await handleGuestOrder(request(), env, {})
    expect(mismatchedDesign.status).toBe(400)
    expect((await mismatchedDesign.json()).error).toMatch(/not available for this frame size/)
    input.items[1].optionId = 'Medium (8×10 in)'

    const first = await handleGuestOrder(request(), env, {})
    const saved = await first.json()
    expect(first.status).toBe(201)
    expect(saved.order.id).toMatch(/^PB-\d{6}-G01$/)
    expect(saved.order.items).toHaveLength(9)
    expect(saved.order.items.map((item) => item.price)).toEqual([8, 999, 999, 150, 150, 1149, 200, 849, 849])
    expect(saved.order.items[1]).toMatchObject({ qty: 1, meta: { frameSizeId: 'Medium (8\u00d710 in)', frameConfigurationId: 'frame-config-1' }, design: { id: 'medium-design' } })
    expect(saved.order.items[2].photos.files[0].storageKey).toBe(frameTwo[0].storageKey)
    expect(saved.order.items[5].photos.front).toBe(magazineA4[0].name)
    expect(saved.order.magazineTotal).toBe(1349)
    expect(saved.order.otherTotal).toBe(4068)
    const offset = dateOffsetFromDhaka(date, now)
    expect(saved.order.deliveryInfo.daysAhead).toBe(offset)
    expect(saved.order.deliveryCharge).toBe(60)
    expect(saved.order.rushCharge).toBe(100)
    expect(saved.order.total).toBe(5417 + 60 + saved.order.rushCharge)
    expect(saved.order.customer.recipient).toBe('Rafi')
    expect(saved.order.customer.name).toBe('Mina')
    expect(saved.order.deliveryInfo.recipient).toBe('Rafi')

    const retry = await handleGuestOrder(request(), env, {})
    const retried = await retry.json()
    expect(retry.status).toBe(200)
    expect(retried.order.id).toBe(saved.order.id)
    expect(documentFields).toHaveLength(1) // idempotent retry returns existing order without creating another

    const secondSessionKey = 'e'.repeat(32)
    const secondPhotos = Array.from({ length: 9 }, (_, index) => {
      const id = (++sequence).toString(16).padStart(32, '0')
      const entry = { id, name: `second-${index + 1}.jpg`, size: 100, type: 'image/jpeg', storageKey: `manual-orders/${secondSessionKey}/${id}` }
      files.push(entry)
      return entry
    })
    const secondReq = new Request('https://worker.test/guest-orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, submissionKey: secondSessionKey, items: [{ type: 'polaroids', quantity: 9, photos: secondPhotos }] }),
    })
    const second = await handleGuestOrder(secondReq, env, {})
    const secondSaved = await second.json()
    expect(second.status).toBe(201)
    expect(secondSaved.order.id).toMatch(/^PB-\d{6}-G02$/)
  })

  it('accepts a 0-photo Gift Card with optional notes and prices extra catalog add-ons cleanly', async () => {
    const now = new Date()
    const date = minimumDeliveryDate({ area: 'outside', now })
    const key = 'a'.repeat(32)
    const addonPhotoId = '1'.repeat(32)
    const addonPhoto = { id: addonPhotoId, name: 'sticker.jpg', size: 200, type: 'image/jpeg', storageKey: `manual-orders/${key}/${addonPhotoId}` }
    const existingById = new Map()
    const fetchMock = vi.fn(async (url, options = {}) => {
      const target = String(url)
      if (target.endsWith(':runQuery')) {
        const query = JSON.parse(options.body)?.structuredQuery
        const collectionId = query?.from?.[0]?.collectionId
        if (collectionId === 'orders') return jsonResponse([{ readTime: '2026-01-01T00:00:00Z' }])
        const group = query?.where?.fieldFilter?.value?.stringValue
        const record = (item) => ({ document: { fields: { value: values(item) } } })
        if (group === 'giftCards') return jsonResponse([record({ id: 'gift-1', title: 'Gift Card', priceA4: 499, priceA3: 799, status: 'Available', order: 10 })])
        if (group === 'addons') return jsonResponse([record({ id: 'sticker', name: 'Sticker Pack', status: 'Active', order: 10 })])
        return jsonResponse([{ readTime: '2026-01-01T00:00:00Z' }])
      }
      if (target.includes('/contentData/products--sticker')) {
        return jsonResponse({ fields: { value: values({ id: 'sticker', name: 'Sticker Pack', options: 'Pack of 10 | 150', status: 'Available' }) } })
      }
      if (target.includes('/contentData/orderSettings--singleton')) {
        return jsonResponse({ fields: { value: values({ insideDhakaCharge: 70, outsideDhakaCharge: 120 }) } })
      }
      if (target.includes('/contentData/')) return jsonResponse({ error: { status: 'NOT_FOUND' } }, 404)
      if (target.includes('/orders?documentId=') && options.method === 'POST') {
        const id = new URL(target).searchParams.get('documentId')
        existingById.set(id, JSON.parse(options.body))
        return jsonResponse({ name: id })
      }
      throw new Error(`Unexpected fetch in test: ${target}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    const env = {
      FIREBASE_PROJECT_ID: 'test-project',
      MEDIA_BUCKET: {
        head: vi.fn(async (storageKey) => storageKey === addonPhoto.storageKey ? { size: addonPhoto.size, httpMetadata: { contentType: addonPhoto.type } } : null),
      },
    }
    const req = new Request('https://worker.test/guest-orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        submissionKey: key,
        customer: { name: 'Rina', instagram: 'rina.bd', whatsapp: '33 7 59 41 95 15' },
        delivery: { recipient: 'Rina', phone: '01712345678', address: 'Road 5', city: 'Chattogram', area: 'outside', date },
        items: [
          { type: 'gift-card', productId: 'gift-1', sizeId: 'a4', from: 'Rina', letter: 'Happy Birthday!', notes: 'Warm tone', photos: [] },
          { type: 'catalog-addon', productId: 'sticker', optionId: 'Pack of 10', quantity: 2, photos: [addonPhoto] },
        ],
      }),
    })
    const res = await handleGuestOrder(req, env, {})
    const body = await res.json()
    expect(res.status).toBe(201)
    expect(body.order.items).toHaveLength(2)
    expect(body.order.items[0]).toMatchObject({ kind: 'gift-card', price: 499, note: 'Warm tone' })
    expect(body.order.items[1]).toMatchObject({ kind: 'product', id: 'sticker', qty: 2, price: 150 })
    expect(body.order.deliveryCharge).toBe(120)
    expect(body.order.total).toBe(499 + 300 + 120)
  })

  it('prices guest Photo Strip orders with combo + single remainder (4→140, 5→180, 6→180)', async () => {
    const now = new Date()
    const date = minimumDeliveryDate({ area: 'inside', now })
    const runCase = async (quantity, hexChar) => {
      const key = hexChar.repeat(32)
      const stripPhotoId = '9'.repeat(32)
      const stripPhoto = { id: stripPhotoId, name: 'strip.jpg', size: 150, type: 'image/jpeg', storageKey: `manual-orders/${key}/${stripPhotoId}` }
      const fetchMock = vi.fn(async (url, options = {}) => {
        const target = String(url)
        if (target.endsWith(':runQuery')) return jsonResponse([{ readTime: '2026-01-01T00:00:00Z' }])
        if (target.includes('/contentData/products--photo-strip')) {
          return jsonResponse({
            fields: {
              value: {
                mapValue: {
                  fields: {
                    id: { stringValue: 'photo-strip' },
                    name: { stringValue: 'Photo Strip' },
                    status: { stringValue: 'Available' },
                    unitPrice: { integerValue: '40' },
                    packs: {
                      arrayValue: {
                        values: [
                          values({ id: 'p3', pieces: 3, price: 100 }),
                          values({ id: 'p6', pieces: 6, price: 180 }),
                        ],
                      },
                    },
                    designs: {
                      arrayValue: {
                        values: [values({ id: 'strip-1', name: 'Classic', image: 'https://example.test/strip.jpg' })],
                      },
                    },
                  },
                },
              },
            },
          })
        }
        if (target.includes('/contentData/orderSettings--singleton')) {
          return jsonResponse({ fields: { value: values({ insideDhakaCharge: 70, outsideDhakaCharge: 120 }) } })
        }
        if (target.includes('/contentData/')) return jsonResponse({ error: { status: 'NOT_FOUND' } }, 404)
        if (target.includes('/orders?documentId=') && options.method === 'POST') return jsonResponse({ name: 'PB-TEST' })
        throw new Error(`Unexpected fetch in test: ${target}`)
      })
      vi.stubGlobal('fetch', fetchMock)
      const env = {
        FIREBASE_PROJECT_ID: 'test-project',
        MEDIA_BUCKET: {
          head: vi.fn(async (storageKey) => storageKey === stripPhoto.storageKey ? { size: stripPhoto.size, httpMetadata: { contentType: stripPhoto.type } } : null),
        },
      }
      const req = new Request('https://worker.test/guest-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionKey: key,
          customer: { name: 'Tania', instagram: 'tania.bd', whatsapp: '01712345678' },
          delivery: { recipient: 'Tania', phone: '01712345678', address: 'Mirpur 10', city: 'Dhaka', area: 'inside', date },
          items: [{ type: 'photo-strip', quantity, designId: 'strip-1', photos: [stripPhoto] }],
        }),
      })
      const res = await handleGuestOrder(req, env, {})
      expect(res.status).toBe(201)
      return (await res.json()).order
    }

    const order4 = await runCase(4, 'b')
    expect(order4.otherTotal).toBe(140)
    expect(order4.total).toBe(140 + 70)

    const order5 = await runCase(5, 'c')
    expect(order5.otherTotal).toBe(180)
    expect(order5.total).toBe(180 + 70)

    const order6 = await runCase(6, 'd')
    expect(order6.otherTotal).toBe(180)
    expect(order6.total).toBe(180 + 70)
  })
})
