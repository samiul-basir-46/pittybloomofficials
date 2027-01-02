import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MagazineTemplatesPage from './MagazineTemplatesPage'
import { magazineBuilderConfigApi, magazineTemplatesApi } from '../shared/services/contentService'

describe('Admin MagazineTemplatesPage — Complete Dynamic Template Management', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.spyOn(window, 'confirm').mockReturnValue(true)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('uploads categorized templates (Front, Connected Spread 2p, Other), configures Name/Notes fields, sorts, toggles Active/Inactive, edits, and deletes', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <MagazineTemplatesPage />
      </MemoryRouter>,
    )

    // Wait for initial load
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Magazine Templates' })).toBeInTheDocument()
    })

    // 1. Upload Front Cover Template with Name Field enabled & Notes disabled
    await user.click(screen.getByRole('button', { name: /Upload Template/i }))
    let dialog = screen.getByRole('dialog', { name: /Upload Magazine Template/i })

    // Validation check before entering name & image
    await user.click(within(dialog).getByRole('button', { name: /Upload Template/i }))
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/Enter a template name/i)

    await user.type(within(dialog).getByLabelText(/Template Name \*/i), 'Royal Rose Cover')
    await user.type(within(dialog).getByLabelText(/Template Artwork Image \*/i), '/images/royal-cover.jpg')
    await user.click(within(dialog).getByLabelText(/Enable Name Field/i))
    await user.type(within(dialog).getByLabelText(/Name Field Label/i), 'Cover Title Name')
    await user.click(within(dialog).getByRole('button', { name: /Upload Template/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(await screen.findByText('Royal Rose Cover')).toBeInTheDocument()
    expect(screen.getByText('Name ON')).toBeInTheDocument()

    // 2. Upload Connected Two-Page Spread Template (2p) with Notes Field enabled
    await user.click(screen.getByRole('button', { name: /Add to Connected Spread/i }))
    dialog = screen.getByRole('dialog', { name: /Upload Magazine Template/i })
    expect(within(dialog).getByText(/Two-Page Connected Spread \(2 Pages\)/i)).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText(/Template Name \*/i), 'Memory Timeline Spread')
    await user.type(within(dialog).getByLabelText(/Connected Two-Page Spread Artwork \*/i), '/images/timeline-spread.jpg')
    await user.click(within(dialog).getByLabelText(/Enable Notes Field/i))
    await user.click(within(dialog).getByRole('button', { name: /Upload Template/i }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(await screen.findByText('Memory Timeline Spread')).toBeInTheDocument()
    expect(screen.getByText('Notes ON')).toBeInTheDocument()

    // 3. Upload a second Front Cover and reorder it above the first
    await user.click(screen.getByRole('button', { name: /Add to Front Cover/i }))
    dialog = screen.getByRole('dialog', { name: /Upload Magazine Template/i })
    await user.type(within(dialog).getByLabelText(/Template Name \*/i), 'Minimal Editorial Cover')
    await user.type(within(dialog).getByLabelText(/Template Artwork Image \*/i), '/images/minimal-cover.jpg')
    await user.click(within(dialog).getByRole('button', { name: /Upload Template/i }))

    await waitFor(() => {
      expect(screen.getByText('Minimal Editorial Cover')).toBeInTheDocument()
    })

    await user.click(screen.getByRole('button', { name: 'Move Minimal Editorial Cover up' }))
    await waitFor(async () => {
      const stored = await magazineTemplatesApi.list()
      const fronts = stored.filter((t) => t.category === 'front_cover')
      expect(fronts[0].name).toBe('Minimal Editorial Cover')
      expect(fronts[1].name).toBe('Royal Rose Cover')
    })

    // 4. Toggle Active -> Inactive and verify status filter
    await user.click(screen.getByRole('button', { name: 'Set Minimal Editorial Cover inactive' }))
    await waitFor(async () => {
      const stored = await magazineTemplatesApi.list()
      expect(stored.find((t) => t.name === 'Minimal Editorial Cover')?.active).toBe(false)
    })

    await user.click(screen.getByRole('button', { name: /Inactive \(1\)/i }))
    expect(screen.getByText('Minimal Editorial Cover')).toBeInTheDocument()
    expect(screen.queryByText('Royal Rose Cover')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /All \(3\)/i }))

    // 5. Edit existing template
    await user.click(screen.getByRole('button', { name: 'Edit Royal Rose Cover' }))
    dialog = screen.getByRole('dialog', { name: /Edit Magazine Template/i })
    const nameInput = within(dialog).getByLabelText(/Template Name \*/i)
    await user.clear(nameInput)
    await user.type(nameInput, 'Royal Rose Cover Deluxe')
    await user.click(within(dialog).getByRole('button', { name: /Save Changes/i }))

    await waitFor(() => {
      expect(screen.getByText('Royal Rose Cover Deluxe')).toBeInTheDocument()
    })

    // 6. Upload Other Category template with custom name & Back Cover position
    await user.click(screen.getByRole('button', { name: /Add to Other Category/i }))
    dialog = screen.getByRole('dialog', { name: /Upload Magazine Template/i })
    await user.type(within(dialog).getByLabelText(/Custom Category Name \*/i), 'Dedication Endings')
    await user.selectOptions(within(dialog).getByLabelText(/Target Page Position \*/i), 'back')
    await user.type(within(dialog).getByLabelText(/Template Name \*/i), 'Signature Dedication Back')
    await user.type(within(dialog).getByLabelText(/Template Artwork Image \*/i), '/images/dedication-back.jpg')
    await user.click(within(dialog).getByRole('button', { name: /Upload Template/i }))

    await waitFor(() => {
      expect(screen.getByText('Signature Dedication Back')).toBeInTheDocument()
    })

    // 7. Toggle duplicate template reuse setting (Allowed -> Unique only)
    const dupToggle = screen.getByLabelText(/Allow same template in multiple sections/i)
    expect(dupToggle).toBeChecked()
    await user.click(dupToggle)
    await waitFor(async () => {
      const cfg = await magazineBuilderConfigApi.get()
      expect(cfg.allowDuplicateTemplates).toBe(false)
    })

    // 8. Delete template
    await user.click(screen.getByRole('button', { name: 'Delete Minimal Editorial Cover' }))
    await waitFor(() => {
      expect(screen.queryByText('Minimal Editorial Cover')).not.toBeInTheDocument()
    })
  })
})
