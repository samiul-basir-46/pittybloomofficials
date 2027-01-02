import { Link } from 'react-router-dom'
import { AlertTriangle, Ban } from 'lucide-react'
import Container from './Container'
import Button from './Button'
import { DEFAULT_STOCK_OUT_NOTE } from '../utils/productStock'

export function StockOutBadge({ className = '', compact = false, label = 'Out of Stock' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-red-600 font-bold uppercase tracking-wider text-white shadow-sm ${
        compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
      } ${className}`}
    >
      <Ban size={compact ? 10 : 12} aria-hidden="true" />
      {label}
    </span>
  )
}

export function StockOutBanner({ title = 'Currently Out of Stock', note = '', className = '' }) {
  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3.5 text-left text-red-900 ${className}`}
    >
      <AlertTriangle size={18} className="mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-bold text-red-800">{title}</p>
        <p className="mt-0.5 text-xs leading-5 text-red-800/85 sm:text-sm">
          {note || DEFAULT_STOCK_OUT_NOTE}
        </p>
      </div>
    </div>
  )
}

export function StockOutOrderBlock({ productName = 'This product', note = '', backTo = '/', backLabel = 'Explore available products' }) {
  return (
    <Container className="py-16 sm:py-24">
      <div className="mx-auto max-w-lg rounded-3xl border border-red-200 bg-white p-6 text-center shadow-sm sm:p-10">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-red-50 text-red-600">
          <Ban size={30} aria-hidden="true" />
        </span>
        <div className="mt-4">
          <StockOutBadge />
        </div>
        <h1 className="mt-3 font-serif text-3xl text-ink sm:text-4xl">{productName} is currently out of stock</h1>
        <p className="mt-3 text-sm leading-6 text-ink/65">{note || DEFAULT_STOCK_OUT_NOTE}</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Button as={Link} to={backTo}>{backLabel}</Button>
          <Button as={Link} to="/" variant="outline">Back to Home</Button>
        </div>
      </div>
    </Container>
  )
}
