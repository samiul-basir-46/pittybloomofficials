import { beforeEach, describe, expect, it } from 'vitest'
import {
  extractDeliveryFromOrder,
  findReturningCustomerInOrders,
  findSavedDeliveryByPhone,
  getLastSavedDelivery,
  lookupDeliveryByPhone,
  normalizePhoneKey,
  rememberSavedDelivery,
} from './customerAutofill'

describe('customerAutofill', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('normalizes Bangladeshi and international phone numbers consistently', () => {
    expect(normalizePhoneKey('0 1623-638699')).toBe('01623638699')
    expect(normalizePhoneKey('+880 1623-638699')).toBe('01623638699')
    expect(normalizePhoneKey('8801623638699')).toBe('01623638699')
    expect(normalizePhoneKey('33 7 59 41 95 15')).toBe('33759419515')
    expect(normalizePhoneKey('+33 7 59 41 95 15')).toBe('33759419515')
    expect(normalizePhoneKey('0033 7 59 41 95 15')).toBe('33759419515')
  })

  it('finds the latest matching returning customer across orders by delivery phone or WhatsApp', () => {
    const orders = [
      {
        id: 'PB-261201-01',
        createdAt: '2026-12-01T10:00:00Z',
        customer: { name: 'Rimon Old', phone: '33 7 59 41 95 15', deliveryPhone: '01623638699', instagram: '@rimon_old', address: 'Old Road, Dhaka' },
        deliveryInfo: { city: 'Dhaka', location: 'inside' },
      },
      {
        id: 'PB-261220-02',
        createdAt: '2026-12-20T12:00:00Z',
        customer: { name: 'Rimon', recipient: 'Rimon', phone: '33 7 59 41 95 15', whatsapp: '33 7 59 41 95 15', deliveryPhone: '01623638699', instagram: '@rimon_bd', address: 'DC Bangla Road, Brahmanbaria' },
        deliveryInfo: { city: 'Brahmanbaria', location: 'outside', phone: '01623638699' },
      },
    ]

    const match = findReturningCustomerInOrders(orders, '0 1623-638699')
    expect(match).toMatchObject({
      name: 'Rimon',
      recipient: 'Rimon',
      deliveryPhone: '01623638699',
      whatsapp: '33 7 59 41 95 15',
      instagram: 'rimon_bd',
      address: 'DC Bangla Road',
      city: 'Brahmanbaria',
      area: 'outside',
      orderCount: 2,
      lastOrderId: 'PB-261220-02',
    })

    const byForeignWa = findReturningCustomerInOrders(orders, '+33 7 59 41 95 15')
    expect(byForeignWa?.name).toBe('Rimon')
    expect(byForeignWa?.deliveryPhone).toBe('01623638699')
  })

  it('remembers and looks up device-saved delivery info without leaking across unrelated numbers', () => {
    rememberSavedDelivery({
      name: 'Nadia',
      recipient: 'Rafi',
      deliveryPhone: '01812345678',
      whatsapp: '+44 7700 900077',
      instagram: '@nadia_uk',
      address: 'House 4, Road 2, Dhaka',
      city: 'Dhaka',
      area: 'inside',
    })

    expect(getLastSavedDelivery()).toMatchObject({
      recipient: 'Rafi',
      address: 'House 4, Road 2',
      city: 'Dhaka',
      area: 'inside',
    })
    expect(findSavedDeliveryByPhone('018-1234-5678')?.recipient).toBe('Rafi')
    expect(lookupDeliveryByPhone('0044 7700 900077', [])?.name).toBe('Nadia')
    expect(findSavedDeliveryByPhone('01799999999')).toBeNull()
    expect(extractDeliveryFromOrder(null)).toBeNull()
  })
})
