import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import SmartImage from './SmartImage'
import {
  BestSellingSkeleton,
  FaqSkeleton,
  MoreProductsSkeleton,
  OrderFormSkeleton,
  ProductDetailSkeleton,
  ProductGridSkeleton,
} from './Skeletons'
import BestSelling from '../../pages/home/components/BestSelling'
import MoreProducts from '../../pages/home/components/MoreProducts'
import { SITE } from '../config/site'

vi.mock('../context/SettingsContext', () => ({
  useSettings: () => ({ settings: SITE, loading: false }),
}))

vi.mock('../hooks/useProductStock', () => ({
  default: () => ({ loading: false, isStockOut: () => false, noteFor: () => '' }),
}))

describe('SmartImage shimmer & fade-in behavior', () => {
  it('shows shimmer while loading and removes shimmer once image loads', () => {
    const { container } = render(<SmartImage src="https://img.test/product.jpg" alt="Custom Frame" />)

    expect(container.querySelector('[data-shimmer="true"]')).toBeInTheDocument()
    const img = screen.getByAltText('Custom Frame')
    expect(img.parentElement).toHaveClass('opacity-0')

    fireEvent.load(img)
    expect(container.querySelector('[data-shimmer="true"]')).not.toBeInTheDocument()
    expect(img.parentElement).toHaveClass('opacity-100')
  })

  it('uses dark brand shimmer variant when dark prop is set', () => {
    const { container } = render(<SmartImage src="https://img.test/hero.jpg" alt="Hero" dark />)
    const shimmer = container.querySelector('[data-shimmer="true"]')
    expect(shimmer).toBeInTheDocument()
    expect(shimmer).toHaveClass('shimmer-surface-brand')
  })
})

describe('Homepage & storefront shimmer skeletons', () => {
  it('renders MoreProducts and BestSelling shimmer skeletons while loading and real cards when loaded', () => {
    const { container, rerender } = render(
      <MemoryRouter>
        <BestSelling items={[]} loading />
        <MoreProducts items={[]} loading />
      </MemoryRouter>,
    )

    expect(screen.getByRole('status', { name: /Loading best selling products/i })).toBeInTheDocument()
    expect(screen.getByRole('status', { name: /Loading products/i })).toBeInTheDocument()
    expect(container.querySelectorAll('[data-shimmer="true"]').length).toBeGreaterThanOrEqual(12)

    rerender(
      <MemoryRouter>
        <BestSelling items={[{ id: 'mag-1', name: 'Birthday Magazine', image: '/mag.jpg', to: '/magazines' }]} loading={false} />
        <MoreProducts items={[{ id: 'frame', name: 'Frame', image: '/frame.jpg', to: '/frame' }]} loading={false} />
      </MemoryRouter>,
    )

    expect(screen.queryByRole('status', { name: /Loading best selling products/i })).not.toBeInTheDocument()
    expect(screen.getByText('Birthday Magazine')).toBeInTheDocument()
    expect(screen.getByText('Frame')).toBeInTheDocument()
  })

  it('renders accessible skeleton layouts for catalog, detail, order form, and FAQ pages', () => {
    const { container } = render(
      <div>
        <ProductGridSkeleton count={4} showFilters />
        <ProductDetailSkeleton variant="card" />
        <OrderFormSkeleton />
        <FaqSkeleton count={3} />
      </div>,
    )

    expect(screen.getAllByRole('status')).toHaveLength(4)
    expect(container.querySelectorAll('[data-shimmer="true"]').length).toBeGreaterThan(25)
  })
})
