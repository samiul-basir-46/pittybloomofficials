import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MixMagazinePage from './MixMagazinePage'
import OrderDetailPage from '../../admin/OrderDetailPage'
import { magazineBuilderConfigApi, magazineTemplatesApi, ordersApi } from '../../shared/services/contentService'
import { toISO } from '../order/lib/pricing'

const { mockLoadFromHTML } = vi.hoisted(() => ({ mockLoadFromHTML: vi.fn() }))
vi.mock('page-flip', () => ({
  PageFlip: class MockPageFlip {
    loadFromHTML(...args) {
      mockLoadFromHTML(...args)
    }
    loadFromImages() {}
    getUI() { return null }
    on() {}
    flipPrev() {}
    flipNext() {}
    destroy() {}
    getRender() { return null }
  },
}))

vi.mock('../../admin/AdminAuthContext', () => ({
  useAdminAuth: () => ({ user: { uid: 'admin-1', email: 'pittybloom@gmail.com' }, isAdmin: true, loading: false }),
}))

const SEED_ADMIN_TEMPLATES = [
  {
    id: 'tpl-front-love',
    name: 'Love Story Cover',
    category: 'front_cover',
    themeTag: 'Love Story',
    image: '/images/front-love.jpg',
    photoCount: 1,
    active: true,
    sortOrder: 10,
  },
  {
    id: 'tpl-front-birthday',
    name: 'Birthday Cover',
    category: 'front_cover',
    themeTag: 'Birthday',
    image: '/images/front-birthday.jpg',
    photoCount: 1,
    active: true,
    sortOrder: 20,
  },
  {
    id: 'tpl-spread-story',
    name: 'Feature Story Spread',
    category: 'connected_spread',
    themeTag: 'Love Story',
    image: '/images/spread-story.jpg',
    photoCount: 2,
    active: true,
    sortOrder: 10,
  },
  {
    id: 'tpl-spread-gallery',
    name: 'Gallery Collage Spread',
    category: 'connected_spread',
    themeTag: 'Couple',
    image: '/images/spread-gallery.jpg',
    photoCount: 4,
    active: true,
    sortOrder: 20,
  },
  {
    id: 'tpl-single-hero',
    name: 'Feature Photo Page',
    category: 'single_page',
    themeTag: 'Love Story',
    image: '/images/single-hero.jpg',
    photoCount: 1,
    active: true,
    sortOrder: 10,
  },
  {
    id: 'tpl-single-letter',
    name: 'Letter & Note Page',
    category: 'single_page',
    themeTag: 'Love Story',
    image: '/images/single-letter.jpg',
    photoCount: 0,
    active: true,
    sortOrder: 20,
  },
  {
    id: 'tpl-back-classic',
    name: 'Classic Back Cover',
    category: 'back_cover',
    themeTag: 'Love Story',
    image: '/images/back-classic.jpg',
    photoCount: 1,
    active: true,
    sortOrder: 10,
  },
]

const futureIsoDate = (daysAhead = 5) => {
  const d = new Date()
  d.setDate(d.getDate() + daysAhead)
  return toISO(d)
}

