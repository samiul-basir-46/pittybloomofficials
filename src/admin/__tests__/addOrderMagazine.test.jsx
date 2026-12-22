import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SIZES } from '../../pages/magazine-detail/data'
import { OCCASIONS } from '../../pages/order/data'
import { formatOrderSummary, groupedOrderSummaries } from '../orderSummary'

const mockCreateManual = vi.fn()
const mockNavigate = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

vi.mock('../../shared/services/contentService', () => ({
  getOrderSettings: async () => ({ insideDhakaCharge: 70, outsideDhakaCharge: 120 }),
  getPolaroidProducts: async () => [],
  getProducts: async () => [],
  sizesApi: { list: async () => SIZES },
  getOccasions: async () => OCCASIONS,
  ordersApi: { createManual: (order) => mockCreateManual(order) },
}))

import AddOrderPage from '../AddOrderPage'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('Admin AddOrderPage Magazine size & pages + Production Summary', () => {
  it('saves structured A4/A5 format, page count, occasion, and wrapping and formats Production Summary accurately', async () => {
    mockCreateManual.mockImplementation(async (order) => ({ ...order, id: 'PB-261215-M01' }))

    render(
      <MemoryRouter>
        <AddOrderPage />
      </MemoryRouter>,
    )

    // Wait for async sizes & occasions to load
    await waitFor(() => expect(screen.getByLabelText('Occasion for product 1').querySelectorAll('option').length).toBeGreaterThan(1))

    // Fill customer details
    fireEvent.change(screen.getByLabelText(/Customer name/i), { target: { value: 'Nadia Islam' } })
    fireEvent.change(screen.getByLabelText(/Phone \/ WhatsApp/i), { target: { value: '01712345678' } })
    fireEvent.change(screen.getByLabelText(/Instagram/i), { target: { value: 'nadia_i' } })
    fireEvent.change(screen.getByLabelText(/Delivery address/i), { target: { value: 'House 12, Dhanmondi' } })
    fireEvent.change(screen.getByLabelText(/City \/ district/i), { target: { value: 'Dhaka' } })

    // Switch to A5 first and verify default pages switches to 4 Pages (A5 4p = 200tk)
    fireEvent.click(screen.getByRole('button', { name: /A5/i }))
    expect(screen.getByLabelText('Pages for product 1').value).toBe('4')
    expect(screen.getByText(/A5\(1pcs, 4p\)/)).toBeTruthy()

    // Switch back to A4, pick 12 Pages (749tk), Birthday occasion, Gift wrapping (+30tk), qty 2
    fireEvent.click(screen.getByRole('button', { name: /A4/i }))
    fireEvent.change(screen.getByLabelText('Pages for product 1'), { target: { value: '12' } })
    fireEvent.change(screen.getByLabelText('Occasion for product 1'), { target: { value: 'birthday' } })
    fireEvent.click(screen.getByLabelText(/Gift wrapping/i))
    fireEvent.change(screen.getByLabelText(/^Quantity$/i), { target: { value: '2' } })

    // Live summary preview reflects A4(2pcs, 12p) [WRAPPING]
    expect(screen.getByText(/A4\(2pcs, 12p\) \[WRAPPING\]/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Save order/i }))

    await waitFor(() => expect(mockCreateManual).toHaveBeenCalledTimes(1))
    const savedOrder = mockCreateManual.mock.calls[0][0]
    expect(savedOrder.items).toHaveLength(1)
    expect(savedOrder.items[0]).toMatchObject({
      kind: 'magazine',
      optionId: 'a4-12',
      optionLabel: 'A4 · 12 Pages',
      meta: { format: 'A4', pages: 12, wrapping: true },
      qty: 2,
      price: 779,
    })
    expect(savedOrder.total).toBe(779 * 2 + 70)

    const oneLine = formatOrderSummary(savedOrder, {}, new Date('2026-12-15T10:00:00Z'))
    expect(oneLine).toContain('A4(2pcs, 12p)')
    expect(oneLine).toContain('birthday')

    const grouped = groupedOrderSummaries([savedOrder], {}, new Date('2026-12-15T10:00:00Z'))
    expect(grouped).toContain('Birthday - A4(2pcs, 12p) [WRAPPING]')
  })

  it('supports custom Magazine page counts with custom price for A5', async () => {
    mockCreateManual.mockImplementation(async (order) => ({ ...order, id: 'PB-261215-M02' }))

    render(
      <MemoryRouter>
        <AddOrderPage />
      </MemoryRouter>,
    )

    await waitFor(() => expect(screen.getByLabelText('Pages for product 1')).toBeTruthy())

    fireEvent.change(screen.getByLabelText(/Customer name/i), { target: { value: 'Rafi' } })
    fireEvent.change(screen.getByLabelText(/Phone \/ WhatsApp/i), { target: { value: '01812345678' } })
    fireEvent.change(screen.getByLabelText(/Delivery address/i), { target: { value: 'Uttara Sector 7' } })

    fireEvent.click(screen.getByRole('button', { name: /A5/i }))
    fireEvent.change(screen.getByLabelText('Pages for product 1'), { target: { value: 'custom' } })
    fireEvent.change(screen.getByLabelText(/Custom page count/i), { target: { value: '10' } })
    fireEvent.change(screen.getByLabelText(/Price each/i), { target: { value: '380' } })

    fireEvent.click(screen.getByRole('button', { name: /Save order/i }))

    await waitFor(() => expect(mockCreateManual).toHaveBeenCalledTimes(1))
    const savedOrder = mockCreateManual.mock.calls[0][0]
    expect(savedOrder.items[0]).toMatchObject({
      optionLabel: 'A5 · 10 Pages',
      meta: { format: 'A5', pages: 10 },
      price: 380,
      qty: 1,
    })
    expect(formatOrderSummary(savedOrder, {}, new Date('2026-12-15T10:00:00Z'))).toContain('A5(1pcs, 10p)')
  })

  it('still parses legacy manual magazine text like "a5 8p" cleanly in order summaries', () => {
    const legacyOrder = {
      id: 'PB-261210-M01',
      status: 'New',
      total: 420,
      customer: { phone: '01700000000', instagram: '@test', address: 'Dhaka' },
      deliveryInfo: { city: 'Dhaka', location: 'inside' },
      items: [{ kind: 'magazine', name: 'A5 Magazine', optionLabel: 'a5 8p couple', qty: 1, price: 350 }],
    }
    expect(formatOrderSummary(legacyOrder, {}, new Date('2026-12-15T10:00:00Z'))).toContain('A5(1pcs, 8p)')
    expect(groupedOrderSummaries([legacyOrder], {}, new Date('2026-12-15T10:00:00Z'))).toContain('A5(1pcs, 8p)')
  })
})
