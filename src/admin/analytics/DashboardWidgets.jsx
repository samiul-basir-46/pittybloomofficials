import { useId, useMemo, useState } from 'react'
import { Wallet } from 'lucide-react'
import { formatPrice } from '../../shared/utils/format'
import { InlineSparkline, smoothSvgPath, useCountUp } from '../adminCharts'
import { PILL_TONES, compactCurrency, localDateKey, niceAxisCeiling } from '../adminFormatters'

const validDate = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const isSameDay = (value, day) => {
  const date = validDate(value)
  return Boolean(date) && localDateKey(date) === localDateKey(day)
}

export function Panel({ title, subtitle, aside, children, className = '', delay = 0 }) {
  return (
    <section
      className={`admin-card-enter rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9] p-5 shadow-[0_2px_10px_rgba(42,40,36,0.03)] transition-[border-color,box-shadow,transform] duration-300 ease-out hover:-translate-y-0.5 hover:border-[#D9D4C7] hover:shadow-[0_14px_34px_rgba(83,47,48,0.07)] sm:p-6 ${className}`}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="m-0 text-xs font-semibold uppercase tracking-[0.08em] text-[#6B665C]">{title}</h2>
          {subtitle && <p className="mt-1 text-xs text-[#857E73]">{subtitle}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  )
}

export function HeroRevenueCard({ revenue, completedCount, avg7d, delay = 0 }) {
  const animated = useCountUp(revenue, 680)
  const ratio = avg7d > 0 ? Math.round((revenue / avg7d) * 100) : (revenue > 0 ? 100 : 0)
  const barWidth = Math.min(100, Math.max(revenue > 0 ? 8 : 0, ratio))

  return (
    <article
      className="admin-card-enter group relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#613739] via-[#532F30] to-[#3B1F21] p-5 text-[#FDFCF9] shadow-[0_14px_32px_rgba(83,47,48,0.22)] transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_18px_38px_rgba(83,47,48,0.28)]"
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-[#FDFCF9]/10 blur-2xl transition-transform duration-500 group-hover:scale-125" />
      <div className="relative flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-[#FDFCF9]/85">Revenue today</span>
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#FDFCF9]/14 text-[#FDFCF9] ring-1 ring-[#FDFCF9]/15">
          <Wallet size={17} strokeWidth={1.75} />
        </span>
      </div>
      <div className="relative my-2.5 font-serif text-[34px] font-medium leading-[1.12] tracking-tight tabular-nums">
        {formatPrice(animated)}
      </div>
      <div className="relative flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center whitespace-nowrap rounded-full bg-[#FDFCF9]/16 px-2.5 py-0.5 font-semibold text-[#FDFCF9] tabular-nums">
          {completedCount} completed
        </span>
        <span className="text-[#FDFCF9]/78 tabular-nums">
          {avg7d > 0 ? `7d avg ${formatPrice(Math.round(avg7d))}` : 'orders today'}
        </span>
      </div>
      <div className="relative mt-3.5 h-1.5 overflow-hidden rounded-full bg-[#FDFCF9]/15">
        <span className="admin-bar-fill block h-full rounded-full bg-gradient-to-r from-[#EBD5CE] to-[#FDFCF9]" style={{ width: `${barWidth}%`, animationDelay: '180ms' }} />
      </div>
    </article>
  )
}

export function KpiCard({
  label,
  value,
  isNumeric = true,
  pillText,
  pillTone = 'neutral',
  subText,
  icon: Icon,
  sparkValues,
  sparkColor = '#532F30',
  live = false,
  delay = 0,
}) {
  const animated = useCountUp(isNumeric ? value : 0, 580)
  const renderedValue = isNumeric ? animated : value

  return (
    <article
      className="admin-card-enter group flex flex-col justify-between rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9] p-5 shadow-[0_2px_10px_rgba(42,40,36,0.03)] transition-[border-color,box-shadow,transform] duration-300 ease-out hover:-translate-y-1 hover:border-[#D9D4C7] hover:shadow-[0_14px_30px_rgba(83,47,48,0.09)]"
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-[13px] font-medium text-[#5E584F]">
            {live && <span className="admin-live-dot bg-[#3B8B47] text-[#3B8B47]" aria-hidden="true" />}
            {label}
          </span>
          <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#F1E6E4] text-[#532F30] transition-transform duration-300 group-hover:scale-105">
            <Icon size={17} strokeWidth={1.75} />
          </span>
        </div>
        <div className="my-2.5 flex items-end justify-between gap-2">
          <div className="font-serif text-[34px] font-medium leading-[1.12] text-[#2A2824] tabular-nums">{renderedValue}</div>
          {sparkValues && <InlineSparkline values={sparkValues} color={sparkColor} className="mb-1" />}
        </div>
      </div>

      <div className="pt-0.5">
        <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${PILL_TONES[pillTone] || PILL_TONES.neutral}`}>
          {pillText}
        </span>
        {subText && <p className="mt-1.5 text-xs leading-snug text-[#6B665C]">{subText}</p>}
      </div>
    </article>
  )
}

export function OrdersChart({ orders, now, range, metric }) {
  const [hovered, setHovered] = useState(null)
  const areaGradId = useId()
  const isRevenue = metric === 'revenue'

  const buckets = useMemo(() => {
    const dates = range === 'year'
      ? Array.from({ length: now.getMonth() + 1 }, (_, month) => new Date(now.getFullYear(), month, 1))
      : range === 'month'
        ? Array.from({ length: now.getDate() }, (_, day) => new Date(now.getFullYear(), now.getMonth(), day + 1))
        : Array.from({ length: 7 }, (_, index) => {
          const date = new Date(now)
          date.setHours(0, 0, 0, 0)
          date.setDate(date.getDate() - (6 - index))
          return date
        })

    return dates.map((date) => {
      const matched = orders.filter((order) => {
        const created = validDate(order.createdAt)
        if (!created) return false
        if (range === 'year') return created.getFullYear() === date.getFullYear() && created.getMonth() === date.getMonth()
        return isSameDay(created, date)
      })
      const revenue = matched.reduce((sum, order) => (order.status === 'Cancelled' ? sum : sum + (Number(order.total) || 0)), 0)
      return {
        date,
        count: matched.length,
        revenue,
        value: isRevenue ? revenue : matched.length,
        label: range === 'year'
          ? date.toLocaleDateString('en', { month: 'short' })
          : range === 'month'
            ? String(date.getDate()).padStart(2, '0')
            : date.toLocaleDateString('en', { weekday: 'short' }),
        longLabel: range === 'year'
          ? date.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' })
          : date.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' }),
      }
    })
  }, [orders, now, range, isRevenue])

  const totalValue = buckets.reduce((sum, item) => sum + item.value, 0)
  const totalOrders = buckets.reduce((sum, item) => sum + item.count, 0)
  const avgValue = buckets.length ? totalValue / buckets.length : 0
  const peakBucket = buckets.reduce((best, item) => (item.value > best.value ? item : best), buckets[0] || { value: 0, longLabel: '—' })
  const maxVal = niceAxisCeiling(Math.max(...buckets.map((item) => item.value), 0), isRevenue)

  const padLeft = 56
  const padRight = 584
  const topY = 26
  const baseY = 200
  const spanX = padRight - padLeft
  const spanY = baseY - topY

  const x = (index) => (buckets.length <= 1 ? (padLeft + padRight) / 2 : padLeft + (spanX * index) / (buckets.length - 1))
  const y = (value) => baseY - (Math.max(0, value) / maxVal) * spanY

  const coords = buckets.map((item, index) => [x(index), y(item.value)])
  const linePath = smoothSvgPath(coords)
  const areaPath = coords.length ? `${linePath} L ${coords[coords.length - 1][0].toFixed(1)},${baseY} L ${coords[0][0].toFixed(1)},${baseY} Z` : ''
  const ticks = [0, maxVal / 2, maxVal]
  const avgY = y(avgValue)
  const colBandWidth = buckets.length > 1 ? Math.max(14, Math.min(44, (spanX / buckets.length) * 0.72)) : 36

  const active = hovered != null ? buckets[hovered] : null
  const tooltipW = 186
  const tooltipH = 66
  const activeX = hovered != null ? x(hovered) : 0
  const activeY = hovered != null ? y(buckets[hovered].value) : 0
  const tooltipX = Math.max(padLeft, Math.min(padRight - tooltipW, activeX - tooltipW / 2))
  const tooltipY = Math.max(4, activeY - tooltipH - 14)
  const pointerX = Math.max(tooltipX + 14, Math.min(tooltipX + tooltipW - 14, activeX))
  const avgDeltaPct = active && avgValue > 0 ? Math.round(((active.value - avgValue) / avgValue) * 100) : null

  return (
    <div>
      <div key={`${range}-${metric}`} className="admin-value-flash mb-3.5 flex flex-wrap items-center gap-x-6 gap-y-1.5 rounded-xl bg-[#F7F4EE] px-4 py-3 text-[13px]">
        <div>
          <span className="text-[#6B665C]">Total </span>
          <strong className="font-semibold text-[#2A2824] tabular-nums">{isRevenue ? formatPrice(totalValue) : `${totalOrders} orders`}</strong>
        </div>
        <div>
          <span className="text-[#6B665C]">{range === 'year' ? 'Monthly avg ' : 'Daily avg '}</span>
          <strong className="font-semibold text-[#2A2824] tabular-nums">{isRevenue ? formatPrice(Math.round(avgValue)) : avgValue.toFixed(1)}</strong>
        </div>
        <div>
          <span className="text-[#6B665C]">Peak </span>
          <strong className="font-semibold text-[#532F30] tabular-nums">
            {peakBucket.value > 0
              ? `${isRevenue ? formatPrice(peakBucket.value) : `${peakBucket.value} orders`} (${peakBucket.longLabel})`
              : 'No data yet'}
          </strong>
        </div>
      </div>

      <svg
        viewBox="0 0 600 244"
        className="h-auto w-full select-none overflow-visible"
        role="group"
        aria-label={`${isRevenue ? 'Sales' : 'Orders'} for ${range === '7d' ? 'the last seven days' : range === 'month' ? 'this month' : 'this year'}`}
        onMouseLeave={() => setHovered(null)}
      >
        <defs>
          <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#532F30" stopOpacity="0.20" />
            <stop offset="100%" stopColor="#532F30" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={padLeft} x2={padRight} y1={y(tick)} y2={y(tick)} stroke="#ECE8DF" strokeDasharray={tick === 0 ? undefined : '2 4'} />
            <text x={padLeft - 10} y={y(tick) + 4.5} textAnchor="end" fontSize="12" fill="#6B665C" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {isRevenue ? compactCurrency(tick) : Math.round(tick)}
            </text>
          </g>
        ))}

        {avgValue > 0 && (
          <g pointerEvents="none">
            <line x1={padLeft} x2={padRight} y1={avgY} y2={avgY} stroke="#532F30" strokeWidth="1.3" strokeDasharray="4 4" opacity="0.45" />
            <rect x={padRight - 46} y={Math.max(topY, avgY - 11)} width="46" height="20" rx="10" fill="#532F30" opacity="0.94" />
            <text x={padRight - 23} y={Math.max(topY + 13, avgY + 3)} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#FDFCF9">AVG</text>
          </g>
        )}

        {areaPath && <path d={areaPath} fill={`url(#${areaGradId})`} className="admin-area-in" />}
        {linePath && <path d={linePath} fill="none" stroke="#532F30" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="admin-line-draw" />}

        {hovered != null && (
          <rect x={activeX - colBandWidth / 2} y={topY} width={colBandWidth} height={baseY - topY} rx="8" fill="#532F30" opacity="0.065" pointerEvents="none" style={{ transition: 'x 0.16s ease-out' }} />
        )}

        {buckets.map((bucket, index) => {
          const cx = x(index)
          const cy = y(bucket.value)
          const isLast = index === buckets.length - 1
          const isHovered = hovered === index
          const showLabel = range !== 'month' || index === 0 || index === buckets.length - 1 || index % 5 === 0
          return (
            <g
              key={`${localDateKey(bucket.date)}-${range}-${metric}`}
              role="button"
              tabIndex="0"
              aria-label={`${bucket.count} orders, ${formatPrice(bucket.revenue)} on ${bucket.longLabel}`}
              onMouseEnter={() => setHovered(index)}
              onFocus={() => setHovered(index)}
              onBlur={() => setHovered(null)}
              onClick={() => setHovered((current) => (current === index ? null : index))}
              className="cursor-pointer outline-none"
            >
              <rect x={cx - colBandWidth / 2} y={topY} width={colBandWidth} height={baseY - topY + 26} fill="transparent" />
              {isHovered && <circle cx={cx} cy={cy} r="11" fill="#532F30" className="admin-halo-in" />}
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 5.8 : isLast ? 4.6 : 3.4}
                fill={isHovered || isLast ? '#532F30' : '#FDFCF9'}
                stroke="#532F30"
                strokeWidth={isHovered ? 2.6 : 2}
                style={{
                  transformBox: 'fill-box',
                  transformOrigin: 'center',
                  animation: `admin-point-pop 0.34s ease-out ${Math.min(index, 12) * 30}ms backwards`,
                  transition: 'r 0.22s ease, stroke-width 0.22s ease, fill 0.22s ease',
                }}
              />
              {showLabel && (
                <text x={cx} y={baseY + 26} textAnchor="middle" fontSize="12" fill={isHovered ? '#532F30' : '#6B665C'} fontWeight={isHovered || isLast ? '600' : '400'} style={{ fontVariantNumeric: 'tabular-nums' }}>
                  {bucket.label}
                </text>
              )}
            </g>
          )
        })}

        {active && (
          <g pointerEvents="none" className="admin-tooltip-in" style={{ filter: 'drop-shadow(0 8px 16px rgba(42,40,36,0.22))' }}>
            <rect x={tooltipX} y={tooltipY} width={tooltipW} height={tooltipH} rx="12" fill="#2F3A33" />
            <polygon points={`${pointerX - 6},${tooltipY + tooltipH - 1} ${pointerX + 6},${tooltipY + tooltipH - 1} ${pointerX},${tooltipY + tooltipH + 6}`} fill="#2F3A33" />
            <text x={tooltipX + 13} y={tooltipY + 21} fontSize="13.5" fontWeight="600" fill="#FDFCF9" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {isRevenue ? formatPrice(active.revenue) : `${active.count} ${active.count === 1 ? 'order' : 'orders'}`}
            </text>
            {avgDeltaPct !== null && (
              <text x={tooltipX + tooltipW - 13} y={tooltipY + 21} textAnchor="end" fontSize="11.5" fontWeight="600" fill={avgDeltaPct >= 0 ? '#A9D9AA' : '#F2B8B0'} style={{ fontVariantNumeric: 'tabular-nums' }}>
                {avgDeltaPct >= 0 ? `+${avgDeltaPct}%` : `${avgDeltaPct}%`} avg
              </text>
            )}
            <text x={tooltipX + 13} y={tooltipY + 40} fontSize="11.5" fill="#DFDBD2" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {isRevenue ? `${active.count} ${active.count === 1 ? 'order' : 'orders'} (excl. cancelled)` : `Sales ${formatPrice(active.revenue)}`}
            </text>
            <text x={tooltipX + 13} y={tooltipY + 56} fontSize="11" fill="#C4BFB5">{active.longLabel}</text>
          </g>
        )}
      </svg>
    </div>
  )
}
