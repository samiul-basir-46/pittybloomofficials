import { useState } from 'react'
import { formatPrice } from '../../../shared/utils/format'

// Pick A4 or A5 first, then the number of pages. Only sizes that have a price are listed.
export default function SizeSelector({ sizes, formats, value, onChange }) {
  const active = sizes.find((s) => s.id === value) ?? sizes[0]
  const available = formats.filter((f) => sizes.some((s) => s.format === f.id))
  const [format, setFormat] = useState(active.format)
  const [previewOpen, setPreviewOpen] = useState(false)
  const shown = sizes.filter((s) => s.format === format)

  const chooseFormat = (id) => {
    setFormat(id)
    // Keep the same page count when the other size has it, otherwise its first option
    const next = sizes.find((s) => s.format === id && s.pages === active.pages) ?? sizes.find((s) => s.format === id)
    if (next) onChange(next.id)
  }

  return (
    <div>
      {available.length > 1 && (
        <div role="radiogroup" aria-label="Magazine size" className="mx-auto mb-3 grid max-w-sm grid-cols-2 gap-1.5 rounded-full bg-sand p-1 sm:mb-4 sm:gap-2">
          {available.map((f) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={f.id === format}
              onClick={() => chooseFormat(f.id)}
              className={`rounded-full px-3 py-2 text-xs font-semibold transition-colors sm:px-4 sm:text-sm ${
                f.id === format ? 'bg-brand text-white shadow' : 'text-ink/70 hover:text-ink'
              }`}
            >
              {f.id}
            </button>
          ))}
        </div>
      )}
      <button type="button" onClick={() => setPreviewOpen(true)} className="mx-auto mb-4 block min-h-9 text-xs font-medium text-brand underline underline-offset-2 sm:mb-5">Size Preview</button>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
        {shown.map((s) => {
          const on = s.id === active.id
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onChange(s.id)}
              aria-pressed={on}
              className={`relative rounded-xl border bg-white px-2.5 py-3 text-center sm:px-3 sm:py-4 ${on ? 'border-2 border-brand bg-cream' : 'border-sand'}`}
            >
              {s.tag && (
                <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-brand">
                  ✦ {s.tag} ✦
                </span>
              )}
              <p className="text-xs font-semibold sm:text-sm">{s.pages} Pages</p>
              {s.photos && <p className="mt-1 text-[11px] text-ink/50 sm:text-xs">{s.photos} Photos</p>}
              <p className="mt-1.5 text-sm font-bold text-warm sm:mt-2 sm:text-base">{formatPrice(s.price)}</p>
            </button>
          )
        })}
      </div>
      {previewOpen && <div role="dialog" aria-modal="true" aria-labelledby="size-preview-title" onClick={() => setPreviewOpen(false)} className="fixed inset-0 z-[90] grid cursor-pointer place-items-center bg-black/50 p-4">
        <section onClick={(event) => event.stopPropagation()} className="max-h-[92dvh] w-full max-w-2xl cursor-default overflow-y-auto overscroll-contain rounded-2xl border border-sand bg-[#fffdfc] p-5 shadow-2xl sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-brand/55">Magazine sizes</p><h2 id="size-preview-title" className="mt-1 font-serif text-2xl text-brand sm:text-3xl">Compare A4 and A5</h2></div>
            <button type="button" aria-label="Close size preview" onClick={() => setPreviewOpen(false)} className="grid size-9 shrink-0 place-items-center rounded-full text-xl text-ink/55 hover:bg-cream">×</button>
          </div>
          <p className="mt-3 max-w-xl text-sm leading-6 text-ink/60">Both are portrait size. A4 gives your photos and stories more room; A5 is a smaller, hand-held keepsake.</p>
          <div className="mt-5 flex min-h-[280px] items-end justify-center gap-6 rounded-2xl bg-[#f4efeb] px-4 pb-5 pt-6 sm:mt-6 sm:min-h-[330px] sm:gap-10 sm:px-8">
            {[
              { id: 'A4', dimensions: '21 × 29.7 cm', width: 'w-[150px] sm:w-[190px]', height: 'h-[212px] sm:h-[269px]', art: 'h-[135px] sm:h-[172px]', circle: 'size-[126px] sm:size-[162px]', heart: 'text-[26px] sm:text-[32px]' },
              { id: 'A5', dimensions: '14.8 × 21 cm', width: 'w-[106px] sm:w-[134px]', height: 'h-[150px] sm:h-[190px]', art: 'h-[96px] sm:h-[122px]', circle: 'size-[89px] sm:size-[114px]', heart: 'text-[19px] sm:text-[23px]' },
            ].map((book) => <div key={book.id} className="flex flex-col items-center">
              <div className={`${book.width} ${book.height} flex shrink-0 flex-col items-center bg-gradient-to-b from-[#fffdfa] to-[#f5e8e7] px-3 pt-3 shadow-[0_12px_20px_rgba(65,43,38,0.18)] sm:px-4 sm:pt-4`}>
                <span className="font-serif text-[9px] font-bold tracking-wide text-[#684748] sm:text-[11px]">PittyBloom</span>
                <div className={`${book.art} relative mt-2 w-full overflow-hidden rounded-t-[45%] bg-[#eeb8c8]`}>
                  <span className="absolute -right-[12%] -top-[14%] block size-[70%] rounded-full bg-[#f7d991]" />
                  <span className="absolute -bottom-[20%] -left-[18%] block size-[80%] rounded-full bg-[#d59aaa]" />
                  <span className="absolute -bottom-[25%] -right-[20%] block size-[90%] rounded-full bg-[#85535f]" />
                  <span className={`absolute left-1/2 top-1/2 grid ${book.circle} -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white/75 text-[#bd2637] ${book.heart}`}>♥</span>
                </div>
                <span className="mt-auto pb-3 font-serif text-[8px] italic text-[#684748] sm:pb-4 sm:text-[10px]">a little book of memories</span>
              </div>
              <span className="mt-2 text-sm font-semibold text-brand">{book.id}</span>
              <span className="text-[10px] text-ink/55 sm:text-xs">{book.dimensions}</span>
            </div>)}
          </div>
          <p className="mt-3 text-center text-[10px] text-ink/45">Shown at the same scale so you can compare the real page dimensions.</p>
          <div className="mt-5"><button type="button" onClick={() => setPreviewOpen(false)} className="min-h-10 rounded-xl bg-brand px-5 text-sm font-semibold text-white hover:opacity-90">Done</button></div>
        </section>
      </div>}
    </div>
  )
}
