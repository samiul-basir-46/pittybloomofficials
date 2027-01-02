import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { SettingsProvider } from '../../shared/context/SettingsContext'
import { ordersApi } from '../../shared/services/contentService'

const mockCreateSteadfastConsignment = vi.fn()

vi.mock('../AdminAuthContext', () => ({
  AdminAuthProvider: ({ children }) => children,
  useAdminAuth: () => ({
    user: { email: 'admin@example.com' },
    loading: false,
    configured: true,
    isAdmin: true,
    signOut: async () => {},
    signInWithPassword: async () => {},
  }),
}))

vi.mock('../steadfastApi', async () => {
  const actual = await vi.importActual('../steadfastApi')
  return {
    ...actual,
    createSteadfastConsignment: (...args) => mockCreateSteadfastConsignment(...args),
    checkSteadfastFraud: vi.fn().mockResolvedValue({ delivered_count: 5, cancelled_count: 0, total_reports: 0 }),
  }
})

import OrderDetailPage from '../OrderDetailPage'

const openOrder = (id) =>
  render(
    <MemoryRouter initialEntries={[`/admin/orders/${id}`]}>
      <SettingsProvider>
        <Routes>
          <Route path="/admin/orders/:id" element={<OrderDetailPage />} />
        </Routes>
      </SettingsProvider>
    </MemoryRouter>,
  )

beforeEach(() => {
  vi.clearAllMocks()
})

describe('Manual order dispatch address validation popup', () => {
  it('blocks dispatch with a popup when a manual order has no address, clears validation error on input, saves address, and allows dispatch', async () => {
    const manualOrder = {
      id: 'PB-270101-M01',
      createdAt: '2027-01-01T08:00:00.000Z',
      status: 'New',
      source: 'Admin entry · WhatsApp',
      orderType: 'admin-entry',
      customer: {
        name: 'Mushfiq',
        recipient: 'Mushfiq',
        phone: '01409389402',
        whatsapp: '01409389402',
        deliveryPhone: '01409389402',
        address: '',
        deliveryAddress: '',
      },
      items: [{ kind: 'magazine', id: 'custom-magazine', name: 'Magazine', optionLabel: 'A4 · 8 Pages', qty: 1, price: 550 }],
      magazineTotal: 550,
      addonTotal: 0,
      otherTotal: 0,
      deliveryCharge: 120,
      rushCharge: 0,
      total: 670,
      delivery: 'Outside Dhaka',
      deliveryInfo: { location: 'outside', locationLabel: 'Outside Dhaka', city: 'Cumilla', address: '', phone: '01409389402' },
    }
    await ordersApi.save(manualOrder)
    mockCreateSteadfastConsignment.mockResolvedValue({
      tracking_code: 'SF-M01-TRACK',
      consignment_id: '998877',
      consignment: { tracking_code: 'SF-M01-TRACK', status: 'in_review' },
    })

    const user = userEvent.setup()
    openOrder('PB-270101-M01')

    expect(await screen.findByText(/Delivery address not added yet/i)).toBeInTheDocument()

    // Clicking Dispatch order shows the Missing Address popup (NOT Steadfast dispatch)
    await user.click(screen.getByRole('button', { name: /^Dispatch order$/i }))
    const popup = await screen.findByRole('dialog', { name: /Delivery address required/i })
    expect(screen.queryByRole('dialog', { name: /Steadfast dispatch/i })).not.toBeInTheDocument()
    expect(mockCreateSteadfastConsignment).not.toHaveBeenCalled()

    // First attempt with empty address shows validation error
    await user.click(within(popup).getByRole('button', { name: /Save & continue to dispatch/i }))
    expect(within(popup).getByRole('alert')).toHaveTextContent(/enter the customer's delivery address/i)
    expect(mockCreateSteadfastConsignment).not.toHaveBeenCalled()

    // Typing a valid address automatically clears the validation error
    const addressTextarea = within(popup).getByLabelText(/Delivery address/i)
    await user.type(addressTextarea, 'House 14, Kandirpar')
    expect(within(popup).queryByRole('alert')).not.toBeInTheDocument()

    // Save & continue saves the address to the order and opens Steadfast dispatch pre-filled
    await user.click(within(popup).getByRole('button', { name: /Save & continue to dispatch/i }))
    const dispatchModal = await screen.findByRole('dialog', { name: /Steadfast dispatch/i })
    expect(within(dispatchModal).getByLabelText(/Delivery address/i)).toHaveValue('House 14, Kandirpar, Cumilla')

    // Confirming dispatch sends the saved address to Steadfast
    await user.click(within(dispatchModal).getByRole('button', { name: /Confirm & dispatch/i }))
    await waitFor(() => expect(mockCreateSteadfastConsignment).toHaveBeenCalledTimes(1))
    expect(mockCreateSteadfastConsignment).toHaveBeenCalledWith(expect.objectContaining({
      invoice: 'PB-270101-M01',
      recipient_address: 'House 14, Kandirpar, Cumilla',
    }))

    const updated = (await ordersApi.list()).find((item) => item.id === 'PB-270101-M01')
    expect(updated.customer.address).toBe('House 14, Kandirpar, Cumilla')
    expect(updated.deliveryInfo.address).toBe('House 14, Kandirpar')
    expect(updated.status).toBe('Shipped')
  })

  it('does not change dispatch flow for regular customer website orders', async () => {
    const regularOrder = {
      id: 'PB-270101-01',
      ownerUid: 'cust-1',
      createdAt: '2027-01-01T08:00:00.000Z',
      status: 'New',
      customer: {
        name: 'Sarah',
        recipient: 'Sarah',
        phone: '01711112222',
        deliveryPhone: '01711112222',
        address: 'House 9, Dhanmondi, Dhaka',
      },
      items: [{ kind: 'magazine', id: 'm', name: 'Couple Magazine', optionLabel: 'A4 · 8 Pages', qty: 1, price: 550 }],
      magazineTotal: 550,
      addonTotal: 0,
      otherTotal: 0,
      deliveryCharge: 70,
      rushCharge: 0,
      total: 620,
      delivery: 'Inside Dhaka',
      deliveryInfo: { location: 'inside', locationLabel: 'Inside Dhaka', city: 'Dhaka' },
    }
    await ordersApi.save(regularOrder)

    const user = userEvent.setup()
    openOrder('PB-270101-01')

    await user.click(await screen.findByRole('button', { name: /^Dispatch order$/i }))
    expect(await screen.findByRole('dialog', { name: /Steadfast dispatch/i })).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: /Delivery address required/i })).not.toBeInTheDocument()
  })
})
