import { afterEach, describe, expect, it, vi } from 'vitest'
import { decodeFields, encodeFields } from './guestOrders'
import {
  computeHmacHex,
  handleClearSteadfastWebhookLogs,
  handleSteadfastDispatch,
  handleSteadfastStatusRefresh,
  handleSteadfastWebhook,
} from './steadfast'

const WEBHOOK_TOKEN = 'test-webhook-secret-token_123'

function createMemoryR2() {
  const objects = new Map()
  return {
    objects,
    get: vi.fn(async (key) => {
      const entry = objects.get(key)
      if (!entry) return null
      return {
        key,
        customMetadata: entry.customMetadata || {},
        uploaded: entry.uploaded,
        json: async () => JSON.parse(entry.body),
      }
    }),
    put: vi.fn(async (key, body, options = {}) => {
      objects.set(key, {
        body: typeof body === 'string' ? body : String(body),
        customMetadata: options.customMetadata || {},
        uploaded: new Date().toISOString(),
      })
    }),
    delete: vi.fn(async (key) => {
      objects.delete(key)
    }),
    list: vi.fn(async ({ prefix = '' } = {}) => ({
      objects: [...objects.entries()]
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, value]) => ({ key, uploaded: value.uploaded, customMetadata: value.customMetadata })),
    })),
  }
}

function createFakeFirestore(initialOrders = {}) {
  const orders = new Map(Object.entries(initialOrders).map(([id, data]) => [id, structuredClone(data)]))
  const response = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

  const handle = (url, options = {}) => {
    const target = String(url)
    if (!target.includes('firestore.googleapis.com')) return null
    if (target.endsWith(':runQuery')) {
      const query = JSON.parse(options.body)?.structuredQuery
      const field = query?.where?.fieldFilter?.field?.fieldPath
      const val = query?.where?.fieldFilter?.value?.stringValue ?? query?.where?.fieldFilter?.value?.integerValue
      const match = [...orders.entries()].find(([, doc]) => String(doc[field] ?? '') === String(val))
      return response(match
        ? [{ document: { name: `projects/test-project/databases/(default)/documents/orders/${match[0]}`, fields: encodeFields(match[1]) } }]
        : [{ readTime: '2026-12-21T00:00:00Z' }])
    }
    const idMatch = target.match(/\/orders\/([^/?]+)/)
    if (idMatch) {
      const id = decodeURIComponent(idMatch[1])
      if ((options.method || 'GET') === 'GET') {
        return orders.has(id) ? response({ fields: encodeFields(orders.get(id)) }) : response({}, 404)
      }
      if (options.method === 'PATCH') {
        const current = orders.get(id) ?? { id }
        const incoming = decodeFields(JSON.parse(options.body).fields ?? {})
        orders.set(id, { ...current, ...incoming })
        return response({ fields: encodeFields(orders.get(id)) })
      }
    }
    return response({}, 404)
  }

  return { orders, handle }
}

async function signedWebhookRequest(payload, { secret = WEBHOOK_TOKEN, signature, bearer = secret, idempotencyKey } = {}) {
  const rawBody = JSON.stringify(payload)
  const sig = signature ?? await computeHmacHex(secret, rawBody)
  const headers = { 'Content-Type': 'application/json' }
  if (sig) headers['X-Signature'] = sig
  if (bearer) headers.Authorization = `Bearer ${bearer}`
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey
  return new Request('https://worker.test/steadfast/webhook', { method: 'POST', headers, body: rawBody })
}

afterEach(() => { vi.unstubAllGlobals() })

