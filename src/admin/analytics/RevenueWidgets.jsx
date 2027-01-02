import { useId, useMemo, useState } from 'react'
import { Wallet } from 'lucide-react'
import { formatPrice } from '../../shared/utils/format'
import { InlineSparkline, useCountUp } from '../adminCharts'
import { PILL_TONES, compactCurrency, localDateKey, niceAxisCeiling } from '../adminFormatters'

export function HeroIncomeCard({ amount, completedCount, monthText, prevAmount, prevLabel, delay = 0 }) {
  const animated = useCountUp(amount, 680)
  const deltaPct = prevAmount > 0 ? Math.round(((amount - prevAmount) / prevAmount) * 100) : null
  const progress = prevAmount > 0 ? Math.min(100, Math.max(amount > 0 ? 8 : 0, Math.round((amount / prevAmount) * 100))) : (amount > 0 ? 100 : 0)

  return (
    <article
      className="admin-card-enter group relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#613739] via-[#532F30] to-[#3B1F21] p-5 text-[#FDFCF9] shadow-[0_14px_32px_rgba(83,47,48,0.22)] transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_18px_38px_rgba(83,47,48,0.28)]"
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-[#FDFCF9]/10 blur-2xl transition-transform duration-500 group-hover:scale-125" />
      <div className="relative flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium leading-snug text-[#FDFCF9]/85">Total income · delivery included</span>
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#FDFCF9]/14 text-[#FDFCF9] ring-1 ring-[#FDFCF9]/15">
          <Wallet size={17} strokeWidth={1.75} />
        </span>
      </div>
      <p className="relative my-2.5 font-serif text-[34px] font-medium leading-[1.12] tracking-tight tabular-nums">{formatPrice(animated)}</p>
      <div className="relative flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center whitespace-nowrap rounded-full bg-[#FDFCF9]/16 px-2.5 py-0.5 font-semibold text-[#FDFCF9] tabular-nums">
          {deltaPct !== null ? `${deltaPct >= 0 ? '+' : ''}${deltaPct}% vs ${prevLabel}` : `${completedCount} completed`}
        </span>
        <span className="text-[#FDFCF9]/78">{monthText}</span>
      </div>
      <div className="relative mt-3.5 h-1.5 overflow-hidden rounded-full bg-[#FDFCF9]/15">
        <span className="admin-bar-fill block h-full rounded-full bg-gradient-to-r from-[#EBD5CE] to-[#FDFCF9]" style={{ width: `${progress}%`, animationDelay: '180ms' }} />
      </div>
    </article>
  )
}

export function MetricCard({ label, amount, isCurrency = true, pill, pillTone = 'neutral', subText, icon: Icon, sparkValues, sparkColor = '#532F30', delay = 0 }) {
  const animated = useCountUp(amount, 600)
  return (
    <article
      className="admin-card-enter group flex flex-col justify-between rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9] p-5 shadow-[0_2px_10px_rgba(42,40,36,0.03)] transition-[border-color,box-shadow,transform] duration-300 ease-out hover:-translate-y-1 hover:border-[#D9D4C7] hover:shadow-[0_14px_30px_rgba(83,47,48,0.09)]"
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium leading-snug text-[#5E584F]">{label}</span>
          <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#F1E6E4] text-[#532F30] transition-transform duration-300 group-hover:scale-105">
            <Icon size={17} strokeWidth={1.75} />
          </span>
        </div>
        <div className="my-2.5 flex items-end justify-between gap-2">
          <p className="font-serif text-[34px] font-medium leading-[1.12] text-[#2A2824] tabular-nums">
            {isCurrency ? formatPrice(animated) : animated}
          </p>
          {sparkValues && <InlineSparkline values={sparkValues} color={sparkColor} className="mb-1" />}
        </div>
      </div>
      <div className="pt-0.5">
        <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${PILL_TONES[pillTone] || PILL_TONES.neutral}`}>
          {pill}
        </span>
        {subText && <p className="mt-1.5 text-xs leading-snug text-[#6B665C]">{subText}</p>}
      </div>
    </article>
  )
}

export function Section({ title, note, children, aside, delay = 0, className = '' }) {
  return (
    <section
      className={`admin-card-enter overflow-hidden rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9] shadow-[0_2px_10px_rgba(42,40,36,0.03)] transition-[border-color,box-shadow] duration-300 hover:border-[#D9D4C7] hover:shadow-[0_12px_30px_rgba(83,47,48,0.06)] ${className}`}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEEAE0] px-5 py-4 sm:px-6">
        <div className="min-w-0">
          <h2 className="font-semibold text-[#2A2824]">{title}</h2>
          {note && <p className="mt-0.5 text-xs text-[#6B665C]">{note}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  )
}

export function DailyRevenueChart({ chronologicalDays, mode, todayKey, isCurrentMonth, monthId }) {
  const [hovered, setHovered] = useState(null)
  const stemGradId = useId()
  const useWithDelivery = mode === 'withDelivery'

  const series = useMemo(() => chronologicalDays.map((day) => ({
    ...day,
    value: useWithDelivery ? day.total : day.withoutDelivery,
    altValue: useWithDelivery ? day.withoutDelivery : day.total,
    key: localDateKey(day.date),
    dayNum: String(day.date.getDate()).padStart(2, '0'),
    longLabel: day.date.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' }),
  })), [chronologicalDays, useWithDelivery])

  const totalValue = series.reduce((sum, day) => sum + day.value, 0)
  const dailyAvg = series.length ? totalValue / series.length : 0
  const aboveAvgDays = series.filter((day) => day.value > dailyAvg && day.value > 0).length
  const maxVal = niceAxisCeiling(Math.max(...series.map((day) => day.value), 0), true)

  const padLeft = 56
  const padRight = 584
  const topY = 26
  const baseY = 202
  const spanX = padRight - padLeft
  const spanY = baseY - topY

  const x = (index) => (series.length <= 1 ? (padLeft + padRight) / 2 : padLeft + (spanX * index) / (series.length - 1))
  const y = (value) => baseY - (Math.max(0, value) / maxVal) * spanY
  const ticks = [0, maxVal / 2, maxVal]
  const avgY = y(dailyAvg)
  const colW = series.length > 1 ? Math.max(14, Math.min(34, (spanX / series.length) * 0.85)) : 38
  const stemW = series.length > 22 ? 5.5 : series.length > 12 ? 7.5 : 10

  const active = hovered != null ? series[hovered] : null
  const tooltipW = 192
  const tooltipH = 68
  const activeX = hovered != null ? x(hovered) : 0
  const activeY = hovered != null ? y(series[hovered].value) : 0
  const tooltipX = Math.max(padLeft, Math.min(padRight - tooltipW, activeX - tooltipW / 2))
  const tooltipY = Math.max(4, activeY - tooltipH - 16)
  const pointerX = Math.max(tooltipX + 14, Math.min(tooltipX + tooltipW - 14, activeX))
  const pctOfAvg = active && dailyAvg > 0 ? Math.round((active.value / dailyAvg) * 100) : null

  return (
    <div className="p-5 sm:p-6">
      <div key={`${monthId}-${mode}`} className="admin-value-flash mb-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl bg-[#F7F4EE] px-4 py-3 text-[13px]">
        <div>
          <span className="text-[#6B665C]">{useWithDelivery ? 'With delivery ' : 'Excl. delivery '}</span>
          <strong className="font-semibold text-[#2A2824] tabular-nums">{formatPrice(totalValue)}</strong>
        </div>
        <div>
          <span className="text-[#6B665C]">Daily avg </span>
          <strong className="font-semibold text-[#2A2824] tabular-nums">{formatPrice(Math.round(dailyAvg))}</strong>
        </div>
        <div>
          <span className="text-[#6B665C]">Above avg </span>
          <strong className="font-semibold text-[#532F30] tabular-nums">{aboveAvgDays} {aboveAvgDays === 1 ? 'day' : 'days'}</strong>
        </div>
        <div className="ml-auto hidden items-center gap-3 text-xs text-[#6B665C] sm:flex">
          <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-[#532F30]" />Above avg</span>
          <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full border border-[#B2A898] bg-[#FDFCF9]" />Below avg</span>
        </div>
      </div>

      <svg viewBox="0 0 600 246" className="h-auto w-full select-none overflow-visible" role="group" aria-label="Daily revenue chart" onMouseLeave={() => setHovered(null)}>
        <defs>
          <linearGradient id={stemGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7C4346" />
            <stop offset="100%" stopColor="#532F30" />
          </linearGradient>
        </defs>

        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={padLeft} x2={padRight} y1={y(tick)} y2={y(tick)} stroke="#ECE8DF" strokeDasharray={tick === 0 ? undefined : '2 4'} />
            <text x={padLeft - 10} y={y(tick) + 4.5} textAnchor="end" fontSize="12" fill="#6B665C" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {compactCurrency(tick)}
            </text>
          </g>
        ))}

        {dailyAvg > 0 && (
          <g pointerEvents="none">
            <line x1={padLeft} x2={padRight} y1={avgY} y2={avgY} stroke="#532F30" strokeWidth="1.3" strokeDasharray="4 4" opacity="0.45" />
            <rect x={padRight - 46} y={Math.max(topY, avgY - 11)} width="46" height="20" rx="10" fill="#532F30" opacity="0.94" />
            <text x={padRight - 23} y={Math.max(topY + 13, avgY + 3)} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#FDFCF9">AVG</text>
          </g>
        )}

        {hovered != null && (
          <rect x={activeX - colW / 2} y={topY} width={colW} height={baseY - topY} rx="8" fill="#532F30" opacity="0.065" pointerEvents="none" style={{ transition: 'x 0.16s ease-out' }} />
        )}

        {series.map((day, index) => {
          const cx = x(index)
          const cy = y(day.value)
          const height = Math.max(0, baseY - cy)
          const above = day.value > dailyAvg && day.value > 0
          const isToday = isCurrentMonth && day.key === todayKey
          const isHovered = hovered === index
          const showLabel = series.length <= 10 || index === 0 || index === series.length - 1 || index % 5 === 0
          return (
            <g
              key={`${day.key}-${mode}`}
              role="button"
              tabIndex="0"
              aria-label={`${day.longLabel}: ${formatPrice(day.total)} with delivery, ${formatPrice(day.withoutDelivery)} without delivery, ${day.count} orders`}
              onMouseEnter={() => setHovered(index)}
              onFocus={() => setHovered(index)}
              onBlur={() => setHovered(null)}
              onClick={() => setHovered((current) => (current === index ? null : index))}
              className="cursor-pointer outline-none"
            >
              <rect x={cx - colW / 2} y={topY} width={colW} height={baseY - topY + 28} fill="transparent" />
              {height > 1 ? (
                <>
                  <rect x={cx - stemW / 2} y={cy} width={stemW} height={height} rx={stemW / 2} fill={above || isHovered ? `url(#${stemGradId})` : '#CEC6B8'} className="admin-stem-bar" style={{ animationDelay: `${Math.min(index, 24) * 18}ms`, transition: 'opacity 0.2s ease, fill 0.2s ease', opacity: hovered != null && !isHovered ? 0.52 : 1 }} />
                  {(above || isHovered) && <circle cx={cx} cy={cy} r={isHovered ? 9.5 : 7} fill="#532F30" opacity={isHovered ? 0.2 : 0.11} style={{ transition: 'r 0.2s ease, opacity 0.2s ease' }} />}
                  <circle cx={cx} cy={cy} r={isHovered ? 5 : above ? 4 : 3.3} fill={isToday ? '#2A2824' : above || isHovered ? '#532F30' : '#FDFCF9'} stroke={isToday ? '#2A2824' : above || isHovered ? '#532F30' : '#ABA191'} strokeWidth="2" style={{ transition: 'r 0.2s ease, fill 0.2s ease' }} />
                </>
              ) : (
                <circle cx={cx} cy={baseY} r={isHovered ? 4 : isToday ? 3.5 : 2.3} fill={isToday ? '#2A2824' : isHovered ? '#532F30' : '#DED8CC'} />
              )}
              {showLabel && (
                <text x={cx} y={baseY + 26} textAnchor="middle" fontSize="12" fill={isHovered || isToday ? '#532F30' : '#6B665C'} fontWeight={isHovered || isToday ? '600' : '400'} style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {day.dayNum}
                </text>
              )}
            </g>
          )
        })}

        {active && (
          <g pointerEvents="none" className="admin-tooltip-in" style={{ filter: 'drop-shadow(0 8px 16px rgba(42,40,36,0.22))' }}>
            <rect x={tooltipX} y={tooltipY} width={tooltipW} height={tooltipH} rx="12" fill="#2F3A33" />
            <polygon points={`${pointerX - 6},${tooltipY + tooltipH - 1} ${pointerX + 6},${tooltipY + tooltipH - 1} ${pointerX},${tooltipY + tooltipH + 6}`} fill="#2F3A33" />
            <text x={tooltipX + 13} y={tooltipY + 21} fontSize="13.5" fontWeight="600" fill="#FDFCF9" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatPrice(active.value)}</text>
            {pctOfAvg !== null && (
              <text x={tooltipX + tooltipW - 13} y={tooltipY + 21} textAnchor="end" fontSize="11.5" fontWeight="600" fill={pctOfAvg >= 100 ? '#A9D9AA' : '#DFDBD2'} style={{ fontVariantNumeric: 'tabular-nums' }}>
                {pctOfAvg}% avg
              </text>
            )}
            <text x={tooltipX + 13} y={tooltipY + 40} fontSize="11.5" fill="#DFDBD2" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {useWithDelivery ? `Excl. del ${formatPrice(active.altValue)}` : `With del ${formatPrice(active.altValue)}`} · {active.count} {active.count === 1 ? 'ord' : 'ords'}
            </text>
            <text x={tooltipX + 13} y={tooltipY + 57} fontSize="11" fill="#C4BFB5">{active.longLabel}</text>
          </g>
        )}
      </svg>
    </div>
  )
}
