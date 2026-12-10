import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const mockOrders = vi.fn()
const mockOrderSettings = vi.fn()
const mockWatchVisitors = vi.fn()

vi.mock('../../shared/hooks/useOrders', () => ({
  default: () => mockOrders(),
}))

vi.mock('../../shared/services/contentService', () => ({
  getOrderSettings: () => mockOrderSettings(),
}))

vi.mock('../../shared/services/visitorAnalytics', () => ({
  watchVisitorStats: (onData) => {
    mockWatchVisitors(onData)
    onData({ online: 7, total: 1420 })
    return () => {}
  },
}))

import Dashboard from '../Dashboard'
import RevenuePage from '../RevenuePage'

const makeSampleOrders = () => {
  const now = new Date()
  const iso = (daysAgo) => {
    const d = new Date(now)
    d.setDate(d.getDate() - daysAgo)
    return d.toISOString()
  }
  const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 10).toISOString()

  return [
    {
      id: 'PB-1001',
      status: 'Delivered',
      createdAt: iso(0),
      completedAt: iso(0),
      total: 1270,
      deliveryCharge: 70,
      customer: { name: 'Ayesha Rahman' },
      items: [
        { kind: 'magazine', name: 'Magazine', qty: 1, price: 900 },
        { kind: 'product', id: 'photo-strip', name: 'Photo Strip', qty: 2, price: 150 },
      ],
    },
    {
      id: 'PB-1002',
      status: 'New',
      createdAt: iso(1),
      total: 620,
      deliveryCharge: 120,
      customer: { name: 'Tanvir Hasan' },
      items: [{ kind: 'product', id: 'polaroids', name: 'Polaroids', qty: 50, price: 10 }],
    },
    {
      id: 'PB-1003',
      status: 'Shipped',
      createdAt: iso(2),
      statusUpdatedAt: iso(0),
      total: 520,
      deliveryCharge: 70,
      customer: { name: 'Nusrat Jahan' },
      items: [{ kind: 'gift-card', name: 'Gift Card', qty: 1, price: 450 }],
    },
    {
      id: 'PB-0999',
      status: 'Delivered',
      createdAt: prevMonth,
      completedAt: prevMonth,
      total: 1000,
      deliveryCharge: 100,
      customer: { name: 'Farhan Ahmed' },
      items: [{ kind: 'frame', name: 'Frame', qty: 1, price: 900 }],
    },
  ]
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('Admin Dashboard & Revenue polish', () => {
  it('renders Dashboard KPIs, toggles range/metric, and tracks canonical categories', async () => {
    mockOrders.mockReturnValue({ data: makeSampleOrders(), loading: false, error: null })
    mockOrderSettings.mockResolvedValue({})

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    )

    await waitFor(() => expect(mockOrderSettings).toHaveBeenCalled())
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeTruthy()
    expect(screen.getByText('Revenue today')).toBeTruthy()
    expect(screen.getByText('Visitors online')).toBeTruthy()
    expect(screen.getByText('Order pipeline')).toBeTruthy()
    expect(screen.getAllByText(/Photo Strip/).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText(/Gift Card/).length).toBeGreaterThanOrEqual(1)

    const salesButton = screen.getByRole('button', { name: 'Sales' })
    fireEvent.click(salesButton)
    expect(salesButton.getAttribute('aria-pressed')).toBe('true')

    const monthButton = screen.getByRole('button', { name: 'Month' })
    fireEvent.click(monthButton)
    expect(monthButton.getAttribute('aria-pressed')).toBe('true')

    const yearButton = screen.getByRole('button', { name: 'Year' })
    fireEvent.click(yearButton)
    expect(yearButton.getAttribute('aria-pressed')).toBe('true')
  })

  it('handles empty orders on Dashboard without errors', async () => {
    mockOrders.mockReturnValue({ data: [], loading: false, error: null })
    mockOrderSettings.mockResolvedValue({})

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    )

    await waitFor(() => expect(mockOrderSettings).toHaveBeenCalled())
    expect(screen.getByText('No orders yet.')).toBeTruthy()
    expect(screen.getByText(/No urgent orders/i)).toBeTruthy()
  })

  it('renders RevenuePage charts, gauge, weekday demand, breakdown, and toggles delivery mode', () => {
    mockOrders.mockReturnValue({ data: makeSampleOrders(), loading: false, error: null })

    render(
      <MemoryRouter>
        <RevenuePage />
      </MemoryRouter>,
    )

    expect(screen.getByRole('heading', { name: 'Revenue' })).toBeTruthy()
    expect(screen.getByText('Daily revenue pulse')).toBeTruthy()
    expect(screen.getByText('Weekday demand')).toBeTruthy()
    expect(screen.getByText('Income breakdown')).toBeTruthy()
    expect(screen.getByText('Daily revenue')).toBeTruthy()

    const exclButton = screen.getByRole('button', { name: 'Excl. delivery' })
    fireEvent.click(exclButton)
    expect(exclButton.getAttribute('aria-pressed')).toBe('true')

    const monthSelect = screen.getByLabelText('Choose revenue month')
    expect(monthSelect.querySelectorAll('option').length).toBeGreaterThanOrEqual(2)
  })

  it('handles empty completed orders on RevenuePage cleanly', () => {
    mockOrders.mockReturnValue({ data: [], loading: false, error: null })

    render(
      <MemoryRouter>
        <RevenuePage />
      </MemoryRouter>,
    )

    expect(screen.getByText('No completed orders for this month.')).toBeTruthy()
  })
})
