import { CheckCircle2 } from 'lucide-react'
import { longDate } from '../../order/lib/pricing'

export default function MixOrderConfirmation({
  lang,
  copy,
  orderId,
  customer,
  pageCount,
  uploadedPhotosCount,
  confirmedOrder,
  grandTotal,
  showWaPreview,
  whatsappSummaryText,
  onToggleWaPreview,
  onStartAnother,
}) {
  return (
    <div className="mx-auto max-w-xl rounded-3xl border border-sand bg-white p-6 text-center shadow-[0_18px_50px_-24px_rgba(81,46,48,0.28)] sm:p-10">
      <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
        <CheckCircle2 size={34} />
      </span>
      <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.18em] text-brand/65">
        PittyBloom Studio
      </p>
      <h1 className="mt-1.5 font-serif text-3xl font-semibold text-brand sm:text-4xl">
        {lang === 'bn' ? 'অর্ডার সফলভাবে কনফার্ম হয়েছে!' : 'Order Confirmed!'}
      </h1>
      <p className="mt-2 text-sm leading-6 text-ink/65">
        {lang === 'bn'
          ? 'আপনার কাস্টম ম্যাগাজিনের সব টেমপ্লেট, পেজ পজিশন, ছবি, ডেলিভারি তারিখ, নাম ও নোট অ্যাডমিন প্যানেলে সংরক্ষিত হয়েছে।'
          : 'All selected templates, page positions, photos, delivery date, names, and notes have been saved with your order.'}
      </p>

      <div className="mt-6 rounded-2xl border border-sand bg-gradient-to-b from-cream to-white p-4 text-left text-sm sm:p-5">
        <div className="flex items-center justify-between border-b border-sand pb-3">
          <span className="text-xs font-medium text-ink/60">{copy.orderIdLabel}</span>
          <strong
            data-testid="confirmed-order-id"
            className="rounded-lg bg-white px-2.5 py-1 font-mono text-xs text-brand ring-1 ring-sand sm:text-sm"
          >
            {orderId}
          </strong>
        </div>
        {customer.deliveryDate && (
          <div className="mt-3 flex items-center justify-between text-xs">
            <span className="text-ink/60">{lang === 'bn' ? 'ডেলিভারি তারিখ' : 'Delivery date'}</span>
            <strong className="text-ink">{longDate(customer.deliveryDate)}</strong>
          </div>
        )}
        <div className="mt-3 flex items-center justify-between">
          <span className="text-xs text-ink/65">
            {pageCount} pages · {uploadedPhotosCount} photo{uploadedPhotosCount === 1 ? '' : 's'} ·{' '}
            {customer.area === 'outside' ? 'Outside Dhaka' : 'Inside Dhaka'}
          </span>
          <strong className="font-serif text-2xl text-brand">৳{confirmedOrder?.total ?? grandTotal}</strong>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-2.5">
        {orderId && (
          <a
            href={`/track-order/${encodeURIComponent(orderId)}`}
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark"
          >
            {lang === 'bn' ? 'অর্ডার ট্র্যাক করুন' : 'Track Your Order'}
          </a>
        )}
        <button
          type="button"
          onClick={onToggleWaPreview}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-brand/30 bg-cream px-5 text-sm font-semibold text-brand transition hover:bg-sand/60"
        >
          {copy.sendWhatsapp}
        </button>
        {showWaPreview && (
          <pre className="whitespace-pre-wrap rounded-2xl border border-sand bg-cream p-4 text-left text-xs leading-5 text-ink/80">
            {whatsappSummaryText}
          </pre>
        )}
        <button
          type="button"
          onClick={onStartAnother}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-full border border-sand bg-white px-4 text-xs font-semibold text-ink/80 transition hover:border-brand hover:text-brand"
        >
          {copy.startAnother}
        </button>
      </div>
    </div>
  )
}
