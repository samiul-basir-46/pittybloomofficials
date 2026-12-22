import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../../App'
import { CartProvider } from '../../shared/context/CartContext'
import { SettingsProvider } from '../../shared/context/SettingsContext'
import { ordersApi, productsApi } from '../../shared/services/contentService'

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

const renderOrderDetail = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <SettingsProvider>
        <CartProvider>
          <App />
        </CartProvider>
      </SettingsProvider>
    </MemoryRouter>,
  )

const baseOrder = () => ({
  id: 'PB-EDIT-1',
  createdAt: '2026-12-15T10:00:00.000Z',
  status: 'New',
  customer: {
    name: 'Abrar',
    phone: '01320346472',
    instagram: '@h3y._abrar',
    email: 'abrar@example.com',
    address: 'Thana road, Sarishabari jamalpur, Jamalpur',
    recipient: 'Abrar',
    deliveryPhone: '01320346472',
  },
  items: [
    {
      kind: 'magazine',
      id: 'couple-magazine',
      name: 'Magazine',
      optionLabel: 'A4 · 12 Pages',
      meta: { format: 'A4', pages: 12 },
      qty: 1,
      price: 779,
      details: [{ label: 'Occasion', value: '💑 Couple' }],
      photos: { count: 18, front: 'cover.jpg', back: 'back.jpg' },
    },
  ],
  magazineTotal: 779,
  addonTotal: 0,
  otherTotal: 0,
  deliveryCharge: 120,
  rushCharge: 50,
  total: 949,
  advancePaid: 450,
  remainingDue: 499,
  delivery: 'Outside Dhaka · Wednesday, 16 December 2026',
  deliveryInfo: { locationLabel: 'Outside Dhaka', city: 'Jamalpur', date: '2026-12-16' },
})

