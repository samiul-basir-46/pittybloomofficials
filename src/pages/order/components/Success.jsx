import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import InvoiceButton from '../../../shared/invoice/InvoiceButton'
import OrderConfirmationNotes from '../../../shared/ui/OrderConfirmationNotes'
import AdvancePaymentChoiceCard from '../../../shared/ui/AdvancePaymentChoiceCard'

// Shown only after the order has been saved.
export default function Success({ orderId, total, order }) {
  const orderRecord = order ?? { id: orderId, total, items: [{ kind: 'magazine' }] }
  return (
    <div role="status" className="mx-auto max-w-xl rounded-3xl border border-sand bg-white p-6 text-center shadow-sm sm:p-12">
      <span className="mx-auto grid size-20 place-items-center rounded-full bg-green-50 text-green-600">
        <CheckCircle2 size={40} />
      </span>
      <h1 className="mt-6 font-serif text-3xl sm:text-4xl">The order has been placed</h1>
      <p className="mt-3 text-ink/70">
        Order ID: <strong className="text-ink">{orderId}</strong>
      </p>
      <AdvancePaymentChoiceCard order={orderRecord} className="mt-6" />
      <OrderConfirmationNotes order={orderRecord} total={total} showAdvance showDraftNotice className="mt-5" />
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link to={`/account?order=${encodeURIComponent(orderId)}`} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:opacity-90">
          View in My Orders
        </Link>
        {order && <InvoiceButton order={order} className="justify-center" />}
      </div>
    </div>
  )
}
