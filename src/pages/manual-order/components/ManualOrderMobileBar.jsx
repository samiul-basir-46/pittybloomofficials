import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react'
import Button from '../../../shared/ui/Button'
import { formatPrice } from '../../../shared/utils/format'

export default function ManualOrderMobileBar({
  step,
  selectedStep0Cards,
  magazineCard,
  productSubtotal,
  total,
  submitting,
  onStartMagazine,
  onBack,
  onAdvance,
  onSubmit,
}) {
  return (
    <div data-mobile-sticky-bar="true" className="fixed inset-x-0 bottom-0 z-40 border-t border-sand bg-white/95 px-4 pb-[calc(env(safe-area-inset-bottom)+.65rem)] pt-2.5 shadow-[0_-8px_24px_rgba(52,43,41,.08)] sm:hidden">
      <div className="mx-auto max-w-6xl">
        {step === 0 ? (
          <>
            {selectedStep0Cards.length > 0 && (
              <div className="mb-2 flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-ink/65">{selectedStep0Cards.length} selected</span>
                <span className="max-w-[65%] truncate text-xs font-semibold text-brand">{selectedStep0Cards.map((card) => card.title).join(', ')}</span>
              </div>
            )}
            <div className="flex gap-2">
              {selectedStep0Cards.length === 0 && magazineCard ? (
                <Button onClick={onStartMagazine} disabled={submitting} className="min-h-11 flex-1 gap-2 text-sm">Start Magazine Order <ArrowRight size={16} /></Button>
              ) : (
                <Button onClick={onAdvance} disabled={submitting} className="min-h-11 flex-1 gap-2 text-sm">{selectedStep0Cards.length > 0 ? `Continue (${selectedStep0Cards.length})` : 'Continue'} <ArrowRight size={16} /></Button>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="text-xs text-ink/60">{step < 2 ? 'Product subtotal' : step === 4 ? 'Grand total' : 'Estimated total'}</span>
              <strong className="text-sm text-brand">{formatPrice(step < 2 ? productSubtotal : total)}</strong>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={onBack} disabled={submitting} aria-label="Go back" className="min-h-11 shrink-0 gap-1.5 px-3"><ArrowLeft size={16} /><span>Back</span></Button>
              <Button onClick={step === 4 ? onSubmit : onAdvance} disabled={submitting} className="min-h-11 flex-1 gap-2 text-xs leading-tight sm:text-base">
                {step === 1 ? 'Continue to delivery' : step === 2 ? 'Continue to your information' : step === 3 ? 'Review order' : submitting ? 'Sending order…' : 'Place order'}
                {step === 4 ? <Sparkles size={16} /> : <ArrowRight size={16} />}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
