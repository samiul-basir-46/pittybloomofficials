import { memo } from 'react'
import { ArrowRight, Ban, BookOpen, Check, ChevronDown, Plus, Sparkles, Trash2 } from 'lucide-react'
import SmartImage from '../../../shared/ui/SmartImage'
import { StockOutBadge } from '../../../shared/ui/StockOutNotice'
import { catalogThumbUrl } from '../../../shared/utils/imageUrl'
import { inputClass } from '../../../admin/classes'
import { priceLabel } from '../manualOrderConfig'

export const field = (label, value, onChange, { type = 'text', required = false, placeholder = '', error = '', className = '' } = {}) => (
  <label className={`block ${className}`}>
    <span className="mb-1.5 block text-sm font-medium text-ink">{label}{required && <span className="text-brand"> *</span>}</span>
    <input
      type={type}
      required={required}
      value={value ?? ''}
      placeholder={placeholder}
      enterKeyHint={type === 'date' ? undefined : 'done'}
      onKeyDown={type === 'date' ? undefined : (event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          event.currentTarget.blur()
        }
      }}
      onChange={(event) => onChange(event.target.value)}
      className={type === 'date' ? `${inputClass} block min-h-[44px] min-w-0 appearance-none` : inputClass}
    />
    {error && <span className="mt-1 block text-xs text-red-700">{error}</span>}
  </label>
)

export function SectionCard({ title, subtitle, children, className = '' }) {
  return <section className={`rounded-2xl border border-sand bg-white p-5 shadow-sm sm:p-7 ${className}`}>
    {(title || subtitle) && <div className="mb-5"><h2 className="font-serif text-2xl text-brand">{title}</h2>{subtitle && <p className="mt-1 text-sm leading-6 text-ink/60">{subtitle}</p>}</div>}
    {children}
  </section>
}

export function ProductSectionCard({ id, title, subtitle, expanded, onToggle, children }) {
  return <section id={`config-${id}`} className="scroll-mt-4 overflow-hidden rounded-2xl border border-sand bg-white shadow-sm">
    <button type="button" aria-expanded={expanded} onClick={onToggle} className="flex min-h-16 w-full items-center justify-between gap-3 px-4 py-4 text-left transition hover:bg-[#FFFEFC] sm:px-7">
      <span className="min-w-0"><span className="block font-serif text-xl text-brand sm:text-2xl">{title}</span><span className="mt-1 block text-xs leading-5 text-ink/60 sm:text-sm">{subtitle}</span>{!expanded && <span className="mt-1 block text-[11px] font-medium text-brand sm:hidden">Tap to customize</span>}</span>
      <ChevronDown size={19} className={`shrink-0 text-brand transition-transform ${expanded ? 'rotate-180' : ''}`} />
    </button>
    <div className={`border-t border-sand p-4 sm:p-7 ${expanded ? 'block' : 'hidden sm:block'}`}>{children}</div>
  </section>
}

