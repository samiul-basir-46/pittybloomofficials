import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SIZES } from '../../pages/magazine-detail/data'
import { OCCASIONS } from '../../pages/order/data'
import { formatOrderSummary, groupedOrderSummaries } from '../orderSummary'

const mockCreateManual = vi.fn()
const mockListOrders = vi.fn(async () => [])
const mockNavigate = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

vi.mock('../../shared/services/contentService', () => ({
  getOrderSettings: async () => ({ insideDhakaCharge: 70, outsideDhakaCharge: 120 }),
  getPolaroidProducts: async () => [],
  getFrameProducts: async () => [],
  getProducts: async () => [
    {
      id: 'frame',
      name: 'Frame',
      options: 'Small (6×8 in) | 699\nMedium (8×10 in) | 999 | 1200 | Popular\nLarge (12×16 in) | 1499',
    },
  ],
  sizesApi: { list: async () => SIZES },
  getOccasions: async () => OCCASIONS,
  ordersApi: { createManual: (order) => mockCreateManual(order), list: () => mockListOrders() },
}))

import AddOrderPage from '../AddOrderPage'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  mockListOrders.mockResolvedValue([])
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
    fireEvent.change(screen.getByLabelText(/Order \/ Delivery phone/i), { target: { value: '01712345678' } })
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
    fireEvent.change(screen.getByLabelText(/Order \/ Delivery phone/i), { target: { value: '01812345678' } })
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

  it('saves website Frame sizing with automatic price and formats Frame Copy Summary cleanly', async () => {
    mockCreateManual.mockImplementation(async (order) => ({ ...order, id: 'PB-261224-M01' }))

    render(
      <MemoryRouter>
        <AddOrderPage />
      </MemoryRouter>,
    )

    fireEvent.change(screen.getByLabelText(/Customer name/i), { target: { value: 'Tanvir Ahmed' } })
    fireEvent.change(screen.getByLabelText(/Order \/ Delivery phone/i), { target: { value: '01798765432' } })
    fireEvent.change(screen.getByLabelText(/Instagram/i), { target: { value: 'tanvir_a' } })
    fireEvent.change(screen.getByLabelText(/Delivery address/i), { target: { value: 'Road 7, Banani' } })
    fireEvent.change(screen.getByLabelText(/City \/ district/i), { target: { value: 'Dhaka' } })

    fireEvent.change(screen.getByLabelText(/Product type/i), { target: { value: 'frame' } })
    const frameSelect = await screen.findByLabelText('Frame size for product 1')
    await waitFor(() => expect(frameSelect.querySelectorAll('option').length).toBeGreaterThan(2))

    fireEvent.change(frameSelect, { target: { value: 'Medium (8×10 in)' } })
    fireEvent.change(screen.getByLabelText(/^Quantity$/i), { target: { value: '2' } })

    expect(screen.getByText(/Frame · Medium \(8×10 in\) \(2pcs\)/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Save order/i }))

    await waitFor(() => expect(mockCreateManual).toHaveBeenCalledTimes(1))
    const savedOrder = mockCreateManual.mock.calls[0][0]
    expect(savedOrder.items[0]).toMatchObject({
      kind: 'frame',
      optionId: 'Medium (8×10 in)',
      optionLabel: 'Medium (8×10 in)',
      meta: { frameSizeId: 'Medium (8×10 in)', frameSize: 'Medium (8×10 in)' },
      details: [{ label: 'Frame size', value: 'Medium (8×10 in)' }],
      qty: 2,
      price: 999,
    })
    expect(savedOrder.total).toBe(999 * 2 + 70)

    const oneLine = formatOrderSummary(savedOrder, {}, new Date('2026-12-24T10:00:00Z'))
    expect(oneLine).toContain('Frame · Medium (8×10 in) (2pcs)')

    const grouped = groupedOrderSummaries([savedOrder], {}, new Date('2026-12-24T10:00:00Z'))
    expect(grouped).toContain('-------------Frame----------------')
    expect(grouped).toContain('01798765432 (tanvir_a) - Frame · Medium (8×10 in) (2pcs) - 2068tk - Dhaka')
  })

  it('supports custom Frame size and groups mixed website/guest Frame sizes in Copy Summary', async () => {
    mockCreateManual.mockImplementation(async (order) => ({ ...order, id: 'PB-261224-M02' }))

    render(
      <MemoryRouter>
        <AddOrderPage />
      </MemoryRouter>,
    )

    fireEvent.change(screen.getByLabelText(/Customer name/i), { target: { value: 'Mitu' } })
    fireEvent.change(screen.getByLabelText(/Order \/ Delivery phone/i), { target: { value: '01811223344' } })
    fireEvent.change(screen.getByLabelText(/Delivery address/i), { target: { value: 'Mirpur 10' } })

    fireEvent.change(screen.getByLabelText(/Product type/i), { target: { value: 'frame' } })
    const frameSelect = await screen.findByLabelText('Frame size for product 1')
    await waitFor(() => expect(frameSelect.querySelectorAll('option').length).toBeGreaterThan(2))

    fireEvent.change(frameSelect, { target: { value: 'custom' } })
    fireEvent.change(screen.getByLabelText(/Custom frame size/i), { target: { value: '10×14 inch' } })
    fireEvent.change(screen.getByLabelText(/Price each/i), { target: { value: '1250' } })
    fireEvent.click(screen.getByRole('button', { name: /Save order/i }))

    await waitFor(() => expect(mockCreateManual).toHaveBeenCalledTimes(1))
    const savedOrder = mockCreateManual.mock.calls[0][0]
    expect(savedOrder.items[0]).toMatchObject({
      optionLabel: '10×14 inch',
      meta: { frameSize: '10×14 inch' },
      price: 1250,
    })

    const mixedGuestOrder = {
      id: 'PB-261224-G01',
      status: 'New',
      total: 2517,
      customer: { phone: '01755556666', instagram: '@guest_f', address: 'Chattogram' },
      deliveryInfo: { city: 'Chattogram', location: 'outside' },
      items: [
        { kind: 'frame', name: 'Frames', optionLabel: 'Small (6×8 in) - Floral × 2', details: [{ label: 'Frame size', value: 'Small (6×8 in)' }], qty: 2, price: 699 },
        { kind: 'frame', name: 'Frames', optionLabel: 'Medium (8×10 in) - Minimal', details: [{ label: 'Frame size', value: 'Medium (8×10 in)' }], qty: 1, price: 999 },
      ],
    }
    const grouped = groupedOrderSummaries([mixedGuestOrder], {}, new Date('2026-12-24T10:00:00Z'))
    expect(grouped).toContain('Frame · Small (6×8 in) (2pcs) + Frame · Medium (8×10 in) (1pc)')
  })

  it('saves distinct Order/Delivery phone and WhatsApp number when both are provided', async () => {
    mockCreateManual.mockImplementation(async (order) => ({ ...order, id: 'PB-261225-M01' }))

    render(
      <MemoryRouter>
        <AddOrderPage />
      </MemoryRouter>,
    )

    fireEvent.change(screen.getByLabelText(/Customer name/i), { target: { value: 'Sadia Afrin' } })
    fireEvent.change(screen.getByLabelText(/Order \/ Delivery phone/i), { target: { value: '01711112222' } })
    fireEvent.change(screen.getByLabelText(/WhatsApp number/i), { target: { value: '01833334444' } })
    fireEvent.change(screen.getByLabelText(/Instagram/i), { target: { value: 'sadia_a' } })
    fireEvent.change(screen.getByLabelText(/Delivery address/i), { target: { value: 'House 5, Gulshan' } })
    fireEvent.change(screen.getByLabelText(/City \/ district/i), { target: { value: 'Dhaka' } })

    fireEvent.click(screen.getByRole('button', { name: /Save order/i }))

    await waitFor(() => expect(mockCreateManual).toHaveBeenCalledTimes(1))
    const savedOrder = mockCreateManual.mock.calls[0][0]
    expect(savedOrder.customer).toMatchObject({
      phone: '01833334444',
      whatsapp: '01833334444',
      deliveryPhone: '01711112222',
    })
    expect(savedOrder.deliveryInfo.phone).toBe('01711112222')
    expect(groupedOrderSummaries([savedOrder], {}, new Date('2026-12-25T10:00:00Z'))).toContain('01833334444 (sadia_a)')
  })

  it('accepts international WhatsApp numbers (with or without +) alongside a Bangladesh delivery phone', async () => {
    mockCreateManual.mockImplementation(async (order) => ({ ...order, id: 'PB-261225-M02' }))

    render(
      <MemoryRouter>
        <AddOrderPage />
      </MemoryRouter>,
    )

    fireEvent.change(screen.getByLabelText(/Customer name/i), { target: { value: 'Rimon' } })
    fireEvent.change(screen.getByLabelText(/Order \/ Delivery phone/i), { target: { value: '01322965366' } })
    fireEvent.change(screen.getByLabelText(/WhatsApp number/i), { target: { value: '33 7 59 41 95 15' } })
    fireEvent.change(screen.getByLabelText(/Delivery address/i), { target: { value: 'Dc bangla road, Brahmanbaria sadar' } })

    fireEvent.click(screen.getByRole('button', { name: /Save order/i }))

    await waitFor(() => expect(mockCreateManual).toHaveBeenCalledTimes(1))
    const savedOrder = mockCreateManual.mock.calls[0][0]
    expect(savedOrder.customer).toMatchObject({
      phone: '33 7 59 41 95 15',
      whatsapp: '33 7 59 41 95 15',
      deliveryPhone: '01322965366',
    })
    expect(savedOrder.deliveryInfo.phone).toBe('01322965366')
  })

  it('auto-fills returning customer delivery details when their phone number is typed (including spaced format)', async () => {
    mockListOrders.mockResolvedValue([
      {
        id: 'PB-261201-G01',
        createdAt: '2026-12-01T09:00:00Z',
        customer: {
          name: 'Rimon',
          phone: '33 7 59 41 95 15',
          whatsapp: '33 7 59 41 95 15',
          deliveryPhone: '01623638699',
          instagram: '@rimon_fr',
          address: 'DC Bangla Road, Brahmanbaria',
        },
        deliveryInfo: { city: 'Brahmanbaria', location: 'outside', phone: '01623638699' },
      },
      {
        id: 'PB-261110-M01',
        createdAt: '2026-11-10T09:00:00Z',
        customer: { name: 'Rimon', deliveryPhone: '01623638699', address: 'Old Address' },
        deliveryInfo: { city: 'Dhaka', location: 'inside' },
      },
    ])

    render(
      <MemoryRouter>
        <AddOrderPage />
      </MemoryRouter>,
    )

    await waitFor(() => expect(mockListOrders).toHaveBeenCalled())
    fireEvent.change(screen.getByLabelText(/Order \/ Delivery phone/i), { target: { value: '0 1623-638699' } })

    expect(await screen.findByText(/Returning customer/i)).toBeTruthy()
    expect(screen.getByText(/2 past orders/i)).toBeTruthy()
    expect(screen.getByLabelText(/Customer name/i).value).toBe('Rimon')
    expect(screen.getByLabelText(/WhatsApp number/i).value).toBe('33 7 59 41 95 15')
    expect(screen.getByLabelText(/Instagram/i).value).toBe('rimon_fr')
    expect(screen.getByLabelText(/Delivery address/i).value).toBe('DC Bangla Road')
    expect(screen.getByLabelText(/City \/ district/i).value).toBe('Brahmanbaria')
    expect(screen.getByLabelText(/Delivery area/i).value).toBe('outside')

    fireEvent.click(screen.getByRole('button', { name: /^Clear$/i }))
    expect(screen.getByLabelText(/Delivery address/i).value).toBe('')
  })

  it('keeps Delivery address empty by default and allows saving a manual order without an address', async () => {
    mockCreateManual.mockImplementation(async (order) => ({ ...order, id: 'PB-270101-M01' }))

    render(
      <MemoryRouter>
        <AddOrderPage />
      </MemoryRouter>,
    )

    const addressInput = screen.getByLabelText(/Delivery address/i)
    expect(addressInput.value).toBe('')

    fireEvent.change(screen.getByLabelText(/Order \/ Delivery phone/i), { target: { value: '01712345678' } })
    fireEvent.change(screen.getByLabelText(/Customer name/i), { target: { value: 'Mushfiq' } })
    fireEvent.change(screen.getByLabelText(/City \/ district/i), { target: { value: 'Cumilla' } })

    fireEvent.click(screen.getByRole('button', { name: /Save order/i }))

    await waitFor(() => expect(mockCreateManual).toHaveBeenCalledTimes(1))
    const savedOrder = mockCreateManual.mock.calls[0][0]
    expect(savedOrder.orderType).toBe('admin-entry')
    expect(savedOrder.customer.address).toBe('')
    expect(savedOrder.customer.deliveryAddress).toBe('')
    expect(savedOrder.deliveryInfo.address).toBe('')
    expect(savedOrder.deliveryInfo.city).toBe('Cumilla')
    expect(mockNavigate).toHaveBeenCalledWith('/admin/orders/PB-270101-M01')
  })

  it('clears validation error automatically after correcting the field and saves cleanly on retry', async () => {
    mockCreateManual.mockImplementation(async (order) => ({ ...order, id: 'PB-270101-M02' }))

    render(
      <MemoryRouter>
        <AddOrderPage />
      </MemoryRouter>,
    )

    // First attempt with invalid phone number (e.g. a name typed into phone field)
    fireEvent.change(screen.getByLabelText(/Order \/ Delivery phone/i), { target: { value: 'Mushfiq' } })
    fireEvent.change(screen.getByLabelText(/Customer name/i), { target: { value: 'Mushfiq' } })
    fireEvent.click(screen.getByRole('button', { name: /Save order/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/valid order \/ delivery phone/i)
    expect(mockCreateManual).not.toHaveBeenCalled()

    // Fix the phone field — error should clear immediately without staying stuck
    fireEvent.change(screen.getByLabelText(/Order \/ Delivery phone/i), { target: { value: '01409389402' } })
    expect(screen.queryByRole('alert')).toBeNull()

    // Save again — succeeds cleanly
    fireEvent.click(screen.getByRole('button', { name: /Save order/i }))
    await waitFor(() => expect(mockCreateManual).toHaveBeenCalledTimes(1))
    expect(mockNavigate).toHaveBeenCalledWith('/admin/orders/PB-270101-M02')
  })
})
