import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import App from '../../App'
import { CartProvider } from '../../shared/context/CartContext'
import { SettingsProvider } from '../../shared/context/SettingsContext'
import { getProductStock } from '../../shared/services/contentService'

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

describe('Admin ProductStockPage', () => {
  it('toggles a product Stock Out, saves a custom customer note, and restores In Stock', async () => {
    const user = userEvent.setup()
    open('/admin/product-stock')

    const framesToggle = await screen.findByRole('switch', { name: /mark frames as stock out/i })
    expect(framesToggle).toHaveAttribute('aria-checked', 'false')

    await user.click(framesToggle)
    expect(await screen.findByText(/frames marked stock out on website & guest order/i)).toBeInTheDocument()
    expect(framesToggle).toHaveAttribute('aria-checked', 'true')
    expect((await getProductStock()).frames?.stockOut).toBe(true)

    const noteInput = screen.getByLabelText(/customer message/i)
    await user.type(noteInput, 'Back next week')
    await user.click(screen.getByRole('button', { name: /save message/i }))
    expect(await screen.findByText(/updated out-of-stock note for frames/i)).toBeInTheDocument()
    expect((await getProductStock()).frames?.note).toBe('Back next week')

    await user.click(framesToggle)
    expect(await screen.findByText(/frames is back in stock on website & guest order/i)).toBeInTheDocument()
    expect((await getProductStock()).frames?.stockOut).toBe(false)
  })
})
