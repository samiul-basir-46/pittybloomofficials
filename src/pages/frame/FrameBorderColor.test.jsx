import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { borderColorsForFrameSize, findFrameBorderColor, parseFrameBorderColors } from '../../shared/utils/frameSizeMapping'
import { formatFrameSummaryPart, frameBorderColorOf, productsText } from '../../admin/orderSummary'
import BorderColorsField from '../../admin/BorderColorsField'
import FrameDetailPage from './FrameDetailPage'
import FrameOrderPage from './FrameOrderPage'
import { photoStore } from '../order/lib/photoStore'

const mocks = vi.hoisted(() => ({
  frameCatalog: { id: 'frame', name: 'Frame', options: 'Small (6×8 in) | 699\nMedium (8×10 in) | 999' },
  framesById: {
    'frame-wooden': {
      id: 'frame-wooden',
      title: 'Medium (8×10 in) Wooden Frame',
      price: 999,
      status: 'Available',
      image: 'https://img.test/frame-wood.jpg',
      borderColors: [
        { id: 'black', name: 'Black', hex: '#1C1917' },
        { id: 'wood-brown', name: 'Wood Brown', hex: '#7A4E2D' },
      ],
      designs: [{ id: 'd1', name: 'Classic Floral', image: 'https://img.test/design.jpg' }],
    },
    'frame-acrylic': {
      id: 'frame-acrylic',
      title: 'Small (6×8 in) Acrylic Frame',
      price: 699,
      status: 'Available',
      image: 'https://img.test/frame-acrylic.jpg',
      borderColors: [
        { id: 'gold', name: 'Gold', hex: '#C9A24B' },
        { id: 'white', name: 'White', hex: '#FFFFFF' },
      ],
      designs: [{ id: 'd2', name: 'Minimal Clear', image: 'https://img.test/design2.jpg' }],
    },
    'frame-plain': {
      id: 'frame-plain',
      title: 'Large (12×16 in) Borderless Frame',
      price: 1499,
      status: 'Available',
      image: 'https://img.test/frame-plain.jpg',
      borderColors: [],
      designs: [{ id: 'd3', name: 'Full Print', image: 'https://img.test/design3.jpg' }],
    },
  },
  ordersSave: vi.fn(),
  addToCart: vi.fn(),
}))

vi.mock('../../shared/services/contentService', () => ({
  getFrameProduct: vi.fn(async (id) => mocks.framesById[id] ?? null),
  getFrameProducts: vi.fn(async () => Object.values(mocks.framesById)),
  getProduct: vi.fn(async () => mocks.frameCatalog),
  getOrderSettings: vi.fn(async () => ({ insideDhakaCharge: 70, outsideDhakaCharge: 120 })),
  getProductStock: vi.fn(async () => ({})),
  ordersApi: {
    save: (...args) => mocks.ordersSave(...args),
    mine: vi.fn(async () => []),
  },
}))

