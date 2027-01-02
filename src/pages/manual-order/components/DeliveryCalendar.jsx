import { useEffect, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { formatPrice } from '../../../shared/utils/format'
import { dhakaToday, expeditedSurcharge } from '../../../shared/utils/manualOrderRules'

export default function DeliveryCalendar({ value, minDate, disabled, area, hasRushProducts, error, onChange }) {
  const initialMonth = (minDate || dhakaToday()).slice(0, 7)
  const [month, setMonth] = useState(initialMonth)
  useEffect(() => {
    const selectedMonth = value?.slice(0, 7)
    setMonth(selectedMonth && selectedMonth >= initialMonth ? selectedMonth : initialMonth)
  }, [initialMonth, value])

  const [year, monthNumber] = month.split('-').map(Number)
  const firstWeekday = new Date(Date.UTC(year, monthNumber - 1, 1)).getUTCDay()
  const daysInMonth = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate()
  const days = Array.from({ length: firstWeekday }, () => null)
  for (let day = 1; day <= daysInMonth; day += 1) days.push(`${month}-${String(day).padStart(2, '0')}`)
  const canGoBack = month > initialMonth
  const monthLabel = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, monthNumber - 1, 1)))
  const selectedLabel = value ? new Intl.DateTimeFormat('en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`)) : ''
  const moveMonth = (amount) => {
    const next = new Date(Date.UTC(year, monthNumber - 1 + amount, 1))
    setMonth(`${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}`)
  }

  return <div>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-sm font-semibold">Select your preferred date <span className="text-brand">*</span></p><p className="mt-1 text-xs text-ink/55">Dates before {minDate || 'choosing an area'} are unavailable. Times use Bangladesh Standard Time.</p></div>
      {minDate && <span className="rounded-full bg-cream px-3 py-1.5 text-xs font-medium text-brand">Earliest: {new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${minDate}T00:00:00Z`))}</span>}
    </div>
    <div className="rounded-2xl border border-sand bg-[#FFFEFC] p-3 sm:p-5">
      {disabled ? <div className="grid min-h-36 place-items-center text-center"><div><span className="mx-auto grid size-11 place-items-center rounded-full bg-cream text-brand"><CalendarDays size={20} /></span><p className="mt-3 text-sm font-semibold">Choose your delivery area first</p><p className="mt-1 text-xs text-ink/55">We’ll show the dates available for your location.</p></div></div> : <>
        <div className="mb-4 flex items-center justify-between gap-3">
          <button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)} disabled={!canGoBack} className="grid size-10 place-items-center rounded-xl border border-sand text-brand transition hover:bg-cream disabled:cursor-not-allowed disabled:opacity-35"><ChevronLeft size={18} /></button>
          <h3 className="font-serif text-lg text-brand">{monthLabel}</h3>
          <button type="button" aria-label="Next month" onClick={() => moveMonth(1)} className="grid size-10 place-items-center rounded-xl border border-sand text-brand transition hover:bg-cream"><ChevronRight size={18} /></button>
        </div>
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2" aria-label="Delivery date calendar">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <div key={day} className="py-1 text-center text-[11px] font-semibold text-ink/45">{day}</div>)}
          {days.map((date, index) => {
            if (!date) return <div key={`blank-${index}`} />
            const isUnavailable = disabled || date < (minDate || '9999-99-99')
            const isSelected = date === value
            const rush = hasRushProducts ? expeditedSurcharge({ date, area, hasRushProducts: true }) : 0
            return <button key={date} type="button" aria-label={`Select ${date}${isUnavailable ? ', unavailable' : ''}`} aria-pressed={isSelected} disabled={isUnavailable} onClick={() => onChange(date)} className={`flex min-h-[54px] flex-col items-center justify-center rounded-xl border text-sm transition sm:min-h-[64px] ${isSelected ? 'border-brand bg-brand font-semibold text-white shadow-sm' : isUnavailable ? 'cursor-not-allowed border-transparent bg-[#F5F2EE] text-ink/25 line-through' : 'border-sand bg-white text-ink hover:border-brand hover:bg-[#FFFAF8]'}`}>
              <span>{Number(date.slice(-2))}</span>
              {hasRushProducts && !isUnavailable && <span className={`mt-0.5 text-[9px] leading-none ${isSelected ? 'text-white/75' : 'text-ink/45'}`}>{rush ? `+৳${rush}` : 'No extra'}</span>}
            </button>
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-ink/55"><span className="inline-flex items-center gap-1.5"><span className="size-3 rounded bg-brand" /> Selected date</span><span className="inline-flex items-center gap-1.5"><span className="size-3 rounded bg-[#F5F2EE]" /> Too early</span>{hasRushProducts && <span>First available day +৳100 · next available day +৳50 · later dates no extra</span>}</div>
      </>}
    </div>
    {value && <div className="mt-3 flex items-center gap-2 rounded-xl bg-cream px-4 py-3 text-sm"><CalendarDays size={17} className="shrink-0 text-brand" /><span>Selected delivery: <strong>{selectedLabel}</strong>{hasRushProducts && <span className="text-ink/60"> · express fee {formatPrice(expeditedSurcharge({ date: value, area, hasRushProducts }))}</span>}</span></div>}
    {error && <p className="mt-2 text-xs text-red-700">{error}</p>}
  </div>
}
