import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import OrderConfirmationNotes from '../OrderConfirmationNotes'

describe('OrderConfirmationNotes', () => {
  it('shows no-confirmation-message, 2-3 days draft timeline, and 30% advance for magazine orders', () => {
    const { container } = render(<OrderConfirmationNotes total={1000} showAdvance showDraftNotice />)
    expect(container.textContent).toMatch(/your order has been placed and confirmed/i)
    expect(container.textContent).toMatch(/will not receive a separate confirmation message/i)
    expect(container.textContent).toMatch(/design draft 2–3 days before your delivery date/i)
    expect(screen.getByText(/30% advance after reviewing your design draft/i)).toBeInTheDocument()
    expect(screen.getByText('৳300')).toBeInTheDocument()
  })

  it('hides the 30% advance box when not applicable', () => {
    render(<OrderConfirmationNotes total={500} showAdvance={false} showDraftNotice />)
    expect(screen.getByText(/design draft 2–3 days before your delivery date/i)).toBeInTheDocument()
    expect(screen.queryByText(/30% advance/i)).not.toBeInTheDocument()
  })
})
