import { describe, expect, it } from 'vitest'
import {
  buildTrackingTimeline,
  classifyTrackingMessageStage,
  mapCourierStatusToOrder,
  parseSteadfastTimestamp,
  safeSteadfastTrackingUrl,
} from './steadfastTracking'

describe('steadfastTracking shared utilities', () => {
  it('maps Steadfast statuses safely without inflating revenue on partial_delivered or cancelled', () => {
    expect(mapCourierStatusToOrder('Shipped', 'in_review')).toMatchObject({ orderStatus: 'Shipped', courierStatus: 'in_review', shouldSetCompletedAt: false })
    expect(mapCourierStatusToOrder('Shipped', 'pending')).toMatchObject({ orderStatus: 'Shipped', courierStatus: 'pending', shouldSetCompletedAt: false })
    expect(mapCourierStatusToOrder('Shipped', 'delivered')).toMatchObject({ orderStatus: 'Delivered', courierStatus: 'delivered', shouldSetCompletedAt: true })
    expect(mapCourierStatusToOrder('Shipped', 'delivered_approval_pending')).toMatchObject({ orderStatus: 'Shipped', shouldSetCompletedAt: false })
    expect(mapCourierStatusToOrder('Shipped', 'partial_delivered')).toMatchObject({ orderStatus: 'Shipped', isAlert: true, alertType: 'partial_delivered' })
    expect(mapCourierStatusToOrder('Shipped', 'hold')).toMatchObject({ orderStatus: 'Shipped', isAlert: true, alertType: 'hold' })
    expect(mapCourierStatusToOrder('Shipped', 'cancelled')).toMatchObject({ orderStatus: 'Shipped', isAlert: true, alertType: 'cancelled' })
    expect(mapCourierStatusToOrder('Shipped', 'some_future_status')).toMatchObject({ orderStatus: 'Shipped', courierStatus: 'some_future_status' })
    expect(mapCourierStatusToOrder('Delivered', 'pending')).toMatchObject({ orderStatus: 'Delivered', shouldSetCompletedAt: false })
  })

  it('parses Steadfast Asia/Dhaka SQL timestamps and rejects bogus dates', () => {
    expect(parseSteadfastTimestamp('2025-03-02 12:45:30')).toBe('2025-03-02T06:45:30.000Z')
    expect(parseSteadfastTimestamp('')).toBe('')
    expect(parseSteadfastTimestamp('not-a-date')).toBe('')
  })

  it('only validates official HTTPS Steadfast tracking URLs', () => {
    expect(safeSteadfastTrackingUrl('https://steadfast.com.bd/t/ABC123')).toBe('https://steadfast.com.bd/t/ABC123')
    expect(safeSteadfastTrackingUrl('https://evil.example/t/ABC123')).toBe('')
    expect(safeSteadfastTrackingUrl('http://steadfast.com.bd/t/ABC123')).toBe('')
  })

  it('classifies clear tracking messages and leaves ambiguous ones null', () => {
    expect(classifyTrackingMessageStage('Consignment sent to MIRPUR WAREHOUSE.')).toBe('in_transit')
    expect(classifyTrackingMessageStage('Parcel assigned to rider for delivery.')).toBe('out_for_delivery')
    expect(classifyTrackingMessageStage('Package put on hold due to customer request.')).toBe('hold')
    expect(classifyTrackingMessageStage('Your package has been delivered successfully.')).toBe('delivered')
    expect(classifyTrackingMessageStage('Consignment note updated.')).toBeNull()
  })

  it('builds an honest 6-stage timeline where placing an order immediately confirms it', () => {
    const fresh = {
      id: 'PB-261221-00',
      createdAt: '2026-12-21T03:00:00.000Z',
      status: 'New',
      trackingHistory: [],
    }
    const freshTimeline = buildTrackingTimeline(fresh)
    expect(freshTimeline.stages[0]).toMatchObject({
      key: 'confirmed',
      title: 'Order Confirmed',
      done: true,
      current: true,
      timestamp: '2026-12-21T03:00:00.000Z',
    })
    expect(freshTimeline.stages[1]).toMatchObject({ key: 'processing', done: false, current: false })

    const order = {
      id: 'PB-261221-01',
      createdAt: '2026-12-21T03:00:00.000Z',
      status: 'Shipped',
      courierStatus: 'in_review',
      dispatchDate: '2026-12-21T08:00:00.000Z',
      trackingNumber: 'SF123',
      consignmentId: '999',
      trackingHistory: [],
    }
    const { stages, specialStatus } = buildTrackingTimeline(order)
    expect(stages.map((s) => s.title)).toEqual([
      'Order Confirmed',
      'Processing',
      'Dispatched',
      'In Transit',
      'Out for Delivery',
      'Delivered',
    ])
    expect(stages[0]).toMatchObject({ done: true, timestamp: '2026-12-21T03:00:00.000Z' })
    expect(stages[1]).toMatchObject({ done: true, timestamp: '' })
    expect(stages[2]).toMatchObject({ done: true, current: true, timestamp: '2026-12-21T08:00:00.000Z' })
    expect(stages[3]).toMatchObject({ done: false, timestamp: '' })
    expect(stages[4]).toMatchObject({ done: false, timestamp: '' })
    expect(stages[5]).toMatchObject({ done: false, timestamp: '' })
    expect(specialStatus).toBeNull()

    const holdTimeline = buildTrackingTimeline({ ...order, courierStatus: 'hold', courierMessage: 'Customer unreachable' })
    expect(holdTimeline.specialStatus).toMatchObject({ type: 'hold', title: 'On Hold', description: 'Customer unreachable' })
  })

  it('advances to "In Transit" once Steadfast reports the parcel as pending, even with no free-text tracking message', () => {
    // Steadfast's webhook/status API never says "in transit" or "out for delivery" by name — only in_review, pending,
    // delivered, partial_delivered, cancelled or unknown. Without this, a parcel with status `pending` and no matching
    // tracking_update text would stay stuck on "Dispatched" for its entire trip.
    const order = {
      id: 'PB-261221-02',
      createdAt: '2026-12-21T03:00:00.000Z',
      status: 'Shipped',
      courierStatus: 'pending',
      courierStatusUpdatedAt: '2026-12-21T09:00:00.000Z',
      dispatchDate: '2026-12-21T08:00:00.000Z',
      trackingNumber: 'SF123',
      consignmentId: '999',
      trackingHistory: [],
    }
    const { stages } = buildTrackingTimeline(order)
    const inTransit = stages.find((s) => s.key === 'in_transit')
    expect(inTransit).toMatchObject({ done: true, current: true, timestamp: '2026-12-21T09:00:00.000Z' })
    const outForDelivery = stages.find((s) => s.key === 'out_for_delivery')
    expect(outForDelivery).toMatchObject({ done: false })
  })
})
