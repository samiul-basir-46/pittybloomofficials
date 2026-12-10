import { CalendarClock, Info } from 'lucide-react'
import { formatPrice } from '../utils/format'
import { calculateAdvanceAmount } from '../utils/advancePayment'

// Shared post-order confirmation notice used on both Guest (/order-form) and Website (signed-in)
// order success screens so customers know their order is already confirmed, no immediate
// confirmation message is sent, when the design draft arrives, and when the 30% advance applies.
export default function OrderConfirmationNotes({ order, total, showAdvance = false, showDraftNotice = true, className = '' }) {
  const amount = Number(total ?? order?.total) || 0
  const advanceAmount = calculateAdvanceAmount(amount)

  return (
    <div className={`space-y-3 text-left ${className}`}>
      <div className="rounded-2xl border border-sand bg-cream/80 p-4 sm:p-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-ink">
          <Info size={16} className="shrink-0 text-brand" />
          What happens next
        </p>
        <ul className="mt-2.5 space-y-2 text-sm leading-6 text-ink/75">
          <li>
            <strong>Your order has been placed and confirmed.</strong> You will <strong>not</strong> receive a separate confirmation message after placing your order.
          </li>
          {showDraftNotice ? (
            <li className="flex items-start gap-2">
              <CalendarClock size={16} className="mt-1 shrink-0 text-brand" />
              <span>
                We will share your <strong>design draft 2–3 days before your delivery date</strong> using the contact information you provided.
              </span>
            </li>
          ) : (
            <li>
              No further action is needed right now. Our team will reach out only if we need any clarification or when your parcel is ready for delivery.
            </li>
          )}
        </ul>
      </div>

      {showAdvance && (
        <div className="rounded-2xl border border-brand/20 bg-[#FFFAF8] p-4 sm:p-5">
          <p className="text-sm font-semibold text-brand">30% advance after reviewing your design draft</p>
          <p className="mt-1 text-sm leading-6 text-ink/75">
            Once we share your design draft (2–3 days before your delivery date), please pay <strong>{formatPrice(advanceAmount)}</strong> (30% of your total) to proceed with your order. Our team will send the payment details using the contact information you provided.
          </p>
        </div>
      )}
    </div>
  )
}
