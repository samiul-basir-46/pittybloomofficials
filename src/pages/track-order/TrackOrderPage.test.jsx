import { beforeEach, describe, expect, it } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import TrackOrderPage from './TrackOrderPage'
import { SettingsProvider } from '../../shared/context/SettingsContext'
import { ordersApi } from '../../shared/services/contentService'

const renderTrack = (initialEntry = '/track-order') =>
  render(
    <SettingsProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/track-order" element={<TrackOrderPage />} />
          <Route path="/track-order/:orderId" element={<TrackOrderPage />} />
        </Routes>
      </MemoryRouter>
    </SettingsProvider>,
  )

describe('TrackOrderPage', () => {
  beforeEach(() => { localStorage.clear() })

  it('tracks a guest order by Order ID, shows live stages, courier tracking, items, and invoice button', async () => {
    await ordersApi.save({
      id: 'PB-261210-G01',
      createdAt: '2026-12-10T03:00:00.000Z',
      status: 'Shipped',
      statusUpdatedAt: '2026-12-10T05:00:00.000Z',
      source: 'Manual guest order',
      courierName: 'Steadfast Courier',
      courierStatus: 'pending',
      consignmentId: '123456',
      dispatchDate: '2026-12-10T05:00:00.000Z',
      trackingNumber: 'SF-998877',
      trackingUrl: 'https://steadfast.com.bd/t/SF-998877',
      trackingHistory: [
        { status: 'Shipped', courierStatus: 'in_review', eventType: 'dispatch', timestamp: '2026-12-10T05:00:00.000Z', source: 'API', description: 'Dispatched via Steadfast Courier.' },
        { status: 'Shipped', courierStatus: 'pending', stage: 'in_transit', eventType: 'tracking_update', timestamp: '2026-12-10T09:00:00.000Z', source: 'Webhook', description: 'Consignment sent to CUMILLA HUB.' },
      ],
      customer: { name: 'Tanha', recipient: 'Tanha', phone: '01811761615', address: 'House 67, Cumilla' },
      deliveryInfo: { location: 'outside', locationLabel: 'Outside Dhaka', city: 'Cumilla', date: '2026-12-13' },
      items: [{ kind: 'magazine', id: 'custom-magazine', name: 'Magazine', optionLabel: 'A4 · 4 Pages', qty: 1, price: 299 }],
      magazineTotal: 299, addonTotal: 0, otherTotal: 0, deliveryCharge: 110, rushCharge: 0, total: 409,
    })

    const user = userEvent.setup()
    renderTrack('/track-order')

    await user.type(screen.getByLabelText(/order id/i), '#pb-261210-g01')
    await user.click(screen.getByRole('button', { name: /track order/i }))

    expect(await screen.findByRole('heading', { name: /Order #PB-261210-G01/i })).toBeInTheDocument()
    const timeline = within(screen.getByRole('list', { name: /order tracking timeline/i }))
    expect(timeline.queryByText('Order Placed')).not.toBeInTheDocument()
    expect(timeline.getByText('Order Confirmed')).toBeInTheDocument()
    expect(timeline.getByText('Processing')).toBeInTheDocument()
    expect(timeline.getByText('Dispatched')).toBeInTheDocument()
    expect(timeline.getByText('In Transit')).toBeInTheDocument()
    expect(timeline.getByText('Out for Delivery')).toBeInTheDocument()
    expect(timeline.getByText('Delivered')).toBeInTheDocument()
    expect(screen.getByText('SF-998877')).toBeInTheDocument()
    expect(screen.getByText('123456')).toBeInTheDocument()
    expect(screen.getByText('Consignment sent to CUMILLA HUB.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /track parcel/i })).toHaveAttribute('href', 'https://steadfast.com.bd/t/SF-998877')
    expect(screen.getByText('Magazine')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /view invoice/i })).toBeInTheDocument()
  })

  it('shows a helpful message when an Order ID does not exist', async () => {
    renderTrack('/track-order?id=PB-000000-G99')
    expect(await screen.findByRole('heading', { name: /order not found/i })).toBeInTheDocument()
  })
})
