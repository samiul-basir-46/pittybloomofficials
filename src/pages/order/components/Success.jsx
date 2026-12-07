import { CheckCircle2 } from 'lucide-react'
import InvoiceButton from '../../../shared/invoice/InvoiceButton'
import { formatPrice } from '../../../shared/utils/format'

// Shown only after the order has been saved. Nothing else is on this screen on purpose.
export default function Success({ orderId, total, order }) {
  const advanceAmount = Math.ceil((Number(total) || 0) * 0.3)
  return (
    <div role="status" className="mx-auto max-w-xl rounded-3xl border border-sand bg-white p-8 text-center shadow-sm sm:p-12">
      <span className="mx-auto grid size-20 place-items-center rounded-full bg-green-50 text-green-600">
        <CheckCircle2 size={40} />
      </span>
      <h1 className="mt-6 font-serif text-3xl sm:text-4xl">The order has been placed</h1>
      <p className="mt-3 text-ink/70">
        Order ID: <strong className="text-ink">{orderId}</strong>
      </p>
      <div className="mt-6 rounded-2xl border border-brand/20 bg-[#FFFAF8] p-5 text-left">
        <p className="text-sm font-semibold text-brand">After reviewing your design draft</p>
        <p className="mt-1 text-sm leading-6 text-ink/70">After we share your design draft, please pay <strong>{formatPrice(advanceAmount)}</strong> (30% of your total) to proceed with your order. Our team will send the payment details using the contact information you provided.</p>
      </div>
      {order && <InvoiceButton order={order} className="mt-6 justify-center" />}
    </div>
  )
}
