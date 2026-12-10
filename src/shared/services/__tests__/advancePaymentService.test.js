import { beforeEach, describe, expect, it } from 'vitest'
import { ordersApi } from '../contentService'
import { advancePaymentsApi } from '../advancePaymentService'
import { BANK_METHOD_NAME, calculateAdvanceAmount, PAYMENT_STATUS, paymentSummaryFor, roundToNearestTen } from '../../utils/advancePayment'

const makeGuestMagazineOrder = async (id = 'PB-261210-G01', total = 1000) => {
  const order = {
    id,
    createdAt: '2026-12-10T04:00:00.000Z',
    status: 'New',
    source: 'Manual guest order',
    orderType: 'manual-multi-product',
    customer: { name: 'Asha', phone: '01712345678', whatsapp: '01712345678', instagram: '@asha', address: 'Dhaka' },
    items: [{ kind: 'magazine', id: 'custom-magazine', name: 'Magazine', optionLabel: 'A4 · 12 Pages', qty: 1, price: total - 60 }],
    magazineTotal: total - 60,
    addonTotal: 0,
    otherTotal: 0,
    deliveryCharge: 60,
    rushCharge: 0,
    total,
    advanceRequired: calculateAdvanceAmount(total),
    advancePaid: 0,
    remainingDue: total,
    paymentStatus: PAYMENT_STATUS.NOT_SUBMITTED,
  }
  await ordersApi.save(order)
  return order
}

const mockScreenshot = { id: 'shot-1', name: 'bkash.png', size: 1234, type: 'image/png', storageKey: '', dataUrl: 'data:image/png;base64,iVBORw0KGgo=' }

