import { beforeEach, describe, expect, it } from 'vitest'
import { ordersApi } from '../../shared/services/contentService'

describe('manual admin order IDs', () => {
  beforeEach(() => { localStorage.clear() })

  it('assigns sequential PB-YYMMDD-M01, M02 IDs independent of website and guest orders', async () => {
    const web = await ordersApi.place({ createdAt: '2026-12-10T01:00:00.000Z', status: 'New', customer: { name: 'Web' }, items: [], total: 500 })
    const day = web.id.split('-')[1]
    await ordersApi.save({ id: `PB-${day}-G01`, createdAt: '2026-12-10T01:05:00.000Z', status: 'New', customer: { name: 'Guest' }, items: [], total: 600 })

    const first = await ordersApi.createManual({ createdAt: '2026-12-10T01:10:00.000Z', status: 'New', customer: { name: 'Manual 1' }, items: [], total: 700 })
    const second = await ordersApi.createManual({ createdAt: '2026-12-10T01:15:00.000Z', status: 'New', customer: { name: 'Manual 2' }, items: [], total: 800 })

    expect(first.id).toBe(`PB-${day}-M01`)
    expect(second.id).toBe(`PB-${day}-M02`)
  })
})
