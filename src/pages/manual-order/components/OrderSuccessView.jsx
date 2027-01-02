import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import Container from '../../../shared/ui/Container'
import InvoiceButton from '../../../shared/invoice/InvoiceButton'
import OrderConfirmationNotes from '../../../shared/ui/OrderConfirmationNotes'
import AdvancePaymentChoiceCard from '../../../shared/ui/AdvancePaymentChoiceCard'
import { formatPrice } from '../../../shared/utils/format'
import { hasMagazineItem } from '../../../shared/utils/orderCategory'
import { requiredAdvanceFor } from '../../../shared/utils/advancePayment'

export default function OrderSuccessView({ success }) {
  const needsAdvance = hasMagazineItem(success)
  const requiredAdvance = requiredAdvanceFor(success)

  return (
    <Container className="py-12 sm:py-20">
      <div className="mx-auto max-w-2xl rounded-3xl border border-sand bg-white p-6 text-center shadow-lg sm:p-10">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-green-50 text-green-700">
          <CheckCircle2 size={34} />
        </span>
        <p className="mt-5 text-xs font-semibold uppercase tracking-[.18em] text-brand">Order placed</p>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl">Thank you, {success.customer?.name}!</h1>
        <div className="mt-7 rounded-2xl bg-cream p-5 text-left">
          <div className="flex items-center justify-between gap-4 border-b border-sand pb-3">
            <span className="text-sm text-ink/60">Order number</span>
            <strong>{success.id}</strong>
          </div>
          <div className="mt-3 flex items-center justify-between gap-4">
            <span className="text-sm text-ink/60">Total</span>
            <strong className="text-xl text-brand">{formatPrice(success.total)}</strong>
          </div>
          {needsAdvance && (
            <div className="mt-2 flex items-center justify-between gap-4 text-sm">
              <span className="text-ink/60">Required 30% advance</span>
              <strong className="text-brand">{formatPrice(requiredAdvance)}</strong>
            </div>
          )}
          <p className="mt-2 text-xs leading-5 text-ink/55">
            Delivery: {success.delivery} · {success.deliveryInfo?.date}
          </p>
        </div>
        <AdvancePaymentChoiceCard order={success} className="mt-5" />
        <OrderConfirmationNotes order={success} total={success.total} showAdvance={needsAdvance} showDraftNotice className="mt-5" />
        <p className="mt-5 text-xs leading-5 text-ink/55">Please keep your order number to track your order anytime.</p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link to={`/track-order?id=${encodeURIComponent(success.id)}`} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:opacity-90">
            Track your order
          </Link>
          <InvoiceButton order={success} className="justify-center" />
          <Link to="/" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-sand px-5 text-sm font-medium text-brand transition hover:bg-cream">
            Visit homepage
          </Link>
        </div>
      </div>
    </Container>
  )
}