describe('Advance Payment Submission & Admin Verification lifecycle', () => {
  beforeEach(() => { localStorage.clear() })

  it('supports Pay Later without creating a payment submission and keeps advance at zero', async () => {
    await makeGuestMagazineOrder('PB-261210-G01', 1000)
    const updated = await advancePaymentsApi.markPayLater('PB-261210-G01')

    expect(updated.advancePaid).toBe(0)
    expect(updated.paymentStatus).toBe(PAYMENT_STATUS.PAY_LATER)
    expect(await advancePaymentsApi.listAll()).toHaveLength(0)
    expect(paymentSummaryFor(updated)).toMatchObject({ total: 1000, requiredAdvance: 300, verifiedAdvance: 0, remainingDue: 1000, status: PAYMENT_STATUS.PAY_LATER })
  })

  it('submits payment as Pending Verification without mutating verified advancePaid, then verifies atomically and prevents duplicate verification', async () => {
    await makeGuestMagazineOrder('PB-261210-G02', 1000)

    const submission = await advancePaymentsApi.submit({
      orderId: 'PB-261210-G02',
      method: 'bKash',
      trxId: 'BHG7K92LMN',
      amount: 300,
      screenshot: mockScreenshot,
    })

    expect(submission.status).toBe(PAYMENT_STATUS.PENDING)
    expect(submission.appliedAmount).toBe(0)

    const orderBeforeVerify = (await ordersApi.list()).find((o) => o.id === 'PB-261210-G02')
    expect(orderBeforeVerify.advancePaid).toBe(0)
    expect(orderBeforeVerify.paymentStatus).toBe(PAYMENT_STATUS.PENDING)

    const verified = await advancePaymentsApi.verify({ paymentId: submission.id, adminEmail: 'pittybloom@gmail.com' })
    expect(verified.payment.status).toBe(PAYMENT_STATUS.VERIFIED)
    expect(verified.payment.reviewedBy).toBe('pittybloom@gmail.com')
    expect(verified.payment.history).toHaveLength(2)
    expect(verified.order.advancePaid).toBe(300)
    expect(verified.order.remainingDue).toBe(700)
    expect(verified.order.paymentStatus).toBe(PAYMENT_STATUS.VERIFIED)
    expect(verified.order.verifiedPaymentIds).toContain(submission.id)
    expect(verified.order.paymentNotification.type).toBe('verified')

    // Duplicate verification must be blocked and must never double-add advancePaid
    await expect(advancePaymentsApi.verify({ paymentId: submission.id, adminEmail: 'pittybloom@gmail.com' })).rejects.toThrow(/already been verified/i)
    const orderAfterDuplicate = (await ordersApi.list()).find((o) => o.id === 'PB-261210-G02')
    expect(orderAfterDuplicate.advancePaid).toBe(300)
  })

  it('rejects a payment without changing order advancePaid, shows rejection reason, and allows customer resubmission', async () => {
    await makeGuestMagazineOrder('PB-261210-G03', 1000)

    const first = await advancePaymentsApi.submit({
      orderId: 'PB-261210-G03',
      method: 'Nagad',
      trxId: 'WRONG1234',
      amount: 300,
      screenshot: mockScreenshot,
    })

    const rejected = await advancePaymentsApi.reject({
      paymentId: first.id,
      reason: 'Transaction ID not found in Nagad statement.',
      adminEmail: 'pittybloom@gmail.com',
    })

    expect(rejected.payment.status).toBe(PAYMENT_STATUS.REJECTED)
    expect(rejected.payment.rejectionReason).toBe('Transaction ID not found in Nagad statement.')
    expect(rejected.order.advancePaid).toBe(0)
    expect(rejected.order.remainingDue).toBe(1000)
    expect(rejected.order.paymentStatus).toBe(PAYMENT_STATUS.REJECTED)
    expect(rejected.order.latestPayment.rejectionReason).toBe('Transaction ID not found in Nagad statement.')

    // Customer submits corrected payment details
    const corrected = await advancePaymentsApi.submit({
      orderId: 'PB-261210-G03',
      method: 'Nagad',
      trxId: 'VALID9876',
      amount: 300,
      screenshot: mockScreenshot,
    })
    expect(corrected.status).toBe(PAYMENT_STATUS.PENDING)

    const verified = await advancePaymentsApi.verify({ paymentId: corrected.id, adminEmail: 'pittybloom@gmail.com' })
    expect(verified.order.advancePaid).toBe(300)
    expect(verified.order.remainingDue).toBe(700)
    expect(verified.order.paymentStatus).toBe(PAYMENT_STATUS.VERIFIED)
  })

  it('tracks partial advance payments and blocks amounts exceeding the outstanding advance requirement', async () => {
    await makeGuestMagazineOrder('PB-261210-G04', 1000) // required 30% = 300

    await expect(advancePaymentsApi.submit({
      orderId: 'PB-261210-G04',
      method: 'bKash',
      trxId: 'OVERPAY1',
      amount: 350,
      screenshot: mockScreenshot,
    })).rejects.toThrow(/cannot exceed/i)

    const part1 = await advancePaymentsApi.submit({
      orderId: 'PB-261210-G04',
      method: 'bKash',
      trxId: 'PARTIAL01',
      amount: 100,
      screenshot: mockScreenshot,
    })
    const res1 = await advancePaymentsApi.verify({ paymentId: part1.id, adminEmail: 'pittybloom@gmail.com' })
    expect(res1.order.advancePaid).toBe(100)
    expect(res1.order.remainingDue).toBe(900)
    expect(res1.order.paymentStatus).toBe(PAYMENT_STATUS.PARTIALLY_PAID)

    const part2 = await advancePaymentsApi.submit({
      orderId: 'PB-261210-G04',
      method: 'bKash',
      trxId: 'PARTIAL02',
      amount: 200,
      screenshot: mockScreenshot,
    })
    const res2 = await advancePaymentsApi.verify({ paymentId: part2.id, adminEmail: 'pittybloom@gmail.com' })
    expect(res2.order.advancePaid).toBe(300)
    expect(res2.order.remainingDue).toBe(700)
    expect(res2.order.paymentStatus).toBe(PAYMENT_STATUS.VERIFIED)
  })

  it('links Google Login orders with account UID/email in the same unified payment system as guest orders', async () => {
    const googleOrder = await ordersApi.place({
      createdAt: '2026-12-10T04:15:00.000Z',
      status: 'New',
      ownerUid: 'google-uid-42',
      customer: { uid: 'google-uid-42', name: 'Nadia', email: 'nadia@gmail.com', phone: '01812345678', address: 'Dhaka' },
      items: [{ kind: 'magazine', id: 'm1', name: 'Couple Magazine', optionLabel: 'A4 · 8 Pages', qty: 1, price: 940 }],
      magazineTotal: 940,
      addonTotal: 0,
      otherTotal: 0,
      deliveryCharge: 60,
      rushCharge: 0,
      total: 1000,
    })

    expect(googleOrder.advanceRequired).toBe(300)
    expect(googleOrder.advancePaid).toBe(0)
    expect(googleOrder.paymentStatus).toBe(PAYMENT_STATUS.NOT_SUBMITTED)

    const submission = await advancePaymentsApi.submit({
      orderId: googleOrder.id,
      method: 'bKash',
      trxId: 'GGL889900',
      amount: 300,
      screenshot: mockScreenshot,
    })
    expect(submission.customerType).toBe('google')
    expect(submission.customerUid).toBe('google-uid-42')
    expect(submission.customerEmail).toBe('nadia@gmail.com')

    const verified = await advancePaymentsApi.verify({ paymentId: submission.id, adminEmail: 'pittybloom@gmail.com' })
    expect(verified.order.advancePaid).toBe(300)
    expect(verified.order.remainingDue).toBe(700)
    expect(verified.order.paymentStatus).toBe(PAYMENT_STATUS.VERIFIED)
  })

  it('rounds 30% advance to nearest 10 while keeping Full Payment exact, and supports Bank Payment details', async () => {
    expect(roundToNearestTen(127)).toBe(130)
    expect(roundToNearestTen(123)).toBe(120)
    expect(roundToNearestTen(124)).toBe(120)
    expect(roundToNearestTen(126)).toBe(130)
    expect(roundToNearestTen(167)).toBe(170)
    expect(roundToNearestTen(654)).toBe(650)
    expect(roundToNearestTen(655)).toBe(660)
    expect(calculateAdvanceAmount(419)).toBe(130)

    // Full Payment of 419 via Bank Payment must NOT be rounded (stays exact 419)
    await makeGuestMagazineOrder('PB-261211-G05', 419)
    const bankDetails = {
      id: 'bank-1',
      bankName: 'Dutch-Bangla Bank PLC',
      accountName: 'PittyBloom Studio',
      accountNumber: '1234567890123',
      branchName: 'Dhanmondi Branch',
    }
    const fullSubmission = await advancePaymentsApi.submit({
      orderId: 'PB-261211-G05',
      method: BANK_METHOD_NAME,
      paymentType: 'full',
      trxId: 'BANK20261211',
      amount: 419,
      bankDetails,
      screenshot: mockScreenshot,
    })

    expect(fullSubmission.paymentType).toBe('full')
    expect(fullSubmission.submittedAmount).toBe(419)
    expect(fullSubmission.requiredAdvance).toBe(130)
    expect(fullSubmission.bankDetails).toEqual(bankDetails)

    const verified = await advancePaymentsApi.verify({ paymentId: fullSubmission.id, adminEmail: 'pittybloom@gmail.com' })
    expect(verified.order.advancePaid).toBe(419)
    expect(verified.order.remainingDue).toBe(0)
    expect(verified.order.paymentStatus).toBe(PAYMENT_STATUS.VERIFIED)
  })
})
