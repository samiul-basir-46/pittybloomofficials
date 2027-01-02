import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import ManualOrderPage from './ManualOrderPage'
import { getActiveAddons, getFrameDesigns, getFrameProducts, getProductStock, getProducts } from '../../shared/services/contentService'
import { rememberSavedDelivery } from '../../shared/utils/customerAutofill'

vi.mock('../../shared/services/contentService', () => ({
  getFrameDesigns: vi.fn(async () => []),
  getFrameProducts: vi.fn(async () => []),
  getManualOrderCatalog: async () => ({}),
  getActiveAddons: vi.fn(async () => []),
  getProductStock: vi.fn(async () => ({})),
  getPolaroidProducts: async () => [{ id: 'polaroids', title: 'Polaroids', name: 'Polaroids', unitPrice: 8, minQuantity: 9, packs: [], status: 'Available' }],
  getMiniMagazines: async () => [],
  getSongBooks: async () => [{ id: 'song-1', title: 'Song Book', price12: 849, price16: 1049, status: 'Available' }],
  getGiftCards: async () => [{ id: 'gift-card', title: 'Gift Card', priceA4: 499, priceA3: 799, status: 'Available' }],
  getWishCards: async () => [],
  getProducts: vi.fn(async () => [{ id: 'frame', name: 'Frame', options: 'Small (6×8 in) | 699\nMedium (8×10 in) | 999\nLarge (12×16 in) | 1499' }]),
  getSizes: async () => [
    { id: 'a4-4', format: 'A4', pages: 4, price: 299 },
    { id: 'a4-8', format: 'A4', pages: 8, price: 549 },
    { id: 'a4-20', format: 'A4', pages: 20, price: 1149 },
    { id: 'a5-4', format: 'A5', pages: 4, price: 200 },
  ],
  getOrderSettings: async () => ({ insideDhakaCharge: 60, outsideDhakaCharge: 110 }),
}))