describe('Steadfast Worker webhook, dispatch guard, and status refresh', () => {
  it('rejects unauthenticated or forged webhook signatures and accepts valid signed updates idempotently', async () => {
    const db = createFakeFirestore({
      'PB-261221-01': {
        id: 'PB-261221-01',
        status: 'Shipped',
        consignmentId: '12345',
        trackingNumber: 'SF12345',
        courierStatus: 'in_review',
        trackingHistory: [],
        processedWebhookKeys: [],
      },
    })
    const bucket = createMemoryR2()
    const env = {
      FIREBASE_PROJECT_ID: 'test-project',
      STEADFAST_WEBHOOK_TOKEN: WEBHOOK_TOKEN,
      MEDIA_BUCKET: bucket,
    }
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
      const res = db.handle(url, opts)
      if (res) return res
      throw new Error(`Unexpected fetch: ${url}`)
    }))

    // Missing token secret
    const noSecret = await handleSteadfastWebhook(
      await signedWebhookRequest({ notification_type: 'delivery_status', invoice: 'PB-261221-01', status: 'delivered' }),
      { ...env, STEADFAST_WEBHOOK_TOKEN: '' },
      null,
    )
    expect(noSecret.status).toBe(503)

    // Invalid X-Signature
    const badSig = await handleSteadfastWebhook(
      await signedWebhookRequest({ notification_type: 'delivery_status', invoice: 'PB-261221-01', status: 'delivered' }, { signature: 'deadbeef' }),
      env,
      null,
    )
    expect(badSig.status).toBe(401)

    // Mismatched Bearer token
    const badBearer = await handleSteadfastWebhook(
      await signedWebhookRequest({ notification_type: 'delivery_status', invoice: 'PB-261221-01', status: 'delivered' }, { bearer: 'wrong-token' }),
      env,
      null,
    )
    expect(badBearer.status).toBe(401)

    // Consignment mismatch blocked with 409
    const mismatch = await handleSteadfastWebhook(
      await signedWebhookRequest({
        notification_type: 'delivery_status',
        consignment_id: 99999,
        invoice: 'PB-261221-01',
        status: 'delivered',
      }),
      env,
      null,
    )
    expect(mismatch.status).toBe(409)

    // Valid tracking_update -> in_transit stage
    const transitReq = await signedWebhookRequest(
      {
        notification_type: 'tracking_update',
        consignment_id: 12345,
        invoice: 'PB-261221-01',
        tracking_code: 'SF12345',
        tracking_message: 'Consignment sent to MIRPUR WAREHOUSE.',
        updated_at: '2026-12-21 15:00:00',
      },
      { idempotencyKey: 'evt-transit-1' },
    )
    const transitRes = await handleSteadfastWebhook(transitReq, env, null)
    expect(transitRes.status).toBe(200)
    expect(db.orders.get('PB-261221-01').trackingHistory).toHaveLength(1)
    expect(db.orders.get('PB-261221-01').trackingHistory[0]).toMatchObject({
      stage: 'in_transit',
      source: 'Webhook',
      timestamp: '2026-12-21T09:00:00.000Z',
    })

    // Duplicate retry with same Idempotency-Key is ignored
    const dupRes = await handleSteadfastWebhook(
      await signedWebhookRequest(
        {
          notification_type: 'tracking_update',
          consignment_id: 12345,
          invoice: 'PB-261221-01',
          tracking_message: 'Consignment sent to MIRPUR WAREHOUSE.',
          updated_at: '2026-12-21 15:00:00',
        },
        { idempotencyKey: 'evt-transit-1' },
      ),
      env,
      null,
    )
    expect(dupRes.status).toBe(200)
    expect(await dupRes.json()).toMatchObject({ duplicate: true })
    expect(db.orders.get('PB-261221-01').trackingHistory).toHaveLength(1)

    // Partial delivered keeps order.status = 'Shipped' (protects Revenue)
    const partialRes = await handleSteadfastWebhook(
      await signedWebhookRequest(
        {
          notification_type: 'delivery_status',
          consignment_id: 12345,
          invoice: 'PB-261221-01',
          status: 'partial_delivered',
          tracking_message: 'Customer accepted 1 of 2 items.',
          updated_at: '2026-12-21 16:00:00',
        },
        { idempotencyKey: 'evt-partial-1' },
      ),
      env,
      null,
    )
    expect(partialRes.status).toBe(200)
    expect(db.orders.get('PB-261221-01').status).toBe('Shipped')
    expect(db.orders.get('PB-261221-01').courierStatus).toBe('partial_delivered')

    // Final delivered promotes order.status -> 'Delivered' and sets completedAt
    const deliveredRes = await handleSteadfastWebhook(
      await signedWebhookRequest(
        {
          notification_type: 'delivery_status',
          consignment_id: 12345,
          invoice: 'PB-261221-01',
          status: 'delivered',
          tracking_message: 'Your package has been delivered successfully.',
          updated_at: '2026-12-21 18:30:00',
        },
        { idempotencyKey: 'evt-deliv-1' },
      ),
      env,
      null,
    )
    expect(deliveredRes.status).toBe(200)
    expect(db.orders.get('PB-261221-01').status).toBe('Delivered')
    expect(db.orders.get('PB-261221-01').completedAt).toBe('2026-12-21T12:30:00.000Z')

    // Non-order event acknowledged cleanly and logged to R2
    const pickupRes = await handleSteadfastWebhook(
      await signedWebhookRequest({ notification_type: 'pickup_request', note: 'Pickup requested' }),
      env,
      null,
    )
    expect(pickupRes.status).toBe(200)
    expect(await pickupRes.json()).toMatchObject({ ignored: true })
    expect(bucket.objects.size).toBeGreaterThanOrEqual(4)
  })

  it("describes a consignment_update webhook from Steadfast's real `changed`/`values` fields, not cod_amount", async () => {
    const db = createFakeFirestore({
      'PB-261221-03': {
        id: 'PB-261221-03',
        status: 'Shipped',
        consignmentId: '12345',
        courierStatus: 'in_review',
        trackingHistory: [],
        processedWebhookKeys: [],
      },
    })
    const bucket = createMemoryR2()
    const env = { FIREBASE_PROJECT_ID: 'test-project', STEADFAST_WEBHOOK_TOKEN: WEBHOOK_TOKEN, MEDIA_BUCKET: bucket }
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
      const res = db.handle(url, opts)
      if (res) return res
      throw new Error(`Unexpected fetch: ${url}`)
    }))

    const req = await signedWebhookRequest({
      notification_type: 'consignment_update',
      consignment_id: 12345,
      invoice: 'PB-261221-03',
      changed: ['cus_address'],
      values: { cus_address: 'House 12, Road 5, Mirpur' },
      updated_at: '2026-12-21 13:20:00',
    })
    const res = await handleSteadfastWebhook(req, env, null)
    expect(res.status).toBe(200)
    const entry = db.orders.get('PB-261221-03').trackingHistory.at(-1)
    expect(entry.description).toBe('Delivery address updated to House 12, Road 5, Mirpur.')
  })

  it('prevents duplicate parcel dispatch on the server and records dispatch metadata', async () => {
    const db = createFakeFirestore({
      'PB-261221-02': { id: 'PB-261221-02', status: 'In production', trackingHistory: [] },
    })
    const bucket = createMemoryR2()
    const env = {
      FIREBASE_PROJECT_ID: 'test-project',
      STEADFAST_API_KEY: 'api-key',
      STEADFAST_SECRET_KEY: 'secret-key',
      MEDIA_BUCKET: bucket,
    }
    const fetchMock = vi.fn(async (url, opts) => {
      const fsRes = db.handle(url, opts)
      if (fsRes) return fsRes
      if (String(url).endsWith('/create_order')) {
        return new Response(JSON.stringify({
          status: 200,
          consignment: {
            consignment_id: 555666,
            tracking_code: 'SF555666',
            status: 'in_review',
            tracking_link: 'https://steadfast.com.bd/t/SF555666',
          },
        }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }
      throw new Error(`Unexpected fetch: ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const body = {
      invoice: 'PB-261221-02',
      recipient_name: 'Nusrat',
      recipient_phone: '01712345678',
      recipient_address: 'House 9, Dhanmondi, Dhaka',
      cod_amount: '850',
    }
    const first = await handleSteadfastDispatch(
      new Request('https://worker.test/steadfast/dispatch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      env,
      {},
    )
    expect(first.status).toBe(201)
    const firstJson = await first.json()
    expect(firstJson).toMatchObject({ consignment_id: '555666', tracking_code: 'SF555666', courier_status: 'in_review', saved_to_order: true })
    expect(db.orders.get('PB-261221-02').trackingHistory).toHaveLength(1)

    // Second click refused with 409 Conflict, and create_order is NOT called a second time
    const second = await handleSteadfastDispatch(
      new Request('https://worker.test/steadfast/dispatch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      env,
      {},
    )
    expect(second.status).toBe(409)
    expect(fetchMock.mock.calls.filter(([u]) => String(u).endsWith('/create_order'))).toHaveLength(1)
  })

  it('refreshes status via Steadfast API without duplicating unchanged history entries', async () => {
    const db = createFakeFirestore({
      'PB-261221-03': {
        id: 'PB-261221-03',
        status: 'Shipped',
        consignmentId: '777',
        trackingNumber: 'SF777',
        courierStatus: 'in_review',
        trackingHistory: [],
      },
    })
    const env = {
      FIREBASE_PROJECT_ID: 'test-project',
      STEADFAST_API_KEY: 'api-key',
      STEADFAST_SECRET_KEY: 'secret-key',
      MEDIA_BUCKET: createMemoryR2(),
    }
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
      const fsRes = db.handle(url, opts)
      if (fsRes) return fsRes
      if (String(url).includes('/status_by_cid/777')) {
        return new Response(JSON.stringify({ status: 200, delivery_status: 'hold' }), { status: 200 })
      }
      throw new Error(`Unexpected fetch: ${url}`)
    }))

    const first = await handleSteadfastStatusRefresh(new Request('https://worker.test/steadfast/status/PB-261221-03'), env, 'PB-261221-03', {})
    expect(first.status).toBe(200)
    expect(await first.json()).toMatchObject({ courierStatus: 'hold', orderStatus: 'Shipped', changed: true })
    expect(db.orders.get('PB-261221-03').trackingHistory).toHaveLength(1)

    const second = await handleSteadfastStatusRefresh(new Request('https://worker.test/steadfast/status/PB-261221-03'), env, 'PB-261221-03', {})
    expect(second.status).toBe(200)
    expect(await second.json()).toMatchObject({ courierStatus: 'hold', changed: false })
    expect(db.orders.get('PB-261221-03').trackingHistory).toHaveLength(1)
  })

  it('handles consignment_update with changed/values + tracking_id, return_list_accepted arrays, and clears only unauthorized logs', async () => {
    const db = createFakeFirestore({
      'PB-261219-G01': {
        id: 'PB-261219-G01',
        status: 'Shipped',
        consignmentId: '336754310',
        courierStatus: 'pending',
        trackingHistory: [],
        processedWebhookKeys: [],
      },
    })
    const bucket = createMemoryR2()
    bucket.delete = vi.fn(async (keys) => {
      for (const key of Array.isArray(keys) ? keys : [keys]) bucket.objects.delete(key)
    })
    const env = {
      FIREBASE_PROJECT_ID: 'test-project',
      STEADFAST_WEBHOOK_TOKEN: WEBHOOK_TOKEN,
      MEDIA_BUCKET: bucket,
    }
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
      const res = db.handle(url, opts)
      if (res) return res
      throw new Error(`Unexpected fetch: ${url}`)
    }))

    // Log one unauthorized event
    const badRes = await handleSteadfastWebhook(
      await signedWebhookRequest({ notification_type: 'delivery_status' }, { signature: '' }),
      env,
      null,
    )
    expect(badRes.status).toBe(401)

    // consignment_update with changed/values/tracking_id/event_id
    const updRes = await handleSteadfastWebhook(
      await signedWebhookRequest({
        notification_type: 'consignment_update',
        event_id: 'evt-cod-440',
        consignment_id: 336754310,
        invoice: 'PB-261219-G01',
        tracking_id: 'SFR261221TEST',
        changed: ['cod_amount'],
        values: { cod_amount: '440' },
        updated_at: '2026-12-22 11:46:56',
      }),
      env,
      null,
    )
    expect(updRes.status).toBe(200)
    expect(db.orders.get('PB-261219-G01').trackingNumber).toBe('SFR261221TEST')
    expect(db.orders.get('PB-261219-G01').trackingHistory[0].description).toMatch(/440/)

    // return_list_accepted array updates matching order
    const retRes = await handleSteadfastWebhook(
      await signedWebhookRequest({
        notification_type: 'return_list_accepted',
        event_id: 'evt-ret-1',
        return_list_id: 77,
        consignments: [{ consignment_id: 336754310, invoice: 'PB-261219-G01' }],
        updated_at: '2026-12-22 12:00:00',
      }),
      env,
      null,
    )
    expect(retRes.status).toBe(200)
    expect(db.orders.get('PB-261219-G01').courierStatus).toBe('returned')

    // Clear only unauthorized logs -> synced logs remain untouched
    const beforeCount = bucket.objects.size
    const clearRes = await handleClearSteadfastWebhookLogs(
      new Request('https://worker.test/steadfast/webhook-logs?outcome=unauthorized', { method: 'DELETE' }),
      env,
      new URL('https://worker.test/steadfast/webhook-logs?outcome=unauthorized'),
      {},
    )
    expect(clearRes.status).toBe(200)
    expect(await clearRes.json()).toMatchObject({ deleted: 1 })
    expect(bucket.objects.size).toBe(beforeCount - 1)
  })
})
