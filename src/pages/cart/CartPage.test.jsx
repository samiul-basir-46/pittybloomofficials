import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import CartPage from './CartPage'
import { CartProvider } from '../../shared/context/CartContext'
import { SettingsProvider } from '../../shared/context/SettingsContext'
import { ordersApi } from '../../shared/services/contentService'

vi.mock('../../shared/services/contentService', () => ({
  getOrderSettings: vi.fn(async () => ({ insideDhakaCharge: 70, outsideDhakaCharge: 120 })),
  getMagazines: vi.fn(async () => []),
  getSongBooks: vi.fn(async () => []),
  getSettings: vi.fn(async () => ({})),
  settingsApi: { get: vi.fn(async () => ({})), save: vi.fn(async (s) => s) },
  customerProfileApi: { get: vi.fn(async () => ({})) },
  ordersApi: {
    place: vi.fn(async (order) => ({ ...order, id: 'PB-261211-01' })),
  },
}))

vi.mock('../order/lib/savedDrafts', () => ({
  savedDrafts: {
    list: vi.fn(async () => []),
    remove: vi.fn(async () => {}),
  },
}))

vi.mock('../order/lib/photoStore', () => ({
  photoStore: {
    removeFiles: vi.fn(async () => {}),
  },
}))

const renderCart = (initialItems) => {
  localStorage.setItem('pb:cart', JSON.stringify(initialItems))
  return render(
    <MemoryRouter initialEntries={['/cart']}>
      <SettingsProvider>
        <CartProvider>
          <CartPage />
        </CartProvider>
      </SettingsProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  localStorage.clear()
  vi.clearAllMocks()
})

afterEach(() => {
  localStorage.clear()
})

describe('CartPage delivery charge calculation', () => {
  it('requires Inside/Outside Dhaka selection and applies configured 70 / 120 delivery fees for Gift Card, Wish Card, Mini Magazine, and Photo Strip items', async () => {
    const user = userEvent.setup()
    renderCart([
      {
        key: 'gift-card|gift-1|a4|',
        kind: 'gift-card',
        id: 'gift-1',
        name: 'Gift Card',
        optionId: 'a4',
        optionLabel: 'A4',
        price: 499,
        mrp: 0,
        qty: 1,
      },
      {
        key: 'product|photo-strip|photo-strip-piece|',
        kind: 'product',
        id: 'photo-strip',
        name: 'Photo Strip',
        optionId: 'photo-strip-piece',
        optionLabel: '2 strips',
        price: 100,
        mrp: 0,
        qty: 2,
      },
    ])

    await user.click(await screen.findByRole('button', { name: /place order/i }))

    const areaSelect = await screen.findByLabelText(/delivery area/i)
    await waitFor(() => {
      expect(screen.getByRole('option', { name: /Inside Dhaka — ৳70/i })).toBeInTheDocument()
      expect(screen.getByRole('option', { name: /Outside Dhaka — ৳120/i })).toBeInTheDocument()
    })

    await user.selectOptions(areaSelect, 'inside')
    expect(screen.getByText('৳70')).toBeInTheDocument()
    expect(screen.getByText('৳769')).toBeInTheDocument() // 499 + 200 + 70

    await user.selectOptions(areaSelect, 'outside')
    expect(screen.getByText('৳120')).toBeInTheDocument()
    expect(screen.getByText('৳819')).toBeInTheDocument() // 499 + 200 + 120

    await user.type(screen.getByPlaceholderText(/recipient name/i), 'Sarah')
    await user.type(screen.getByPlaceholderText(/delivery phone number/i), '01712345678')
    await user.type(screen.getByLabelText(/instagram username/i), 'sarah.pb')
    await user.type(screen.getByPlaceholderText(/delivery address/i), 'Road 4, Chattogram')

    await user.click(screen.getByRole('button', { name: /place order/i }))

    await waitFor(() => expect(ordersApi.place).toHaveBeenCalledTimes(1))
    const placedArg = ordersApi.place.mock.calls[0][0]
    expect(placedArg.deliveryCharge).toBe(120)
    expect(placedArg.total).toBe(819)
    expect(placedArg.deliveryInfo).toMatchObject({ location: 'outside', locationLabel: 'Outside Dhaka' })
  })
})