beforeEach(() => {
  window.localStorage.clear()
  window.sessionStorage.clear()
  window.history.replaceState(null, '', '/')
  vi.mocked(getProductStock).mockResolvedValue({})
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('guest manual order journey', () => {
  it('filters each size gallery and keeps a separate design per frame configuration', async () => {
    vi.mocked(getFrameDesigns).mockResolvedValue([
      { id: 'small-one', name: 'Small floral', image: '/small-one.jpg', sizeId: 'Small (6×8 in)' },
      { id: 'small-two', name: 'Small minimal', image: '/small-two.jpg', sizeId: 'Small (6×8 in)' },
      { id: 'medium-one', name: 'Medium blue', image: '/medium-one.jpg', sizeId: 'Medium (8×10 in)' },
    ])
    const user = userEvent.setup()
    render(<MemoryRouter><ManualOrderPage /></MemoryRouter>)
    await user.click(await screen.findByRole('button', { name: /Frames/ }))
    await user.click(screen.getByRole('button', { name: /Continue to product details/i }))

    await user.selectOptions(screen.getByLabelText('Frame size for Frame #1'), 'Small (6×8 in)')
    expect(screen.getByRole('radio', { name: 'Small floral' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Small minimal' })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Medium blue' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Small floral' }))

    // A second frame keeps its own size and design
    await user.click(screen.getByRole('button', { name: /Add another frame design/i }))
    await user.selectOptions(screen.getByLabelText('Frame size for Frame #2'), 'Small (6×8 in)')
    const design = (frame, name) => within(screen.getByRole('radiogroup', { name: `Design for Frame #${frame}` })).getByRole('radio', { name })
    await user.click(design(2, 'Small minimal'))
    expect(design(2, 'Small minimal')).toHaveAttribute('aria-checked', 'true')
    expect(design(1, 'Small floral')).toHaveAttribute('aria-checked', 'true')

    // Changing Frame #1's size clears only Frame #1's design
    await user.selectOptions(screen.getByLabelText('Frame size for Frame #1'), 'Medium (8×10 in)')
    expect(design(1, 'Medium blue')).toHaveAttribute('aria-checked', 'false')
    expect(design(2, 'Small minimal')).toHaveAttribute('aria-checked', 'true')

    await user.selectOptions(screen.getByLabelText('Frame size for Frame #1'), 'Large (12×16 in)')
    expect(within(screen.getByRole('radiogroup', { name: 'Design for Frame #1' })).getAllByRole('radio')).toHaveLength(1)
    expect(design(1, /use my own design/i)).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Medium blue' })).not.toBeInTheDocument()
  })

  it('shows each frame type its own border color options and resets when switching frames', async () => {
    vi.mocked(getFrameProducts).mockResolvedValue([
      {
        id: 'frame-small',
        title: 'Small (6×8 in)',
        price: 699,
        status: 'Available',
        borderColors: [
          { id: 'black', name: 'Black', hex: '#1C1917' },
          { id: 'white', name: 'White', hex: '#FFFFFF' },
        ],
      },
      {
        id: 'frame-med',
        title: 'Medium (8×10 in)',
        price: 999,
        status: 'Available',
        borderColors: [
          { id: 'wood-brown', name: 'Wood Brown', hex: '#7A4E2D' },
          { id: 'gold', name: 'Gold', hex: '#C9A24B' },
        ],
      },
      {
        id: 'frame-large',
        title: 'Large (12×16 in)',
        price: 1499,
        status: 'Available',
        borderColors: [],
      },
    ])
    vi.mocked(getFrameDesigns).mockResolvedValue([
      { id: 'small-one', name: 'Small floral', image: '/small-one.jpg', sizeId: 'Small (6×8 in)', frameId: 'frame-small' },
      { id: 'medium-one', name: 'Medium blue', image: '/medium-one.jpg', sizeId: 'Medium (8×10 in)', frameId: 'frame-med' },
    ])
    const user = userEvent.setup()
    render(<MemoryRouter><ManualOrderPage /></MemoryRouter>)
    await user.click(await screen.findByRole('button', { name: /Frames/ }))
    await user.click(screen.getByRole('button', { name: /Continue to product details/i }))

    await user.selectOptions(screen.getByLabelText('Frame size for Frame #1'), 'Small (6×8 in)')
    expect(screen.getByRole('radio', { name: 'Black' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'White' })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Wood Brown' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('radio', { name: 'Black' }))
    expect(screen.getByRole('radio', { name: 'Black' })).toHaveAttribute('aria-checked', 'true')

    await user.selectOptions(screen.getByLabelText('Frame size for Frame #1'), 'Medium (8×10 in)')
    expect(screen.getByRole('radio', { name: 'Wood Brown' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Gold' })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Black' })).not.toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Frame size for Frame #1'), 'Large (12×16 in)')
    expect(screen.queryByRole('radiogroup', { name: 'Border color for Frame #1' })).not.toBeInTheDocument()
  })

  it('submits a Polaroid, custom magazine, and Song Book without signing in', async () => {
    const user = userEvent.setup()
    const savedPayloads = []
    const fetchMock = vi.fn(async (url, options = {}) => {
      if (options.method === 'PUT') {
        const [, sessionId, fileId] = String(url).match(/guest-media\/([^/]+)\/([^/?]+)/) || []
        return new Response(JSON.stringify({ key: `manual-orders/${sessionId}/${fileId}` }), { status: 201 })
      }
      if (String(url).endsWith('/guest-orders')) {
        savedPayloads.push(JSON.parse(options.body))
        return new Response(JSON.stringify({ order: { id: 'PB-TEST-0001', total: 2527, delivery: 'Inside Dhaka', deliveryInfo: { date: '2026-12-25' }, customer: { name: 'Mina' } } }), { status: 201 })
      }
      throw new Error(`Unexpected request ${url}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    URL.createObjectURL = vi.fn(() => 'blob:manual-order-preview')
    URL.revokeObjectURL = vi.fn()

    const { container } = render(<MemoryRouter><ManualOrderPage /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Order Form' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Polaroids/ }))
    await user.click(screen.getByRole('button', { name: /^Magazine/ }))
    await user.click(screen.getByRole('button', { name: /Song Book/ }))
    await user.click(screen.getByRole('button', { name: /Continue to product details/i }))

    const file = (name) => new File([new Uint8Array([0xff, 0xd8, 0xff])], name, { type: 'image/jpeg' })
    const uploaders = () => [...container.querySelectorAll('input[type="file"]')]
    fireEvent.change(uploaders()[0], { target: { files: Array.from({ length: 9 }, (_, index) => file(`polaroid-${index + 1}.jpg`)) } })
    fireEvent.change(uploaders()[2], { target: { files: [file('mag-front.jpg'), file('mag-back.jpg')] } })
    fireEvent.change(uploaders()[3], { target: { files: [file('song-front.jpg'), file('song-back.jpg')] } })

    await user.selectOptions(screen.getByLabelText(/Size and page count/), 'a4-20')
    await user.type(screen.getByLabelText(/Birthday person's name/i), 'Asha')
    await user.type(screen.getByLabelText(/^Age/), '20')
    fireEvent.change(screen.getByLabelText(/Birthday date/i), { target: { value: '2026-12-20' } })
    expect(screen.getAllByText('2 selected')).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Use mag-front.jpg for front cover' }))
    await user.click(screen.getByRole('button', { name: 'Use mag-back.jpg for back cover' }))
    await user.type(screen.getByLabelText(/Song name/i), 'Our Song')
    await user.type(screen.getByLabelText(/Song lyrics/i), 'A few lines that tell the story of a favourite song and a special memory.')
    await user.click(screen.getByRole('button', { name: 'Use song-front.jpg for front cover' }))
    await user.click(screen.getByRole('button', { name: 'Use song-back.jpg for back cover' }))

    await user.click(screen.getAllByRole('button', { name: /Continue to delivery/i })[0])
    await user.type(screen.getByLabelText(/Recipient's full name/i), 'Rafi')
    await user.type(screen.getByLabelText(/Recipient's phone number/i), '01812345678')
    await user.type(screen.getByLabelText(/Full delivery address/i), 'House 4, Road 2')
    await user.type(screen.getByLabelText(/City or district/i), 'Dhaka')
    await user.selectOptions(screen.getByLabelText(/Delivery area/i), 'inside')
    const availableDate = container.querySelector('button[aria-label^="Select "]:not([disabled])')
    expect(availableDate).toBeTruthy()
    await user.click(availableDate)
    await user.click(screen.getAllByRole('button', { name: /Continue to your information/i })[0])
    await user.type(screen.getByLabelText(/Your name/), 'Mina')
    await user.type(screen.getByLabelText(/Your Instagram username/i), 'mina.gifts')
    await user.type(screen.getByLabelText(/Your WhatsApp number/i), '01712345678')
    await user.click(screen.getAllByRole('button', { name: /Review order/i }).at(-1))
    expect(await screen.findByRole('heading', { name: /Review your order/i })).toBeInTheDocument()
    expect(screen.getAllByText('Grand total')).toHaveLength(2)

    await user.click(screen.getAllByRole('button', { name: /Place order/i }).at(-1))
    expect(await screen.findByText('PB-TEST-0001')).toBeInTheDocument()
    expect(savedPayloads).toHaveLength(1)
    expect(savedPayloads[0].items.map((item) => item.type)).toEqual(['polaroids', 'magazine', 'song-book'])
    expect(savedPayloads[0].customer).toMatchObject({ name: 'Mina', instagram: 'mina.gifts', whatsapp: '01712345678' })
    expect(savedPayloads[0].delivery).toMatchObject({ recipient: 'Rafi', area: 'inside' })
    expect(savedPayloads[0].items[1].photos).toHaveLength(2)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/guest-orders$/), expect.any(Object)))
  })

  it('includes extra catalog add-ons in Step 0 selection, subtotal, and Step 4 review', async () => {
    vi.mocked(getActiveAddons).mockResolvedValue([{ id: 'sticker', name: 'Sticker Pack', status: 'Active' }])
    vi.mocked(getProducts).mockResolvedValue([
      { id: 'frame', name: 'Frame', options: 'Small (6×8 in) | 699' },
      { id: 'sticker', name: 'Sticker Pack', options: 'Pack of 10 | 150', status: 'Available' },
    ])
    URL.createObjectURL = vi.fn(() => 'blob:addon-preview')
    URL.revokeObjectURL = vi.fn()
    const user = userEvent.setup()
    const { container } = render(<MemoryRouter><ManualOrderPage /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: /Sticker Pack/i }))
    await user.click(screen.getByRole('button', { name: /Continue to product details/i }))
    expect(screen.getAllByText('৳150').length).toBeGreaterThan(0)

    const file = new File([new Uint8Array([0xff, 0xd8, 0xff])], 'sticker.jpg', { type: 'image/jpeg' })
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [file] } })

    await user.click(screen.getAllByRole('button', { name: /Continue to delivery/i })[0])
    await user.type(screen.getByLabelText(/Recipient's full name/i), 'Rina')
    await user.type(screen.getByLabelText(/Recipient's phone number/i), '01812345678')
    await user.type(screen.getByLabelText(/Full delivery address/i), 'House 9')
    await user.type(screen.getByLabelText(/City or district/i), 'Dhaka')
    await user.selectOptions(screen.getByLabelText(/Delivery area/i), 'inside')
    const availableDate = container.querySelector('button[aria-label^="Select "]:not([disabled])')
    await user.click(availableDate)
    await user.click(screen.getAllByRole('button', { name: /Continue to your information/i })[0])
    await user.type(screen.getByLabelText(/Your name/), 'Rina')
    await user.type(screen.getByLabelText(/Your Instagram username/i), 'rina.bd')
    await user.type(screen.getByLabelText(/Your WhatsApp number/i), '33 7 59 41 95 15')
    await user.click(screen.getAllByRole('button', { name: /Review order/i }).at(-1))

    expect(await screen.findByRole('heading', { name: /Review your order/i })).toBeInTheDocument()
    expect(screen.getByText('Sticker Pack')).toBeInTheDocument()
    expect(screen.getByText('Pack of 10')).toBeInTheDocument()
  })

  it('features Magazine as the hero product with 1-tap quick start to Step 1', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter><ManualOrderPage /></MemoryRouter>)

    const hero = await screen.findByRole('region', { name: /Featured product: Magazine/i })
    expect(within(hero).getByRole('heading', { name: 'Magazine' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Other gifts/i })).toBeInTheDocument()

    await user.click(within(hero).getByRole('button', { name: /Order Magazine/i }))
    expect(await screen.findByLabelText(/Size and page count/i)).toBeInTheDocument()
    expect(screen.getByText('Magazine #1')).toBeInTheDocument()
  })

  it('auto-opens Magazine details when visited with ?product=magazine and allows going back', async () => {
    const user = userEvent.setup()
    render(<MemoryRouter initialEntries={['/order-form?product=magazine']}><ManualOrderPage /></MemoryRouter>)

    expect(await screen.findByLabelText(/Size and page count/i)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Back to products/i }))

    const hero = await screen.findByRole('region', { name: /Featured product: Magazine/i })
    expect(within(hero).getByRole('button', { name: /Customize Magazine/i })).toBeInTheDocument()
    expect(within(hero).getByRole('button', { name: /^Magazine/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('auto-fills saved delivery info on the same device when a returning guest types their phone number', async () => {
    rememberSavedDelivery({
      name: 'Mina',
      recipient: 'Rafi',
      deliveryPhone: '01812345678',
      whatsapp: '33 7 59 41 95 15',
      instagram: 'mina.gifts',
      address: 'House 4, Road 2',
      city: 'Dhaka',
      area: 'inside',
    })
    const user = userEvent.setup()
    render(<MemoryRouter><ManualOrderPage /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: /Gift Card/i }))
    await user.click(screen.getByRole('button', { name: /Continue to product details/i }))
    await user.type(screen.getByLabelText(/Letter/i), 'Happy Birthday!')
    await user.click(screen.getAllByRole('button', { name: /Continue to delivery/i })[0])

    await user.type(screen.getByLabelText(/Recipient's phone number/i), '018-1234-5678')
    await waitFor(() => expect(screen.getByLabelText(/Recipient's full name/i)).toHaveValue('Rafi'))
    expect(screen.getByLabelText(/Full delivery address/i)).toHaveValue('House 4, Road 2')
    expect(screen.getByLabelText(/City or district/i)).toHaveValue('Dhaka')
    expect(screen.getByLabelText(/Delivery area/i)).toHaveValue('inside')
    expect(screen.queryByText(/Delivery details filled/i)).not.toBeInTheDocument()
  })

  it('steps back cleanly on browser/phone Back without losing details and asks confirmation before leaving at Step 0', async () => {
    const user = userEvent.setup()
    const { container } = render(
      <MemoryRouter initialEntries={['/order-form']}>
        <Routes>
          <Route path="/" element={<div>Home page</div>} />
          <Route path="/order-form" element={<ManualOrderPage />} />
        </Routes>
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: /Gift Card/i }))
    await user.click(screen.getByRole('button', { name: /Continue to product details/i }))
    await user.type(screen.getByLabelText(/Letter/i), 'Keep every memory safe')
    await user.click(screen.getAllByRole('button', { name: /Continue to delivery/i })[0])

    await user.type(screen.getByLabelText(/Recipient's phone number/i), '01812345678')
    await user.type(screen.getByLabelText(/Recipient's full name/i), 'Rafi')
    await user.type(screen.getByLabelText(/Full delivery address/i), 'House 4, Road 2')
    await user.type(screen.getByLabelText(/City or district/i), 'Dhaka')
    await user.selectOptions(screen.getByLabelText(/Delivery area/i), 'inside')
    await user.click(container.querySelector('button[aria-label^="Select "]:not([disabled])'))
    await user.click(screen.getAllByRole('button', { name: /Continue to your information/i })[0])

    await user.type(screen.getByLabelText(/Your name/i), 'Mina')
    await user.type(screen.getByLabelText(/Your Instagram username/i), 'mina.gifts')

    // Simulate phone/browser Back from Step 3 -> Step 2 (stays on page, preserves all fields)
    act(() => { window.dispatchEvent(new PopStateEvent('popstate', { state: {} })) })
    expect(await screen.findByText(/Moved back to Delivery details/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Recipient's full name/i)).toHaveValue('Rafi')

    // Advancing back to Step 3 still has the previously typed contact details
    await user.click(screen.getAllByRole('button', { name: /Continue to your information/i })[0])
    expect(screen.getByLabelText(/Your name/i)).toHaveValue('Mina')
    expect(screen.getByLabelText(/Your Instagram username/i)).toHaveValue('mina.gifts')

    // Back 3 -> 2 -> 1 -> 0
    act(() => { window.dispatchEvent(new PopStateEvent('popstate', { state: {} })) })
    act(() => { window.dispatchEvent(new PopStateEvent('popstate', { state: {} })) })
    expect(screen.getByLabelText(/Letter/i)).toHaveValue('Keep every memory safe')
    act(() => { window.dispatchEvent(new PopStateEvent('popstate', { state: {} })) })
    expect(await screen.findByRole('heading', { name: /Other gifts/i })).toBeInTheDocument()

    // Back on Step 0 with unsaved progress shows the leave confirmation modal
    act(() => { window.dispatchEvent(new PopStateEvent('popstate', { state: {} })) })
    const dialog = await screen.findByRole('alertdialog')
    expect(within(dialog).getByText(/Leave your order\?/i)).toBeInTheDocument()

    // Choosing "Stay on order" keeps the user on the form with draft intact
    await user.click(within(dialog).getByRole('button', { name: /Stay on order/i }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(window.sessionStorage.getItem('pb:guest-order-draft:v1')).toBeTruthy()
  })

  it('asks for confirmation when clicking Home with unsaved details and clears draft only when confirmed', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/order-form']}>
        <Routes>
          <Route path="/" element={<div>Home page</div>} />
          <Route path="/order-form" element={<ManualOrderPage />} />
        </Routes>
      </MemoryRouter>,
    )

    await user.click(await screen.findByRole('button', { name: /Gift Card/i }))
    await user.click(screen.getByRole('button', { name: /Continue to product details/i }))
    await user.type(screen.getByLabelText(/Letter/i), 'Happy Anniversary')

    await user.click(screen.getByRole('link', { name: /Home/i }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: /Stay on order/i }))
    expect(screen.getByLabelText(/Letter/i)).toHaveValue('Happy Anniversary')

    await user.click(screen.getByRole('link', { name: /Home/i }))
    const confirmDialog = await screen.findByRole('alertdialog')
    await user.click(within(confirmDialog).getByRole('button', { name: /Leave order/i }))
    expect(await screen.findByText('Home page')).toBeInTheDocument()
    expect(window.sessionStorage.getItem('pb:guest-order-draft:v1')).toBeNull()
  })

  it('hides the mobile fixed bottom bar when a text field is focused while keeping the in-flow Continue button visible', async () => {
    const user = userEvent.setup()
    const { container } = render(<MemoryRouter><ManualOrderPage /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: /Gift Card/i }))
    await user.click(screen.getByRole('button', { name: /Continue to product details/i }))

    expect(container.querySelector('[data-mobile-sticky-bar="true"]')).toBeInTheDocument()
    const letterInput = screen.getByLabelText(/Letter/i)
    await user.click(letterInput)
    expect(container.querySelector('[data-mobile-sticky-bar="true"]')).not.toBeInTheDocument()

    // In-flow Continue to delivery button remains visible (not hidden on mobile)
    const inlineContinue = screen.getByRole('button', { name: /Continue to delivery/i })
    expect(inlineContinue).toBeInTheDocument()
    expect(inlineContinue.closest('div')?.className).not.toContain('hidden')
  })

  it('restores the step and entered details after an accidental page reload', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<MemoryRouter><ManualOrderPage /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: /Gift Card/i }))
    await user.click(screen.getByRole('button', { name: /Continue to product details/i }))
    await user.type(screen.getByLabelText(/Letter/i), 'Restored letter')
    await user.click(screen.getAllByRole('button', { name: /Continue to delivery/i })[0])
    await user.type(screen.getByLabelText(/Recipient's full name/i), 'Tariq')

    // Simulate mobile browser reloading the tab
    unmount()
    render(<MemoryRouter><ManualOrderPage /></MemoryRouter>)

    expect(await screen.findByLabelText(/Recipient's full name/i)).toHaveValue('Tariq')
  })

  it('loads frame design thumbnails eagerly with ?w=thumb and keeps full-res image in preview modal', async () => {
    const originalUrl = 'https://pittybloom-order-media.pittybloomofficials.workers.dev/catalog-images/framedesign01'
    vi.mocked(getFrameDesigns).mockResolvedValue([
      { id: 'f-1', name: 'IMG 0935', image: originalUrl, sizeId: 'Small (6×8 in)' },
    ])
    const user = userEvent.setup()
    render(<MemoryRouter><ManualOrderPage /></MemoryRouter>)

    await user.click(await screen.findByRole('button', { name: /Frames/ }))
    await user.click(screen.getByRole('button', { name: /Continue to product details/i }))
    await user.selectOptions(screen.getByLabelText('Frame size for Frame #1'), 'Small (6×8 in)')

    const thumb = screen.getByAltText('IMG 0935')
    expect(thumb).toHaveAttribute('src', `${originalUrl}?w=thumb`)
    expect(thumb).toHaveAttribute('loading', 'eager')
    expect(thumb).not.toHaveAttribute('fetchpriority', 'low')

    await user.click(screen.getByRole('button', { name: /View IMG 0935 larger/i }))
    const dialog = await screen.findByRole('dialog', { name: 'IMG 0935' })
    expect(within(dialog).getByAltText('IMG 0935')).toHaveAttribute('src', originalUrl)
  })

  it('disables and badges Stock Out products on Guest Order so customers cannot select or order them', async () => {
    vi.mocked(getProductStock).mockResolvedValue({
      magazines: { stockOut: true, note: 'Back next Monday' },
      frames: { stockOut: true, note: '' },
    })
    const user = userEvent.setup()
    render(<MemoryRouter initialEntries={['/order-form?product=magazine']}><ManualOrderPage /></MemoryRouter>)

    // Must stay on Step 0 even with ?product=magazine because Magazines are Stock Out
    expect(await screen.findByText('Back next Monday')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Currently Stock Out/i })).toBeDisabled()

    const framesCard = screen.getByRole('button', { name: /Frames/i })
    expect(framesCard).toBeDisabled()
    await user.click(framesCard)

    // In-stock Polaroids can still be selected normally
    const polaroidsCard = screen.getByRole('button', { name: /Polaroids/i })
    expect(polaroidsCard).not.toBeDisabled()
    await user.click(polaroidsCard)
    await user.click(screen.getByRole('button', { name: /Continue to product details/i }))
    expect(await screen.findByText(/How many Polaroids\?/i)).toBeInTheDocument()
  })
})
