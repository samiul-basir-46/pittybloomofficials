import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../../App'
import { CartProvider } from '../../shared/context/CartContext'
import { SettingsProvider } from '../../shared/context/SettingsContext'
import { ordersApi } from '../../shared/services/contentService'

// The admin pages are behind sign-in; tests act as a signed-in admin.
vi.mock('../AdminAuthContext', () => ({
  AdminAuthProvider: ({ children }) => children,
  useAdminAuth: () => ({ user: { email: 'admin@example.com' }, loading: false, configured: true, isAdmin: true, signOut: async () => {}, signInWithPassword: async () => {} }),
}))

const order = (id, name, extra = {}) => ({
  id, createdAt: '2026-10-19T00:44:00.000Z', status: 'New',
  customer: { name, phone: '01712345678', instagram: '@sarah', email: 's@example.com', address: 'House 1, Dhaka', recipient: 'Sarah', deliveryPhone: '01800000000' },
  items: [
    { kind: 'magazine', id: 'm', name: 'Couple Magazine', optionLabel: 'A4 Magazine · 8 Pages', qty: 1, price: 549, details: [{ label: 'Occasion', value: '🎂 Birthday' }, { label: 'Name of the birthday person', value: 'Sarah Ahmed' }], photos: { count: 2, front: 'a.jpg', back: 'b.jpg' } },
    { kind: 'magazine', id: 'm', name: 'Couple Magazine', optionLabel: 'A4 Magazine · 8 Pages', qty: 1, price: 549, details: [{ label: 'Occasion', value: '💑 Couple' }] },
    { kind: 'addon', id: 'x', name: 'Gift Box', optionLabel: 'Add-on', qty: 1, price: 299 },
  ],
  magazineTotal: 1098, addonTotal: 299, otherTotal: 0, deliveryCharge: 60, rushCharge: 100, total: 1557,
  delivery: 'Inside Dhaka · Monday, 19 October 2026', deliveryInfo: { locationLabel: 'Inside Dhaka' },
  ...extra,
})

const open = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <SettingsProvider>
        <CartProvider>
          <App />
        </CartProvider>
      </SettingsProvider>
    </MemoryRouter>,
  )

describe('Admin orders: list and separate detail page', () => {
  it('the list shows one row per order, and a click opens the order on its own page', async () => {
    await ordersApi.save(order('PB-1', 'Fahim'))
    const user = userEvent.setup()
    open('/admin/orders')

    const link = await screen.findByRole('link', { name: /PB-1/ })
    expect(link).toHaveAttribute('href', '/admin/orders/PB-1')
    const row = within(link.closest('tr'))
    expect(row.getByText('Fahim')).toBeInTheDocument()
    expect(row.getByText('Pending')).toBeInTheDocument()
    expect(row.getByText(/Monday, 19 October 2026/)).toBeInTheDocument()
    expect(row.queryByText(/Adv:/)).not.toBeInTheDocument()
    // The details are NOT in the list
    expect(screen.queryByText('Sarah Ahmed')).not.toBeInTheDocument()
    expect(screen.queryByText(/Delivery charge/)).not.toBeInTheDocument()

    await user.click(link)
    expect(await screen.findByRole('heading', { name: /Order PB-1/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /all orders/i })).toHaveAttribute('href', '/admin/orders')
    expect(screen.getByText('s@example.com')).toBeInTheDocument()
    expect(screen.getAllByText('Gift Box').length).toBeGreaterThan(0)
  })

  it('search and status filter narrow the list, and dispatched orders live in their own section', async () => {
    await ordersApi.save(order('PB-1', 'Fahim'))
    await ordersApi.save(order('PB-2', 'Nusrat', {
      status: 'Shipped',
      courierStatus: 'in_review',
      trackingNumber: 'SF-778899',
      consignmentId: '445566',
      createdAt: '2026-10-18T10:00:00.000Z',
    }))
    await ordersApi.save(order('PB-3', 'Rafi', { status: 'Confirmed', createdAt: '2026-10-18T09:00:00.000Z' }))
    const user = userEvent.setup()
    open('/admin/orders')
    await screen.findByRole('link', { name: /PB-1/ })
    // Dispatched order PB-2 is NOT mixed into active Orders anymore
    expect(screen.queryByRole('link', { name: /PB-2/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /PB-3/ })).toBeInTheDocument()

    await user.type(screen.getByRole('searchbox'), 'rafi')
    expect(screen.queryByRole('link', { name: /PB-1/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /PB-3/ })).toBeInTheDocument()
    await user.clear(screen.getByRole('searchbox'))
    await user.selectOptions(screen.getByLabelText('Status'), 'Confirmed')
    expect(screen.queryByRole('link', { name: /PB-1/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /PB-3/ })).toBeInTheDocument()
    await user.type(screen.getByRole('searchbox'), 'zzz')
    expect(screen.getByText(/no orders match these filters/i)).toBeInTheDocument()

    // Navigate to Dispatched orders tab
    await user.click(screen.getByRole('link', { name: /dispatched orders/i }))
    expect(await screen.findByRole('heading', { name: /dispatched orders/i })).toBeInTheDocument()
    const pb2Link = await screen.findByRole('link', { name: /PB-2/ })
    const pb2Row = within(pb2Link.closest('tr'))
    expect(pb2Row.getByText('SF-778899')).toBeInTheDocument()
    expect(pb2Row.getByText('CID: 445566')).toBeInTheDocument()
    expect(pb2Row.getByText('In Review')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /PB-1/ })).not.toBeInTheDocument()
  })

  it('redirects legacy /admin/orders?status=dispatched to /admin/dispatched-orders and shows delivered orders only in Completed', async () => {
    await ordersApi.save(order('PB-SHIP', 'Nusrat', { status: 'Shipped', trackingNumber: 'SF-111' }))
    await ordersApi.save(order('PB-DONE', 'Arif', { status: 'Delivered', completedAt: '2026-10-19T10:00:00.000Z' }))
    open('/admin/orders?status=dispatched')

    expect(await screen.findByRole('heading', { name: /dispatched orders/i })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: /PB-SHIP/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /PB-DONE/ })).not.toBeInTheDocument()
  })


  it('starting to prepare an order on its page is saved', async () => {
    await ordersApi.save(order('PB-1', 'Fahim'))
    const user = userEvent.setup()
    open('/admin/orders/PB-1')
    await user.click(await screen.findByRole('button', { name: /start preparing/i }))
    expect(await screen.findByText(/marked as preparing/i)).toBeInTheDocument()
    expect((await ordersApi.list())[0].status).toBe('In production')
  })

  it('deleting returns to the list', async () => {
    await ordersApi.save(order('PB-1', 'Fahim'))
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    open('/admin/orders/PB-1')
    await user.click(await screen.findByRole('button', { name: /delete order/i }))
    expect(await screen.findByText(/no orders yet/i)).toBeInTheDocument()
    expect(await ordersApi.list()).toHaveLength(0)
  })

  it('an unknown order shows a clear message with a way back', async () => {
    open('/admin/orders/NOPE')
    expect(await screen.findByText(/order not found/i)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /all orders/i })).toBeInTheDocument()
  })
})