describe('Build Your Own Magazine — 4-page fold, Preview-First HTML Flipbook, Unlimited Photos & Delivery Date', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.scrollTo = vi.fn()
    mockLoadFromHTML.mockClear()
    URL.createObjectURL = vi.fn((file) => `blob:mock-${file?.name || 'img'}`)
    URL.revokeObjectURL = vi.fn()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('auto-updates Connected Spread structure and price in 4-page folds (4, 8, 12, 16) and toggles EN/BN', async () => {
    const user = userEvent.setup()
    render(<MixMagazinePage />)

    expect(screen.getByTestId('mix-page-count')).toHaveTextContent('8')
    expect(screen.getByTestId('mix-price')).toHaveTextContent('৳430')
    expect(screen.getByTestId('connected-spread-2-3')).toBeInTheDocument()
    expect(screen.getByTestId('connected-spread-4-5')).toBeInTheDocument()
    expect(screen.getByTestId('connected-spread-6-7')).toBeInTheDocument()
    expect(screen.queryByTestId('connected-spread-3-4')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Decrease pages' }))
    expect(screen.getByTestId('mix-page-count')).toHaveTextContent('4')
    expect(screen.getByTestId('mix-price')).toHaveTextContent('৳290')
    expect(screen.getByTestId('connected-spread-2-3')).toBeInTheDocument()
    expect(screen.queryByTestId('connected-spread-4-5')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '12p' }))
    expect(screen.getByTestId('mix-page-count')).toHaveTextContent('12')
    expect(screen.getByTestId('mix-price')).toHaveTextContent('৳550')
    expect(screen.getByTestId('connected-spread-8-9')).toBeInTheDocument()
    expect(screen.getByTestId('connected-spread-10-11')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'বাংলা' }))
    expect(screen.getByRole('heading', { name: 'নিজের ম্যাগাজিন বানান' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'English' }))
    expect(screen.getByRole('heading', { name: 'Build Your Own Magazine' })).toBeInTheDocument()
  })

  it('shows NO dummy/non-spread templates in Connected 2p picker when Admin has not uploaded any Connected 2-Page Spread templates', async () => {
    await magazineTemplatesApi.saveAll(
      SEED_ADMIN_TEMPLATES.filter((tpl) => tpl.category !== 'connected_spread'),
    )

    const user = userEvent.setup()
    render(<MixMagazinePage />)

    await user.click(screen.getByRole('button', { name: /Connected Spread 1 · Pages 2–3: Choose Connected Spread/i }))
    const spreadDialog = screen.getByRole('dialog', { name: /Page template picker/i })
    await waitFor(() => {
      expect(
        within(spreadDialog).getByText(/No Connected 2-Page Spread templates added in Admin Panel yet/i),
      ).toBeInTheDocument()
    })
    expect(within(spreadDialog).queryByText('Love Story Cover')).not.toBeInTheDocument()
    expect(within(spreadDialog).queryByText('Feature Photo Page')).not.toBeInTheDocument()
    expect(within(spreadDialog).queryByText('Classic Back Cover')).not.toBeInTheDocument()
  })

  it('enforces Admin duplicate-template configuration (blocks reusing same template when allowDuplicateTemplates is false)', async () => {
    await magazineTemplatesApi.saveAll(SEED_ADMIN_TEMPLATES)
    await magazineBuilderConfigApi.save({ allowDuplicateTemplates: false })

    const user = userEvent.setup()
    render(<MixMagazinePage />)

    await user.click(screen.getByRole('button', { name: /Connected Spread 1 · Pages 2–3: Choose Connected Spread/i }))
    const dialog = screen.getByRole('dialog', { name: /Page template picker/i })
    await waitFor(() => {
      expect(within(dialog).getByText('Feature Story Spread')).toBeInTheDocument()
    })
    await user.click(within(dialog).getByText('Feature Story Spread'))

    expect(within(dialog).getByRole('heading', { name: /Choose Connected Spread \(Pages 4–5\)/i })).toBeInTheDocument()
    const featureBtn = within(dialog).getByText('Feature Story Spread').closest('button')
    const galleryBtn = within(dialog).getByText('Gallery Collage Spread').closest('button')
    expect(featureBtn).toBeDisabled()
    expect(within(featureBtn).getByText(/Already used/i)).toBeInTheDocument()
    expect(galleryBtn).toBeEnabled()
  })

  it('shows Magazine Template Preview first via HTML flipbook (no blank canvas), allows unlimited photos per page (5+ photos), requires Delivery Date, and saves full blueprint to Admin OrderDetailPage', async () => {
    await magazineTemplatesApi.saveAll([
      {
        id: 'admin-front-inactive',
        name: 'Hidden Draft Cover',
        category: 'front_cover',
        image: '/images/hidden-cover.jpg',
        photoCount: 1,
        active: false,
        sortOrder: 5,
      },
      {
        id: 'admin-front-active',
        name: 'Admin Royal Cover',
        category: 'front_cover',
        image: '/images/royal-cover.jpg',
        photoCount: 1,
        enableNameField: true,
        nameFieldLabel: 'Couple Cover Name',
        enableNotesField: false,
        active: true,
        sortOrder: 10,
      },
      {
        id: 'admin-spread-active',
        name: 'Admin Connected Spread',
        category: 'connected_spread',
        image: '/images/connected-spread.jpg',
        photoCount: 2,
        enableNameField: false,
        enableNotesField: true,
        notesFieldLabel: 'Spread Memory Note',
        active: true,
        sortOrder: 10,
      },
      {
        id: 'admin-back-active',
        name: 'Admin Plain Back',
        category: 'back_cover',
        image: '/images/plain-back.jpg',
        photoCount: 0,
        enableNameField: false,
        enableNotesField: false,
        active: true,
        sortOrder: 10,
      },
    ])

    const user = userEvent.setup()
    const { unmount } = render(<MixMagazinePage />)

    // Step 1: Switch to 4 pages & choose templates
    await user.click(screen.getByRole('button', { name: '4p' }))

    // Empty continuation warns about Front Cover
    await user.click(screen.getByRole('button', { name: /Preview Magazine/i }))
    expect(screen.getByRole('status')).toHaveTextContent(/Front Cover.*empty/i)

    await user.click(screen.getByRole('button', { name: /Front Cover \(Page 1\): Choose Front Cover/i }))
    const frontDialog = screen.getByRole('dialog', { name: /Page template picker/i })
    await waitFor(() => {
      expect(within(frontDialog).getByText('Admin Royal Cover')).toBeInTheDocument()
    })
    expect(within(frontDialog).queryByText('Hidden Draft Cover')).not.toBeInTheDocument()
    await user.click(within(frontDialog).getByText('Admin Royal Cover'))

    // Enabled Name field appears immediately on Step 1
    await user.type(screen.getByLabelText('Couple Cover Name'), 'Arian & Zara')

    await user.click(screen.getByRole('button', { name: /Connected Spread 1 · Pages 2–3: Choose Connected Spread/i }))
    const spreadDialog = screen.getByRole('dialog', { name: /Page template picker/i })
    await user.click(within(spreadDialog).getByText('Admin Connected Spread'))
    await user.type(screen.getByLabelText('Spread Memory Note'), 'Our favorite summer trip')

    await user.click(screen.getByRole('button', { name: /Back Cover \(Page 4\): Choose Back Cover/i }))
    const backDialog = screen.getByRole('dialog', { name: /Page template picker/i })
    await user.click(within(backDialog).getByText('Admin Plain Back'))

    // Step 2: Magazine Template Preview FIRST (renders real <img> DOM pages via loadFromHTML — never blank!)
    await user.click(screen.getByRole('button', { name: /Preview Magazine/i }))
    expect(screen.getByRole('heading', { name: /Preview your Custom Magazine/i })).toBeInTheDocument()
    expect(mockLoadFromHTML).toHaveBeenCalledTimes(1)
    const renderedPageNodes = mockLoadFromHTML.mock.calls[0][0]
    expect(renderedPageNodes).toHaveLength(4)
    expect(renderedPageNodes[0].querySelector('img')?.getAttribute('src')).toBe('/images/royal-cover.jpg')
    expect(renderedPageNodes[1].querySelector('img')?.getAttribute('src')).toBe('/images/connected-spread.jpg')
    expect(renderedPageNodes[2].querySelector('img')?.getAttribute('src')).toBe('/images/connected-spread.jpg')
    expect(renderedPageNodes[3].querySelector('img')?.getAttribute('src')).toBe('/images/plain-back.jpg')

    const previewArrangement = screen.getByTestId('preview-template-fields')
    expect(within(previewArrangement).getByLabelText('Couple Cover Name')).toHaveValue('Arian & Zara')
    expect(within(previewArrangement).getByLabelText('Spread Memory Note')).toHaveValue('Our favorite summer trip')

    // Step 3: Proceed to Unlimited Photo Upload + Delivery Date & Confirm Order
    await user.click(screen.getByRole('button', { name: /Add Photos & Order/i }))
    expect(screen.getByRole('heading', { name: /Upload Your Photos & Confirm Order/i })).toBeInTheDocument()

    // Upload 5 photos at once onto the Connected Spread (proving NO 1-photo limit!)
    const spreadPhotoInput = screen.getByLabelText(/Upload photos for Connected Spread 1 · Pages 2–3/i)
    const fiveFiles = Array.from({ length: 5 }, (_, idx) => new File(['img'], `trip-${idx + 1}.jpg`, { type: 'image/jpeg' }))
    fireEvent.change(spreadPhotoInput, { target: { files: fiveFiles } })
    await waitFor(() => {
      expect(screen.getByText(/5 photos added/i)).toBeInTheDocument()
    })

    // Fill Customer Name & WhatsApp, verify Delivery Date is required before confirming
    await user.type(screen.getByLabelText(/Full name/i), 'Sadia')
    await user.type(screen.getByLabelText(/WhatsApp number/i), '01712345678')
    await user.type(screen.getByLabelText(/Delivery address/i), 'House 12, Dhanmondi, Dhaka')

    await user.click(screen.getByRole('button', { name: /Looks good — Submit order/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/delivery date/i)

    // Pick a valid Delivery Date and Confirm Order
    const chosenDate = futureIsoDate(5)
    fireEvent.change(screen.getByLabelText(/Delivery date/i), { target: { value: chosenDate } })
    await user.click(screen.getByRole('button', { name: /Looks good — Submit order/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Order Confirmed!/i })).toBeInTheDocument()
    })

    const savedOrderId = screen.getByTestId('confirmed-order-id').textContent.trim()
    const allOrders = await ordersApi.list()
    const savedOrder = allOrders.find((o) => o.id === savedOrderId)
    expect(savedOrder).toBeTruthy()
    expect(savedOrder.source).toBe('build-own-magazine')
    expect(savedOrder.deliveryInfo.date).toBe(chosenDate)
    expect(savedOrder.items[0].customMagazine.sections[1].photoCount).toBe(5)
    expect(savedOrder.items[0].customMagazine.sections[1].photoNames).toEqual([
      'trip-1.jpg',
      'trip-2.jpg',
      'trip-3.jpg',
      'trip-4.jpg',
      'trip-5.jpg',
    ])

    // Verify Admin OrderDetailPage renders the complete blueprint, 5 photo names, Name & Notes cleanly!
    unmount()
    render(
      <MemoryRouter initialEntries={[`/admin/orders/${savedOrderId}`]}>
        <Routes>
          <Route path="/admin/orders/:id" element={<OrderDetailPage />} />
        </Routes>
      </MemoryRouter>,
    )

    const blueprint = await screen.findByTestId('admin-custom-magazine-blueprint')
    expect(within(blueprint).getByText(/Page 1 · Front Cover/i)).toBeInTheDocument()
    expect(within(blueprint).getByText('Admin Royal Cover')).toBeInTheDocument()
    expect(within(blueprint).getByText('Arian & Zara')).toBeInTheDocument()
    expect(within(blueprint).getByText(/Pages 2–3 · Connected 2-Page Spread/i)).toBeInTheDocument()
    expect(within(blueprint).getByText('Our favorite summer trip')).toBeInTheDocument()
    expect(within(blueprint).getByText(/trip-1\.jpg.*trip-5\.jpg/i)).toBeInTheDocument()
  })

  it('lets customers mix Admin Single Page templates (Pages 2 & 3) alongside Admin Connected 2-Page Spreads (Pages 4–5)', async () => {
    await magazineTemplatesApi.saveAll(SEED_ADMIN_TEMPLATES)

    const user = userEvent.setup()
    render(<MixMagazinePage />)

    await user.click(screen.getByRole('button', { name: /Page 2: Choose Single Page/i }))
    const singleDialog = screen.getByRole('dialog', { name: /Page template picker/i })
    await waitFor(() => {
      expect(within(singleDialog).getByText('Feature Photo Page')).toBeInTheDocument()
    })
    expect(within(singleDialog).queryByText('Feature Story Spread')).not.toBeInTheDocument()

    await user.click(within(singleDialog).getByText('Feature Photo Page'))
    expect(within(singleDialog).getByRole('heading', { name: /Choose Single Page \(Page 3\)/i })).toBeInTheDocument()
    await user.click(within(singleDialog).getByText('Letter & Note Page'))
    await user.click(within(singleDialog).getByRole('button', { name: 'Done' }))

    await user.click(screen.getByRole('button', { name: /Connected Spread 2 · Pages 4–5: Choose Connected Spread/i }))
    const spreadDialog = screen.getByRole('dialog', { name: /Page template picker/i })
    expect(within(spreadDialog).getByText('Feature Story Spread')).toBeInTheDocument()
    expect(within(spreadDialog).queryByText('Feature Photo Page')).not.toBeInTheDocument()
    await user.click(within(spreadDialog).getByText('Feature Story Spread'))
    await user.click(within(spreadDialog).getByRole('button', { name: 'Done' }))

    const pair23 = screen.getByTestId('connected-spread-2-3')
    expect(within(pair23).getByRole('button', { name: /Swap Page 2 and Page 3/i })).toBeInTheDocument()
    const pair45 = screen.getByTestId('connected-spread-4-5')
    expect(within(pair45).getByText(/2p Connected/i)).toBeInTheDocument()

    await user.click(within(pair23).getByRole('button', { name: /Swap Page 2 and Page 3/i }))
    await user.click(screen.getByRole('button', { name: /Quick fill sample/i }))
    await user.click(screen.getByRole('button', { name: /Preview Magazine/i }))

    expect(screen.getByText(/2 Single Pages/i)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Preview your Custom Magazine/i })).toBeInTheDocument()
  })
})
