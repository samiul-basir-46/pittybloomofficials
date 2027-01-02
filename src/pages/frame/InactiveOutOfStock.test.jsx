import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { CartProvider } from '../../shared/context/CartContext'
import { SettingsProvider } from '../../shared/context/SettingsContext'
import { frameProductsApi, giftCardsApi, productsApi } from '../../shared/services/contentService'
import FramePage from './FramePage'
import FrameDetailPage from './FrameDetailPage'
import FrameOrderPage from './FrameOrderPage'
import GiftCardPage from '../gift-card/GiftCardPage'
import ProductPage from '../products/ProductPage'

const renderAt = (initialEntry, routes) =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <SettingsProvider>
        <CartProvider>
          <Routes>{routes}</Routes>
        </CartProvider>
      </SettingsProvider>
    </MemoryRouter>,
  )

describe('Inactive products stay visible as Out of Stock and cannot be ordered', () => {
  it('shows an Inactive frame in the Frames listing with Out of Stock badge instead of hiding it', async () => {
    await frameProductsApi.save({
      id: 'frame-inactive-1',
      title: '3×7 Polaroid Frame',
      image: '/images/frame.jpg',
      price: 250,
      status: 'Inactive',
      order: 1,
      designs: [{ id: 'd1', name: 'Classic', image: '/images/d1.jpg' }],
    })
    await frameProductsApi.save({
      id: 'frame-active-1',
      title: '8×10 Classic Frame',
      image: '/images/frame2.jpg',
      price: 999,
      status: 'Available',
      order: 2,
      designs: [{ id: 'd2', name: 'Minimal', image: '/images/d2.jpg' }],
    })

    renderAt('/frame', <Route path="/frame" element={<FramePage />} />)

    expect(await screen.findByText('3×7 Polaroid Frame')).toBeInTheDocument()
    expect(screen.getByText('8×10 Classic Frame')).toBeInTheDocument()
    expect(screen.getAllByText(/Out of Stock/i)).toHaveLength(1)
  })

  it('shows Inactive frame detail page with Out of Stock banner and disables ordering, and blocks direct /frame/order', async () => {
    await frameProductsApi.save({
      id: 'frame-inactive-2',
      title: '3×7 Velvet Frame',
      image: '/images/frame.jpg',
      price: 300,
      status: 'Inactive',
      order: 1,
      designs: [{ id: 'd1', name: 'Classic', image: '/images/d1.jpg' }],
    })

    const { unmount } = renderAt('/frame/frame-inactive-2', <Route path="/frame/:id" element={<FrameDetailPage />} />)

    expect(await screen.findByRole('heading', { name: '3×7 Velvet Frame' })).toBeInTheDocument()
    expect(screen.getByText(/3×7 Velvet Frame is currently Out of Stock/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Currently Out of Stock/i })).toBeDisabled()
    expect(screen.queryByRole('button', { name: /Order this frame/i })).not.toBeInTheDocument()
    unmount()

    renderAt('/frame/order?frame=frame-inactive-2', <Route path="/frame/order" element={<FrameOrderPage />} />)
    expect(await screen.findByRole('heading', { name: /3×7 Velvet Frame is currently out of stock/i })).toBeInTheDocument()
  })

  it('keeps an Inactive Gift Card and Inactive Product visible with Out of Stock and disabled Buy buttons', async () => {
    await giftCardsApi.save({
      id: 'gift-1',
      title: 'Signature Gift Card',
      image: '/images/gift.jpg',
      priceA4: 150,
      priceA3: 250,
      status: 'Inactive',
      order: 1,
    })
    await productsApi.save({
      id: 'sticker',
      name: 'Vinyl Sticker Pack',
      image: '/images/sticker.png',
      status: 'Inactive',
      options: 'Pack of 10 | 120',
    })

    const { unmount } = renderAt('/gift-card', <Route path="/gift-card" element={<GiftCardPage />} />)
    expect(await screen.findByRole('heading', { name: 'Signature Gift Card' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Currently Out of Stock/i })).toBeDisabled()
    unmount()

    renderAt('/sticker', <Route path="/sticker" element={<ProductPage id="sticker" />} />)
    expect(await screen.findByRole('heading', { name: 'Vinyl Sticker Pack' })).toBeInTheDocument()
    expect(screen.getByText(/Vinyl Sticker Pack is currently Out of Stock/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Currently Out of Stock/i })).toBeDisabled()
  })
})
