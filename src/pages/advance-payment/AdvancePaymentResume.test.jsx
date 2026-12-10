import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import AdvancePaymentPage from './AdvancePaymentPage'
import PendingPaymentBanner from '../../shared/ui/PendingPaymentBanner'
import { SettingsProvider } from '../../shared/context/SettingsContext'
import { clearPendingPayment, readPendingPayment, savePendingPayment } from '../../shared/utils/advancePayment'
import { ordersApi } from '../../shared/services/contentService'

vi.mock('../../shared/services/contentService', () => ({
  settingsApi: { get: vi.fn(async () => ({})), save: vi.fn(async (s) => s) },
  ordersApi: {
    watchPublicById: vi.fn(),
  },
}))

const sampleOrder = {
  id: 'PB-261211-G01',
  status: 'New',
  total: 619,
  advanceRequired: 190,
  advancePaid: 0,
  remainingDue: 619,
  paymentStatus: 'not_submitted',
  items: [{ kind: 'magazine', name: 'Couple Magazine', qty: 1, price: 549 }],
  customer: { name: 'Rina', phone: '01712345678' },
}

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
  vi.mocked(ordersApi.watchPublicById).mockImplementation((id, onChange) => {
    onChange(id === sampleOrder.id ? sampleOrder : null)
    return () => {}
  })
})

afterEach(() => {
  clearPendingPayment()
  localStorage.clear()
})

describe('Payment proof resume banner & Order ID lookup', () => {
  it('shows the auto-resume banner on the homepage after Pay Now and navigates straight back to proof upload', async () => {
    const user = userEvent.setup()
    savePendingPayment({ orderId: sampleOrder.id, requiredAdvance: 190, total: 619, paymentType: 'full', method: 'Nagad' })

    render(
      <MemoryRouter initialEntries={['/']}>
        <SettingsProvider>
          <PendingPaymentBanner />
          <Routes>
            <Route path="/" element={<div>Homepage</div>} />
            <Route path="/advance-payment" element={<AdvancePaymentPage />} />
            <Route path="/advance-payment/:orderId" element={<AdvancePaymentPage />} />
          </Routes>
        </SettingsProvider>
      </MemoryRouter>,
    )

    expect(await screen.findByText(/Paid for Order #PB-261211-G01\?/i)).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: /submit payment proof/i }))

    expect(await screen.findByRole('heading', { name: /complete your payment/i })).toBeInTheDocument()
    // Saved selection (Full Payment + Nagad) is restored after returning from payment app
    expect(screen.getByRole('button', { name: /Submit ৳619/i })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: /pending payment proof/i })).not.toBeInTheDocument()
  })

  it('auto-clears the banner if the order already has a pending or verified payment', async () => {
    savePendingPayment({ orderId: sampleOrder.id, requiredAdvance: 190, total: 619 })
    vi.mocked(ordersApi.watchPublicById).mockImplementation((id, onChange) => {
      onChange({ ...sampleOrder, latestPayment: { id: 'PAY-1', status: 'pending_verification', trxId: 'TRX1234', method: 'bKash', submittedAmount: 190 } })
      return () => {}
    })

    render(
      <MemoryRouter initialEntries={['/']}>
        <SettingsProvider>
          <PendingPaymentBanner />
        </SettingsProvider>
      </MemoryRouter>,
    )

    await waitFor(() => expect(readPendingPayment()).toBeNull())
    expect(screen.queryByRole('region', { name: /pending payment proof/i })).not.toBeInTheDocument()
  })

  it('lets customers look up their Order ID directly on /advance-payment', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/advance-payment']}>
        <SettingsProvider>
          <Routes>
            <Route path="/advance-payment" element={<AdvancePaymentPage />} />
            <Route path="/advance-payment/:orderId" element={<AdvancePaymentPage />} />
          </Routes>
        </SettingsProvider>
      </MemoryRouter>,
    )

    expect(await screen.findByRole('heading', { name: /submit payment proof/i })).toBeInTheDocument()
    await user.type(screen.getByLabelText(/order id/i), 'pb-261211-g01')
    await user.click(screen.getByRole('button', { name: /continue to submit proof/i }))

    expect(await screen.findByRole('heading', { name: /complete your payment/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Submit ৳190/i })).toBeInTheDocument()
  })
})
