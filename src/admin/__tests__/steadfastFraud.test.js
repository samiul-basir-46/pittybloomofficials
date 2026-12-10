import { describe, expect, it } from 'vitest'
import { evaluateFraudRisk, normalizeBangladeshPhone } from '../steadfastApi'

describe('normalizeBangladeshPhone', () => {
  it('accepts local and +880 formats and rejects invalid numbers', () => {
    expect(normalizeBangladeshPhone('01712345678')).toBe('01712345678')
    expect(normalizeBangladeshPhone('+880 1712-345678')).toBe('01712345678')
    expect(normalizeBangladeshPhone('8801912345678')).toBe('01912345678')
    expect(normalizeBangladeshPhone('01212345678')).toBe('')
    expect(normalizeBangladeshPhone('0171234')).toBe('')
  })
})

describe('evaluateFraudRisk', () => {
  it('marks high-delivery clean customers as safe (matching Steadfast score payload)', () => {
    const result = evaluateFraudRisk({
      status: 200,
      phone: '01712345678',
      delivery_ratio: 92,
      cancellation_ratio: 7,
      volume_band: 'high',
      volume_range: '50+',
      delivered_count: 58,
      cancelled_count: 5,
      total_reports: 0,
      fraud_categories: [],
      score: null,
      level: null,
      reasons: [],
      scoring_disabled: true,
      doubtful_reports: false,
    })
    expect(result.status).toBe('safe')
    expect(result.label).toBe('Safe')
    expect(result.deliveredCount).toBe(58)
    expect(result.cancelledCount).toBe(5)
    expect(result.volumeRange).toBe('50+')
  })

  it('marks customers with merchant fraud reports or doubtful reports as unsafe', () => {
    expect(evaluateFraudRisk({ delivered_count: 10, cancelled_count: 0, delivery_ratio: 100, cancellation_ratio: 0, total_reports: 2 }).status).toBe('unsafe')
    expect(evaluateFraudRisk({ delivered_count: 10, cancelled_count: 0, delivery_ratio: 100, cancellation_ratio: 0, total_reports: 0, doubtful_reports: true }).status).toBe('unsafe')
  })

  it('marks low delivery ratio as unsafe and moderate delivery ratio as caution', () => {
    expect(evaluateFraudRisk({ delivered_count: 2, cancelled_count: 3, delivery_ratio: 40, cancellation_ratio: 60, total_reports: 0 }).status).toBe('unsafe')
    expect(evaluateFraudRisk({ delivered_count: 7, cancelled_count: 3, delivery_ratio: 70, cancellation_ratio: 30, total_reports: 0 }).status).toBe('caution')
  })

  it('marks customers with zero finished parcels and zero reports as no parcel history', () => {
    const result = evaluateFraudRisk({ delivered_count: 0, cancelled_count: 0, delivery_ratio: 0, cancellation_ratio: 0, total_reports: 0 })
    expect(result.status).toBe('new')
    expect(result.label).toBe('No parcel history')
  })
})