export function ItemHeader({ title, onRemove, removable = true }) {
  return <div className="mb-5 flex items-center justify-between gap-3"><h3 className="font-semibold">{title}</h3>{removable && <button type="button" onClick={onRemove} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-ink/55 hover:bg-red-50 hover:text-red-700"><Trash2 size={14} /> Remove</button>}</div>
}

export const MagazineHeroCard = memo(function MagazineHeroCard({ title, active, stockOut = false, stockNote = '', startingPrice, image, formatSummary, onQuickStart, onToggle }) {
  return <section aria-label="Featured product: Magazine" className={`relative overflow-hidden rounded-2xl border p-3.5 transition-all duration-150 sm:rounded-3xl sm:p-5 ${stockOut ? 'border-red-200 bg-gradient-to-br from-white via-[#FFF9F9] to-red-50/40' : active ? 'border-brand bg-gradient-to-br from-[#FFFDFD] via-[#FBF4F6] to-[#F5E6EA] shadow-[0_10px_26px_rgba(81,46,48,0.12)] ring-1 ring-brand/15' : 'border-brand/25 bg-gradient-to-br from-white via-cream to-[#F6EAEE] shadow-[0_8px_22px_rgba(81,46,48,0.06)]'}`}>
    <div className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-x-3.5 gap-y-3 sm:grid-cols-[176px_minmax(0,1fr)] sm:gap-x-5 sm:gap-y-2.5">
      <div className="relative size-24 overflow-hidden rounded-xl border border-brand/10 bg-cream sm:row-span-2 sm:h-32 sm:w-44 sm:rounded-2xl">
        {image ? (
          <SmartImage src={image} alt={title} loading="eager" className={`size-full object-cover ${stockOut ? 'opacity-70 grayscale-[45%]' : ''}`} />
        ) : (
          <div className="grid size-full place-items-center bg-gradient-to-br from-[#FAF0F3] to-[#EBD6DC] text-brand">
            <BookOpen size={26} strokeWidth={1.7} />
          </div>
        )}
        {!stockOut && active && (
          <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-emerald-600 text-white shadow-sm sm:size-6">
            <Check size={12} strokeWidth={2.6} />
          </span>
        )}
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-white">
            <Sparkles size={10} /> Main product
          </span>
          {stockOut && <StockOutBadge compact />}
        </div>
        <h2 className="mt-1.5 font-serif text-xl leading-tight text-brand sm:text-3xl">{title}</h2>
        {stockOut ? (
          <p className="mt-1 text-xs font-medium text-red-700 sm:text-sm">{stockNote || 'Currently out of stock.'}</p>
        ) : (
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink/65 sm:text-sm">
            <span>From <strong className="text-brand">{Number.isFinite(startingPrice) ? priceLabel(startingPrice) : 'Price not set'}</strong></span>
            {formatSummary && <span className="text-ink/40">·</span>}
            {formatSummary && <span>{formatSummary}</span>}
          </p>
        )}
      </div>

      <div className="col-span-2 flex items-center gap-2 sm:col-span-1">
        {stockOut ? (
          <button
            type="button"
            disabled
            className="inline-flex min-h-11 flex-1 cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 opacity-85 sm:flex-none sm:px-5"
          >
            <Ban size={15} />
            <span>Currently Stock Out</span>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onQuickStart}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark active:scale-[0.99] sm:flex-none sm:px-5"
            >
              <span>{active ? 'Customize Magazine' : 'Order Magazine'}</span>
              <ArrowRight size={16} />
            </button>
            <button
              type="button"
              data-product-id="magazines"
              aria-pressed={active}
              aria-label={active ? `${title} selected — tap to remove` : `${title} — select with other gifts`}
              onClick={onToggle}
              className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-1 rounded-xl border px-3.5 text-xs font-semibold transition sm:px-4 sm:text-sm ${active ? 'border-brand bg-white text-brand' : 'border-brand/25 bg-white/90 text-brand hover:border-brand hover:bg-white'}`}
            >
              {active ? <Check size={14} /> : <Plus size={14} />}
              <span>{active ? 'Added' : 'Add'}</span>
            </button>
          </>
        )}
      </div>
    </div>
  </section>
})

export const ProductChoiceCard = memo(function ProductChoiceCard({ id, title, description, Icon, tint, active, stockOut = false, startingPrice, image }) {
  return <button data-product-id={id} type="button" disabled={stockOut} aria-disabled={stockOut} aria-pressed={!stockOut && active} className={`group relative flex h-auto w-full flex-col items-stretch self-start overflow-hidden rounded-2xl border text-left ${stockOut ? 'cursor-not-allowed border-red-200/80 bg-white/80 opacity-80' : active ? 'border-brand bg-[#FFFAF8] ring-1 ring-brand/15' : 'border-sand bg-white sm:hover:border-brand/35'} transition-[border-color,background-color,box-shadow] duration-150 ${stockOut ? '' : 'sm:hover:-translate-y-0.5 sm:hover:shadow-md'}`}>
    <span className="relative block h-24 w-full shrink-0 overflow-hidden bg-cream sm:h-36">
      {image ? <SmartImage src={catalogThumbUrl(image)} alt="" loading="eager" className={`size-full object-cover ${stockOut ? 'opacity-65 grayscale-[50%]' : 'sm:transition-transform sm:duration-300 sm:group-hover:scale-[1.03]'}`} /> : <span className={`grid h-full place-items-center ${tint} text-brand ${stockOut ? 'opacity-65 grayscale' : ''}`}><Icon size={26} strokeWidth={1.7} /></span>}
      {stockOut ? (
        <StockOutBadge compact className="absolute left-2 top-2" />
      ) : (
        <span className={`absolute right-2 top-2 grid size-6 place-items-center rounded-full shadow-sm sm:right-2.5 sm:top-2.5 sm:size-7 ${active ? 'bg-brand text-white' : 'border border-sand/80 bg-white/95 text-transparent'}`}><Check size={12} /></span>
      )}
    </span>
    <span className="block min-w-0 p-2.5 sm:p-3.5"><span className="block line-clamp-1 text-xs font-semibold leading-5 sm:text-sm">{title}</span>
      {description && <span className="mt-1 block min-h-8 line-clamp-2 text-[10px] leading-4 text-ink/55 sm:text-xs">{description}</span>}
      {stockOut ? (
        <span className="mt-0.5 block text-[11px] font-semibold leading-4 text-red-700 sm:text-xs">Stock Out</span>
      ) : (
        <span className="mt-0.5 block text-[11px] leading-4 text-ink/55 sm:text-xs">From <strong className="text-xs text-brand sm:text-sm">{Number.isFinite(startingPrice) ? priceLabel(startingPrice) : 'Price not set'}</strong></span>
      )}
    </span>
  </button>
})
