import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import ManualOrderPage from './ManualOrderPage'
import { getActiveAddons, getFrameDesigns, getProducts } from '../../shared/services/contentService'
import { rememberSavedDelivery } from '../../shared/utils/customerAutofill'

vi.mock('../../shared/services/contentService', () => ({
  getFrameDesigns: vi.fn(async () => []),
  getManualOrderCatalog: async () => ({}),
  getActiveAddons: vi.fn(async () => []),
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

beforeEach(() => { window.localStorage.clear() })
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
})