vi.mock('../../shared/context/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}))

vi.mock('../../shared/context/CartContext', () => ({
  useCart: () => ({ add: (...args) => mocks.addToCart(...args) }),
}))

vi.mock('../../shared/hooks/useProductStock', () => ({
  default: () => ({ loading: false, isStockOut: () => false, noteFor: () => '' }),
}))

vi.mock('../../shared/hooks/useDeliveryCharges', () => ({
  default: () => ({ insideDhakaCharge: 70, outsideDhakaCharge: 120 }),
}))

vi.mock('../../shared/hooks/useDeliveryPhoneAutofill', () => ({
  default: () => ({ tryAutofill: vi.fn() }),
}))

describe('per-frame border color utilities & summary', () => {
  it('parses, deduplicates, looks up, and resolves border colors per frame', () => {
    const colors = parseFrameBorderColors([
      { id: 'black', name: 'Black', hex: '#1C1917' },
      { name: 'Wood Brown', hex: 'not-a-hex' },
      { name: 'black', hex: '#000000' },
      'Gold',
    ])
    expect(colors).toEqual([
      { id: 'black', name: 'Black', hex: '#1C1917' },
      { id: 'wood-brown', name: 'Wood Brown', hex: '#2A2824' },
      { id: 'gold', name: 'Gold', hex: '#2A2824' },
    ])
    expect(findFrameBorderColor(colors, 'wood-brown')?.name).toBe('Wood Brown')
    expect(findFrameBorderColor(colors, 'GOLD')?.id).toBe('gold')
    expect(findFrameBorderColor(colors, 'missing')).toBeNull()

    const frames = Object.values(mocks.framesById)
    const options = [
      { id: 'Small (6×8 in)', label: 'Small (6×8 in)', price: 699 },
      { id: 'Medium (8×10 in)', label: 'Medium (8×10 in)', price: 999 },
      { id: 'Large (12×16 in)', label: 'Large (12×16 in)', price: 1499 },
    ]
    expect(borderColorsForFrameSize(frames, 'Medium (8×10 in)', options).map((c) => c.name)).toEqual(['Black', 'Wood Brown'])
    expect(borderColorsForFrameSize(frames, 'Small (6×8 in)', options).map((c) => c.name)).toEqual(['Gold', 'White'])
    expect(borderColorsForFrameSize(frames, 'Large (12×16 in)', options)).toEqual([])
    expect(borderColorsForFrameSize(frames, 'Small (6×8 in)', options, { frameId: 'frame-wooden' }).map((c) => c.name)).toEqual(['Black', 'Wood Brown'])
  })

  it('formats production summary with border color only when present', () => {
    expect(formatFrameSummaryPart('Medium (8×10 in)', 2)).toBe('Frame · Medium (8×10 in) (2pcs)')
    expect(formatFrameSummaryPart('Medium (8×10 in)', 2, 'Frame', 'Black')).toBe('Frame · Medium (8×10 in) · Black (2pcs)')
    expect(frameBorderColorOf({ meta: { borderColor: 'Gold' } })).toBe('Gold')
    expect(frameBorderColorOf({ details: [{ label: 'Border color', value: 'White' }] })).toBe('White')
    expect(
      productsText({
        items: [
          { kind: 'frame', name: 'Frame', qty: 1, meta: { frameSize: 'Small (6×8 in)', borderColor: 'Black' } },
          { kind: 'frame', name: 'Frame', qty: 2, meta: { frameSize: 'Small (6×8 in)', borderColor: 'White' } },
        ],
      }),
    ).toBe('Frame · Small (6×8 in) · Black (1pc) + Frame · Small (6×8 in) · White (2pcs)')
  })
})

describe('BorderColorsField (per-frame Admin editor)', () => {
  it('adds preset and custom border colors and removes them cleanly', async () => {
    function Harness() {
      const [colors, setColors] = useState([])
      return (
        <div>
          <BorderColorsField value={colors} onChange={setColors} />
          <output data-testid="count">{colors.length}</output>
          <output data-testid="names">{colors.map((c) => c.name).join(',')}</output>
        </div>
      )
    }

    const user = userEvent.setup()
    render(<Harness />)

    await user.click(screen.getByRole('button', { name: /\+ Black/i }))
    await user.click(screen.getByRole('button', { name: /Add border color/i }))
    await user.type(screen.getByLabelText('Border color name 2'), 'Maroon')

    expect(screen.getByTestId('count')).toHaveTextContent('2')
    expect(screen.getByTestId('names')).toHaveTextContent('Black,Maroon')

    await user.click(screen.getByRole('button', { name: /Remove Black/i }))
    expect(screen.getByTestId('names')).toHaveTextContent('Maroon')
  })
})

describe('Per-frame border color on FrameDetailPage & FrameOrderPage', () => {
  beforeEach(() => {
    photoStore.clearAll?.()
    vi.spyOn(photoStore, 'flush').mockResolvedValue(undefined)
    mocks.ordersSave.mockResolvedValue({ id: 'PB-TEST-1' })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
  })

  it('shows each frame its own border colors on detail page and requires that frame color on order page', async () => {
    const user = userEvent.setup()

    const { unmount: unmountDetail } = render(
      <MemoryRouter initialEntries={['/frame/frame-acrylic']}>
        <Routes>
          <Route path="/frame/:id" element={<FrameDetailPage />} />
        </Routes>
      </MemoryRouter>,
    )
    expect(await screen.findByText(/Available border colors/i)).toBeInTheDocument()
    expect(screen.getByText('Gold')).toBeInTheDocument()
    expect(screen.getByText('White')).toBeInTheDocument()
    expect(screen.queryByText('Wood Brown')).not.toBeInTheDocument()
    unmountDetail()

    const { container } = render(
      <MemoryRouter initialEntries={['/frame/order?frame=frame-wooden&mode=cart']}>
        <FrameOrderPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/Choose border color/i)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Black' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Wood Brown' })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Gold' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: /Classic Floral/i }))
    const fileInput = container.querySelector('input[type="file"]')
    await user.upload(fileInput, new File(['abc'], 'portrait.jpg', { type: 'image/jpeg' }))

    await user.click(screen.getByRole('button', { name: /Add to cart/i }))
    expect(await screen.findByText(/Choose a border color for this frame/i)).toBeInTheDocument()
    expect(mocks.addToCart).not.toHaveBeenCalled()

    await user.click(screen.getByRole('radio', { name: /Wood Brown/i }))
    await user.click(screen.getByRole('button', { name: /Add to cart/i }))

    await waitFor(() => expect(mocks.addToCart).toHaveBeenCalledTimes(1))
    const addedItem = mocks.addToCart.mock.calls[0][0]
    expect(addedItem.optionLabel).toContain('Wood Brown border')
    expect(addedItem.meta.borderColor).toBe('Wood Brown')
    expect(addedItem.meta.borderColorId).toBe('wood-brown')
    expect(addedItem.meta.borderColorHex).toBe('#7A4E2D')
    expect(addedItem.details).toEqual(expect.arrayContaining([{ label: 'Border color', value: 'Wood Brown' }]))
  })

  it('hides border color selection for a frame that has no border colors configured', async () => {
    render(
      <MemoryRouter initialEntries={['/frame/order?frame=frame-plain']}>
        <FrameOrderPage />
      </MemoryRouter>,
    )

    expect(await screen.findByText(/Choose one design for this frame/i)).toBeInTheDocument()
    expect(screen.queryByText(/Choose border color/i)).not.toBeInTheDocument()
  })
})
