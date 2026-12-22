import { describe, expect, it } from 'vitest'
import {
  ONLINE_WINDOW_MS,
  classifyVisitorPath,
  computeLiveStats,
  isAdminPath,
} from '../visitorAnalytics'

const fakeTs = (ms) => ({ toMillis: () => ms })

describe('visitorAnalytics live presence calculations', () => {
  it('excludes /admin routes and classifies order forms vs storefront browsing', () => {
    expect(isAdminPath('/admin')).toBe(true)
    expect(isAdminPath('/admin/orders')).toBe(true)
    expect(isAdminPath('/order-form')).toBe(false)
    expect(isAdminPath('/')).toBe(false)

    expect(classifyVisitorPath('/order-form')).toBe('ordering')
    expect(classifyVisitorPath('/magazines/abc/order')).toBe('ordering')
    expect(classifyVisitorPath('/advance-payment/PB-1')).toBe('ordering')
    expect(classifyVisitorPath('/cart')).toBe('ordering')
    expect(classifyVisitorPath('/')).toBe('browsing')
    expect(classifyVisitorPath('/magazines')).toBe('browsing')
  })

  it('counts active visitors accurately using server timestamps even when local clocks are skewed by hours', () => {
    const serverNow = 1_750_000_000_000
    // Admin laptop clock is 4 hours ahead of real server time
    const skewedAdminLocalNow = serverNow + 4 * 60 * 60 * 1000

    const rows = [
      // Customer filling guest order form 12s ago (even though their local ISO string was 3 hours off!)
      { lastSeenAt: fakeTs(serverNow - 12_000), lastSeen: '2020-01-01T00:00:00.000Z', path: '/order-form', active: true },
      // Customer browsing magazines 45s ago
      { lastSeenAt: fakeTs(serverNow - 45_000), path: '/magazines', active: true },
      // Customer who closed the tab (active: false)
      { lastSeenAt: fakeTs(serverNow - 5_000), path: '/order-form', active: false },
      // Admin tab should never be counted even if present
      { lastSeenAt: fakeTs(serverNow - 2_000), path: '/admin', active: true },
      // Stale session older than ONLINE_WINDOW_MS
      { lastSeenAt: fakeTs(serverNow - ONLINE_WINDOW_MS - 5_000), path: '/', active: true },
    ]

    const stats = computeLiveStats(rows, serverNow, skewedAdminLocalNow, ONLINE_WINDOW_MS)
    expect(stats).toEqual({ online: 2, ordering: 1, browsing: 1 })
  })

  it('still counts legacy open-tab visitors that only have ISO lastSeen strings', () => {
    const now = Date.now()
    const rows = [
      { lastSeen: new Date(now - 10_000).toISOString() },
      { lastSeen: new Date(now - ONLINE_WINDOW_MS - 10_000).toISOString() },
    ]
    const stats = computeLiveStats(rows, now, now, ONLINE_WINDOW_MS)
    expect(stats).toEqual({ online: 1, ordering: 0, browsing: 1 })
  })
})
