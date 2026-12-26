import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MixMagazinePage from './MixMagazinePage'

vi.mock('page-flip', () => ({
  PageFlip: vi.fn().mockImplementation(() => ({
    loadFromImages: vi.fn(),
    getUI: () => null,
    on: vi.fn(),
    flipPrev: vi.fn(),
    flipNext: vi.fn(),
    destroy: vi.fn(),
    getRender: () => null,
  })),
}))

describe('MixMagazinePage standalone builder', () => {
  beforeEach(() => {
    window.localStorage.clear()
    window.scrollTo = vi.fn()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('adjusts page count in steps of 4, updates price, and switches language between EN and BN', async () => {
    const user = userEvent.setup()
    render(<MixMagazinePage />)

    expect(screen.getByTestId('mix-page-count')).toHaveTextContent('12')
    expect(screen.getByTestId('mix-price')).toHaveTextContent('৳550')

    await user.click(screen.getByRole('button', { name: 'Increase pages' }))
    expect(screen.getByTestId('mix-page-count')).toHaveTextContent('16')
    expect(screen.getByTestId('mix-price')).toHaveTextContent('৳670')

    await user.click(screen.getByRole('button', { name: 'Increase pages' }))
    expect(screen.getByTestId('mix-page-count')).toHaveTextContent('20')
    expect(screen.getByTestId('mix-price')).toHaveTextContent('৳780')

    await user.click(screen.getByRole('button', { name: 'বাংলা' }))
    expect(screen.getByRole('heading', { name: 'মিক্স ম্যাগাজিন' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'English' }))
    expect(screen.getByRole('heading', { name: 'Mix Magazine' })).toBeInTheDocument()
  })

  it('opens filtered page picker, auto-advances inner pages, reorders slots, and completes full preview flow', async () => {
    const user = userEvent.setup()
    render(<MixMagazinePage />)

    // Empty continue warns user instead of advancing
    await user.click(screen.getByRole('button', { name: /Continue to photos/i }))
    expect(screen.getByRole('status')).toHaveTextContent(/Front cover is empty/i)

    // Pick Front cover (closes immediately)
    await user.click(screen.getByRole('button', { name: /Front cover: Choose front cover/i }))
    const dialog = screen.getByRole('dialog', { name: /Page template picker/i })
    expect(within(dialog).getByRole('heading', { name: /Choose the front cover/i })).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Love Story' }))
    const firstTemplate = within(dialog).getAllByRole('button').find((b) => b.textContent?.includes('Front cover'))
    expect(firstTemplate).toBeTruthy()
    await user.click(firstTemplate)
    expect(screen.queryByRole('dialog', { name: /Page template picker/i })).not.toBeInTheDocument()

    // Pick Page 2 -> auto-advances to Page 3 inside the sheet
    await user.click(screen.getByRole('button', { name: /Page 2: Choose page/i }))
    const innerDialog = screen.getByRole('dialog', { name: /Page template picker/i })
    expect(within(innerDialog).getByRole('heading', { name: /Choose page 2/i })).toBeInTheDocument()
    const firstInnerOption = within(innerDialog).getAllByRole('button').find((b) => b.textContent?.includes('p2'))
    await user.click(firstInnerOption)
    expect(within(innerDialog).getByRole('heading', { name: /Choose page 3/i })).toBeInTheDocument()
    await user.click(within(innerDialog).getByRole('button', { name: 'Done' }))

    // Quick fill remaining pages, reorder Page 2 -> Page 3, then continue to Step 2
    await user.click(screen.getByRole('button', { name: /Quick fill sample/i }))
    await user.click(screen.getByRole('button', { name: /Move Page 2 later/i }))
    await user.click(screen.getByRole('button', { name: /Continue to photos/i }))

    expect(screen.getByRole('heading', { name: /Add your photos & texts/i })).toBeInTheDocument()

    // Fill customer details and advance to Flipbook review -> Test order done
    await user.type(screen.getByLabelText(/Full name/i), 'Sadia')
    await user.type(screen.getByLabelText(/WhatsApp number/i), '01712345678')
    await user.click(screen.getByRole('button', { name: /Preview flipbook/i }))

    expect(screen.getByRole('heading', { name: /Preview your Mix Magazine/i })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Looks good — Submit order/i }))
    expect(screen.getByRole('heading', { name: /Test order ready/i })).toBeInTheDocument()
    expect(screen.getByText(/PB-MIX-/)).toBeInTheDocument()
  })
})