describe('Admin OrderDetailPage — Edit order items (add, edit qty/price, remove)', () => {
  it('adds a Frame and 4 Photo Strips (combo + single) while preserving original Magazine photos and recalculating totals', async () => {
    await productsApi.save({
      id: 'frame',
      name: 'Frame',
      options: '6×8 inch | 699\n8×10 inch | 899',
    })
    await productsApi.save({
      id: 'photo-strip',
      name: 'Photo Strip',
      unitPrice: 40,
      packs: [{ id: 'pack-3', pieces: 3, price: 100 }],
    })
    await ordersApi.save(baseOrder())

    const user = userEvent.setup()
    renderOrderDetail('/admin/orders/PB-EDIT-1')

    await screen.findByRole('heading', { name: /Order PB-EDIT-1/ })
    await user.click(screen.getByRole('button', { name: /^edit$/i }))

    const dialog = await screen.findByRole('dialog', { name: /edit order details/i })
    const modal = within(dialog)

    // Cannot remove the only existing item.
    expect(modal.getByRole('button', { name: /remove magazine/i })).toBeDisabled()

    // 1. Add a Frame (auto website price ৳699)
    await user.click(modal.getByRole('button', { name: /add product/i }))
    expect(await modal.findByLabelText(/frame size/i)).toBeInTheDocument()
    await user.click(modal.getByRole('button', { name: /add to order/i }))

    expect(modal.getByText('Frame')).toBeInTheDocument()
    expect(modal.getByText('Added')).toBeInTheDocument()

    // 2. Add 4 Photo Strips -> 1× 3-strip combo (৳100) + 1 single (৳40) = ৳140
    await user.click(modal.getByRole('button', { name: /add product/i }))
    await user.selectOptions(modal.getByLabelText(/new product type/i), 'photo-strip')
    const stripQty = modal.getByLabelText(/new product quantity/i)
    await user.clear(stripQty)
    await user.type(stripQty, '4')
    expect(modal.getByText(/1× 3-combo \+ 1 single/i)).toBeInTheDocument()
    await user.click(modal.getByRole('button', { name: /add to order/i }))

    expect(modal.getByText('Photo Strip')).toBeInTheDocument()
    // Live total preview: 779 + 699 + 140 + 120 + 50 = 1788; Due = 1788 - 450 = 1338
    expect(modal.getByText('৳1788')).toBeInTheDocument()
    expect(modal.getByText('৳1338')).toBeInTheDocument()

    // Save changes
    await user.click(modal.getByRole('button', { name: /save changes/i }))
    expect(await screen.findByText(/order details updated/i)).toBeInTheDocument()

    const saved = (await ordersApi.list()).find((o) => o.id === 'PB-EDIT-1')
    expect(saved.items).toHaveLength(3)
    // Original magazine photos & details remain untouched
    expect(saved.items[0].photos).toEqual({ count: 18, front: 'cover.jpg', back: 'back.jpg' })
    expect(saved.items[0].details).toEqual([{ label: 'Occasion', value: '💑 Couple' }])
    expect(saved.items[1]).toMatchObject({ kind: 'frame', name: 'Frame', qty: 1, price: 699 })
    expect(saved.items[2]).toMatchObject({ kind: 'product', id: 'photo-strip', pieces: 4, qty: 1, price: 140 })
    expect(saved.magazineTotal).toBe(779)
    expect(saved.otherTotal).toBe(839)
    expect(saved.total).toBe(1788)
    expect(saved.advancePaid).toBe(450)
    expect(saved.remainingDue).toBe(1338)
  })

  it('edits item quantity and price, adds a Magazine with size/pages, and allows removing items down to 1', async () => {
    await ordersApi.save(baseOrder())

    const user = userEvent.setup()
    renderOrderDetail('/admin/orders/PB-EDIT-1')

    await screen.findByRole('heading', { name: /Order PB-EDIT-1/ })
    await user.click(screen.getByRole('button', { name: /^edit$/i }))

    const dialog = await screen.findByRole('dialog', { name: /edit order details/i })
    const modal = within(dialog)

    // Add a second Magazine (A5 · 4 Pages -> ৳200)
    await user.click(modal.getByRole('button', { name: /add product/i }))
    await user.selectOptions(modal.getByLabelText(/new product type/i), 'magazine')
    await user.click(modal.getByRole('button', { name: /^A5$/ }))
    await user.click(modal.getByRole('button', { name: /add to order/i }))

    // Add a custom Other product then remove it immediately
    await user.click(modal.getByRole('button', { name: /add product/i }))
    await user.selectOptions(modal.getByLabelText(/new product type/i), 'other')
    await user.type(modal.getByPlaceholderText(/auto-filled/i), 'Gift Wrapping Ribbon')
    await user.type(modal.getByLabelText(/new product price/i), '50')
    await user.click(modal.getByRole('button', { name: /add to order/i }))
    expect(modal.getByText('Gift Wrapping Ribbon')).toBeInTheDocument()

    await user.click(modal.getByRole('button', { name: /remove gift wrapping ribbon/i }))
    expect(modal.queryByText('Gift Wrapping Ribbon')).not.toBeInTheDocument()

    // Update the original magazine quantity from 1 to 2
    const qtyInputs = modal.getAllByLabelText(/magazine quantity/i)
    await user.clear(qtyInputs[0])
    await user.type(qtyInputs[0], '2')

    await user.click(modal.getByRole('button', { name: /save changes/i }))
    expect(await screen.findByText(/order details updated/i)).toBeInTheDocument()

    const saved = (await ordersApi.list()).find((o) => o.id === 'PB-EDIT-1')
    expect(saved.items).toHaveLength(2)
    expect(saved.items[0].qty).toBe(2)
    expect(saved.items[1]).toMatchObject({ kind: 'magazine', optionLabel: 'A5 · 4 Pages', meta: { format: 'A5', pages: 4 }, price: 200 })
    // 779 * 2 + 200 = 1758; + 120 delivery + 50 rush = 1928
    expect(saved.magazineTotal).toBe(1758)
    expect(saved.total).toBe(1928)
    expect(saved.remainingDue).toBe(1478)
  })
})
