import { Check, Globe } from 'lucide-react'

export default function MixHeader({ step, stepIndex, stageLabels, copy, onToggleLang }) {
  return (
    <header className="sticky top-0 z-30 border-b border-sand/90 bg-white/92 backdrop-blur-md">
      <div className="mx-auto flex h-15 max-w-[1220px] items-center justify-between gap-3 px-3 sm:h-[68px] sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand font-serif text-sm font-bold text-white shadow-xs">
            PB
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate font-serif text-base font-bold tracking-tight text-brand sm:text-lg">
              PittyBloom
            </p>
            <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-ink/50">
              {copy.brandSub}
            </p>
          </div>
        </div>

        <nav aria-label="Builder steps" className="hidden items-center gap-1.5 rounded-full border border-sand bg-cream/80 p-1 md:flex">
          {stageLabels.map((label, idx) => {
            const isCurrent = step !== 'done' && idx === stepIndex
            const isCompleted = step === 'done' || idx < stepIndex
            return (
              <div
                key={label}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  isCurrent
                    ? 'bg-brand text-white shadow-xs'
                    : isCompleted
                      ? 'bg-white text-brand ring-1 ring-brand/15'
                      : 'text-ink/45'
                }`}
              >
                <span
                  className={`grid size-4 place-items-center rounded-full text-[10px] font-bold ${
                    isCurrent
                      ? 'bg-white/20 text-white'
                      : isCompleted
                        ? 'bg-emerald-600 text-white'
                        : 'bg-sand text-ink/55'
                  }`}
                >
                  {isCompleted ? <Check size={10} strokeWidth={3} /> : idx + 1}
                </span>
                <span>{label}</span>
              </div>
            )
          })}
        </nav>

        <button
          type="button"
          onClick={onToggleLang}
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-sand bg-cream px-3.5 text-xs font-semibold text-brand transition hover:border-brand hover:bg-white"
        >
          <Globe size={13} aria-hidden="true" />
          <span>{copy.langSwitch}</span>
        </button>
      </div>

      <div className="border-t border-sand/60 bg-cream/70 px-3 py-1.5 md:hidden">
        <div className="mx-auto grid max-w-[1220px] grid-cols-3 gap-1.5">
          {stageLabels.map((label, idx) => {
            const isCurrent = step !== 'done' && idx === stepIndex
            const isCompleted = step === 'done' || idx < stepIndex
            return (
              <div
                key={label}
                className={`flex items-center justify-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold ${
                  isCurrent
                    ? 'bg-brand text-white'
                    : isCompleted
                      ? 'bg-white text-brand ring-1 ring-brand/15'
                      : 'text-ink/45'
                }`}
              >
                <span>{idx + 1}.</span>
                <span className="truncate">{label}</span>
              </div>
            )
          })}
        </div>
      </div>
    </header>
  )
}
