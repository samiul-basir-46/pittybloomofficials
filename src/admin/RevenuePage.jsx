import { useId, useMemo, useState } from 'react'
import { Award, CalendarDays, CheckCircle2, Flame, PackageCheck, ShoppingBag, Wallet } from 'lucide-react'
import useOrders from '../shared/hooks/useOrders'
import { formatPrice } from '../shared/utils/format'
import { itemCategory } from '../shared/utils/orderCategory'
import { InlineSparkline, RadialTickGauge, useCountUp } from './adminCharts'

const CATEGORIES = [
  ['magazine', 'Magazine', '#532F30'],
  ['frame', 'Frame', '#874B4E'],
  ['polaroids', 'Polaroids', '#B8892B'],
  ['song-book', 'Song Book', '#4F7491'],
  ['mini-magazine', 'Mini Pocket Magazine', '#4D8A4F'],
  ['photo-strip', 'Photo Strip', '#A06A54'],
  ['sticker', 'Sticker', '#7D6682'],
  ['gift-card', 'Gift Card', '#B36D63'],
  ['wish-card', 'Wish Card', '#6D8471'],
  ['addon', 'Add-ons', '#9A8565'],
  ['other', 'Other', '#8B8479'],
  ['extras', 'Other charges', '#6E7C8A'],
  ['delivery', 'Delivery charge', '#B8B0A2'],
]

const WEEKDAYS = [
  { dayIndex: 1, short: 'Mon', full: 'Mondays' },
  { dayIndex: 2, short: 'Tue', full: 'Tuesdays' },
  { dayIndex: 3, short: 'Wed', full: 'Wednesdays' },
  { dayIndex: 4, short: 'Thu', full: 'Thursdays' },
  { dayIndex: 5, short: 'Fri', full: 'Fridays' },
  { dayIndex: 6, short: 'Sat', full: 'Saturdays' },
  { dayIndex: 0, short: 'Sun', full: 'Sundays' },
]

const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const monthKey = (date) => dateKey(date).slice(0, 7)
const orderDate = (order) => {
  const date = new Date(order.completedAt || order.statusUpdatedAt || order.createdAt)
  return Number.isNaN(date.getTime()) ? null : date
}
const deliveryAmount = (order) => Number(order.deliveryCharge ?? order.deliveryInfo?.standardCharge) || 0
const monthLabel = (key) => {
  const [year, month] = key.split('-').map(Number)
  return new Date(year, month - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
}
const shortMonthLabel = (key) => {
  const [year, month] = key.split('-').map(Number)
  return new Date(year, month - 1, 1).toLocaleDateString('en-GB', { month: 'short' })
}
const compactCurrency = (amount) => {
  if (Math.abs(amount) >= 100000) return `৳${(amount / 1000).toFixed(0)}k`
  if (Math.abs(amount) >= 1000) {
    const k = amount / 1000
    return `৳${Number.isInteger(k) ? k : k.toFixed(1)}k`
  }
  return `৳${Math.round(amount)}`
}
const niceCeiling = (peak) => {
  if (peak <= 0) return 1000
  const magnitude = Math.pow(10, Math.floor(Math.log10(peak)))
  const normalized = peak / magnitude
  const step = normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10
  return Math.max(500, Math.ceil(peak / (magnitude * step * 0.25)) * (magnitude * step * 0.25))
}

function HeroIncomeCard({ amount, completedCount, monthText, prevAmount, prevLabel, delay = 0 }) {
  const animated = useCountUp(amount, 680)
  const deltaPct = prevAmount > 0 ? Math.round(((amount - prevAmount) / prevAmount) * 100) : null
  const progress = prevAmount > 0 ? Math.min(100, Math.max(amount > 0 ? 8 : 0, Math.round((amount / prevAmount) * 100))) : (amount > 0 ? 100 : 0)

  return (
    <article
      className="admin-card-enter group relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#613739] via-[#532F30] to-[#3B1F21] p-5 text-[#FDFCF9] shadow-[0_14px_32px_rgba(83,47,48,0.22)] transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_18px_38px_rgba(83,47,48,0.28)]"
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-[#FDFCF9]/10 blur-2xl transition-transform duration-500 group-hover:scale-125"
      />
      <div className="relative flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium leading-snug text-[#FDFCF9]/85">Total income · delivery included</span>
        <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-[#FDFCF9]/14 text-[#FDFCF9] ring-1 ring-[#FDFCF9]/15">
          <Wallet size={17} strokeWidth={1.75} />
        </span>
      </div>
      <p className="relative my-2.5 font-serif text-[34px] font-medium leading-[1.12] tracking-tight tabular-nums">
        {formatPrice(animated)}
      </p>
      <div className="relative flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center whitespace-nowrap rounded-full bg-[#FDFCF9]/16 px-2.5 py-0.5 font-semibold text-[#FDFCF9] tabular-nums">
          {deltaPct !== null ? `${deltaPct >= 0 ? '+' : ''}${deltaPct}% vs ${prevLabel}` : `${completedCount} completed`}
        </span>
        <span className="text-[#FDFCF9]/78">{monthText}</span>
      </div>
      <div className="relative mt-3.5 h-1.5 overflow-hidden rounded-full bg-[#FDFCF9]/15">
        <span
          className="admin-bar-fill block h-full rounded-full bg-gradient-to-r from-[#EBD5CE] to-[#FDFCF9]"
          style={{ width: `${progress}%`, animationDelay: '180ms' }}
        />
      </div>
    </article>
  )
}

function MetricCard({ label, amount, isCurrency = true, pill, pillTone = 'neutral', subText, icon: Icon, sparkValues, sparkColor = '#532F30', delay = 0 }) {
  const animated = useCountUp(amount, 600)
  const tones = {
    positive: 'bg-[#E5F0E4] text-[#2F5230]',
    info: 'bg-[#E3EAF0] text-[#33495C]',
    warm: 'bg-[#F4EAD2] text-[#7A5915]',
    neutral: 'bg-[#EFECE4] text-[#5E5A52]',
  }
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
        <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${tones[pillTone] || tones.neutral}`}>
          {pill}
        </span>
        {subText && <p className="mt-1.5 text-xs leading-snug text-[#6B665C]">{subText}</p>}
      </div>
    </article>
  )
}

function Section({ title, note, children, aside, delay = 0, className = '' }) {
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

function DailyRevenueChart({ chronologicalDays, mode, todayKey, isCurrentMonth, monthId }) {
  const [hovered, setHovered] = useState(null)
  const stemGradId = useId()
  const useWithDelivery = mode === 'withDelivery'

  const series = useMemo(() => chronologicalDays.map((day) => ({
    ...day,
    value: useWithDelivery ? day.total : day.withoutDelivery,
    altValue: useWithDelivery ? day.withoutDelivery : day.total,
    key: dateKey(day.date),
    dayNum: String(day.date.getDate()).padStart(2, '0'),
    longLabel: day.date.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' }),
  })), [chronologicalDays, useWithDelivery])

  const totalValue = series.reduce((sum, day) => sum + day.value, 0)
  const dailyAvg = series.length ? totalValue / series.length : 0
  const aboveAvgDays = series.filter((day) => day.value > dailyAvg && day.value > 0).length
  const peak = Math.max(...series.map((day) => day.value), 0)
  const maxVal = niceCeiling(peak)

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
      <div
        key={`${monthId}-${mode}`}
        className="admin-value-flash mb-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl bg-[#F7F4EE] px-4 py-3 text-[13px]"
      >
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

      <svg
        viewBox="0 0 600 246"
        className="h-auto w-full overflow-visible select-none"
        role="group"
        aria-label="Daily revenue chart"
        onMouseLeave={() => setHovered(null)}
      >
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
            <text x={padRight - 23} y={Math.max(topY + 13, avgY + 3)} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#FDFCF9">
              AVG
            </text>
          </g>
        )}

        {hovered != null && (
          <rect
            x={activeX - colW / 2}
            y={topY}
            width={colW}
            height={baseY - topY}
            rx="8"
            fill="#532F30"
            opacity="0.065"
            pointerEvents="none"
            style={{ transition: 'x 0.16s ease-out' }}
          />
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
                  <rect
                    x={cx - stemW / 2}
                    y={cy}
                    width={stemW}
                    height={height}
                    rx={stemW / 2}
                    fill={above || isHovered ? `url(#${stemGradId})` : '#CEC6B8'}
                    className="admin-stem-bar"
                    style={{
                      animationDelay: `${Math.min(index, 24) * 18}ms`,
                      transition: 'opacity 0.2s ease, fill 0.2s ease',
                      opacity: hovered != null && !isHovered ? 0.52 : 1,
                    }}
                  />
                  {(above || isHovered) && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHovered ? 9.5 : 7}
                      fill="#532F30"
                      opacity={isHovered ? 0.2 : 0.11}
                      style={{ transition: 'r 0.2s ease, opacity 0.2s ease' }}
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isHovered ? 5 : above ? 4 : 3.3}
                    fill={isToday ? '#2A2824' : above || isHovered ? '#532F30' : '#FDFCF9'}
                    stroke={isToday ? '#2A2824' : above || isHovered ? '#532F30' : '#ABA191'}
                    strokeWidth="2"
                    style={{ transition: 'r 0.2s ease, fill 0.2s ease' }}
                  />
                </>
              ) : (
                <circle
                  cx={cx}
                  cy={baseY}
                  r={isHovered ? 4 : isToday ? 3.5 : 2.3}
                  fill={isToday ? '#2A2824' : isHovered ? '#532F30' : '#DED8CC'}
                />
              )}

              {showLabel && (
                <text
                  x={cx}
                  y={baseY + 26}
                  textAnchor="middle"
                  fontSize="12"
                  fill={isHovered || isToday ? '#532F30' : '#6B665C'}
                  fontWeight={isHovered || isToday ? '600' : '400'}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {day.dayNum}
                </text>
              )}
            </g>
          )
        })}

        {active && (
          <g pointerEvents="none" className="admin-tooltip-in" style={{ filter: 'drop-shadow(0 8px 16px rgba(42,40,36,0.22))' }}>
            <rect x={tooltipX} y={tooltipY} width={tooltipW} height={tooltipH} rx="12" fill="#2F3A33" />
            <polygon
              points={`${pointerX - 6},${tooltipY + tooltipH - 1} ${pointerX + 6},${tooltipY + tooltipH - 1} ${pointerX},${tooltipY + tooltipH + 6}`}
              fill="#2F3A33"
            />
            <text x={tooltipX + 13} y={tooltipY + 21} fontSize="13.5" fontWeight="600" fill="#FDFCF9" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatPrice(active.value)}
            </text>
            {pctOfAvg !== null && (
              <text
                x={tooltipX + tooltipW - 13}
                y={tooltipY + 21}
                textAnchor="end"
                fontSize="11.5"
                fontWeight="600"
                fill={pctOfAvg >= 100 ? '#A9D9AA' : '#DFDBD2'}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {pctOfAvg}% avg
              </text>
            )}
            <text x={tooltipX + 13} y={tooltipY + 40} fontSize="11.5" fill="#DFDBD2" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {useWithDelivery ? `Excl. del ${formatPrice(active.altValue)}` : `With del ${formatPrice(active.altValue)}`} · {active.count} {active.count === 1 ? 'ord' : 'ords'}
            </text>
            <text x={tooltipX + 13} y={tooltipY + 57} fontSize="11" fill="#C4BFB5">
              {active.longLabel}
            </text>
          </g>
        )}
      </svg>
    </div>
  )
}

export default function RevenuePage() {
  const { data, loading, error } = useOrders()
  const now = useMemo(() => new Date(), [])
  const currentMonth = monthKey(now)
  const [selectedMonth, setSelectedMonth] = useState(currentMonth)
  const [metricMode, setMetricMode] = useState('withDelivery')
  const [hoveredCategory, setHoveredCategory] = useState(null)

  const completed = useMemo(
    () => (data ?? []).filter((order) => order.status === 'Delivered' && orderDate(order)),
    [data],
  )
  const monthOptions = useMemo(
    () => [...new Set([currentMonth, ...completed.map((order) => monthKey(orderDate(order)))])].sort().reverse(),
    [currentMonth, completed],
  )

  const selectedOrders = useMemo(
    () => completed.filter((order) => monthKey(orderDate(order)) === selectedMonth),
    [completed, selectedMonth],
  )

  const [year, month] = selectedMonth.split('-').map(Number)
  const prevMonthKey = monthKey(new Date(year, month - 2, 1))
  const prevOrders = useMemo(
    () => completed.filter((order) => monthKey(orderDate(order)) === prevMonthKey),
    [completed, prevMonthKey],
  )

  const totalRevenue = selectedOrders.reduce((sum, order) => sum + (Number(order.total) || 0), 0)
  const deliveryTotal = selectedOrders.reduce((sum, order) => sum + deliveryAmount(order), 0)
  const revenueWithoutDelivery = totalRevenue - deliveryTotal

  const prevTotalRevenue = prevOrders.reduce((sum, order) => sum + (Number(order.total) || 0), 0)
  const prevDeliveryTotal = prevOrders.reduce((sum, order) => sum + deliveryAmount(order), 0)
  const prevWithoutDelivery = prevTotalRevenue - prevDeliveryTotal

  const useWithDelivery = metricMode === 'withDelivery'
  const activeTotal = useWithDelivery ? totalRevenue : revenueWithoutDelivery
  const prevActiveTotal = useWithDelivery ? prevTotalRevenue : prevWithoutDelivery

  const categoryStats = useMemo(() => {
    const stats = CATEGORIES.map(([id, label, color]) => ({ id, label, color, revenue: 0, orders: new Set(), units: 0 }))
    const byId = new Map(stats.map((item) => [item.id, item]))
    for (const order of selectedOrders) {
      let itemsTotal = 0
      const seenCategories = new Set()
      for (const item of order.items ?? []) {
        const amount = (Number(item.price) || 0) * (Number(item.qty) || 1)
        itemsTotal += amount
        const id = item.kind === 'addon' ? 'addon' : itemCategory(item) || 'other'
        const category = byId.get(id) ?? byId.get('other')
        category.revenue += amount
        category.units += Number(item.qty) || 1
        seenCategories.add(category.id)
      }
      const delivery = deliveryAmount(order)
      const otherCharges = (Number(order.total) || 0) - itemsTotal - delivery
      if (otherCharges) {
        byId.get('extras').revenue += otherCharges
        seenCategories.add('extras')
      }
      if (delivery) {
        byId.get('delivery').revenue += delivery
        seenCategories.add('delivery')
      }
      for (const id of seenCategories) byId.get(id).orders.add(order.id)
    }
    return stats
  }, [selectedOrders])

  const visibleCategories = categoryStats.filter((category) => category.revenue !== 0 || category.orders.size > 0)
  const positiveCategories = visibleCategories.filter((category) => category.revenue > 0)
  const positiveCatSum = Math.max(1, positiveCategories.reduce((sum, item) => sum + item.revenue, 0))
  const topCategoryRev = Math.max(1, ...positiveCategories.map((item) => item.revenue))

  const isCurrentMonth = selectedMonth === currentMonth
  const daysInFullMonth = new Date(year, month, 0).getDate()
  const lastDay = isCurrentMonth ? now.getDate() : daysInFullMonth

  const days = useMemo(() => Array.from({ length: lastDay }, (_, index) => {
    const date = new Date(year, month - 1, lastDay - index)
    const dayOrders = selectedOrders.filter((order) => dateKey(orderDate(order)) === dateKey(date))
    const total = dayOrders.reduce((sum, order) => sum + (Number(order.total) || 0), 0)
    const delivery = dayOrders.reduce((sum, order) => sum + deliveryAmount(order), 0)
    return { date, count: dayOrders.length, total, withoutDelivery: total - delivery }
  }), [lastDay, year, month, selectedOrders])

  const chronologicalDays = useMemo(() => [...days].reverse(), [days])
  const activeDaysCount = chronologicalDays.filter((day) => day.count > 0).length
  const bestDay = chronologicalDays.reduce(
    (best, day) => ((useWithDelivery ? day.total : day.withoutDelivery) > (useWithDelivery ? best.total : best.withoutDelivery) ? day : best),
    { date: null, count: 0, total: 0, withoutDelivery: 0 },
  )
  const bestDayValue = useWithDelivery ? bestDay.total : bestDay.withoutDelivery
  const maxDailyTotal = Math.max(1, ...days.map((day) => day.total))

  const dailyAvg = lastDay > 0 ? activeTotal / lastDay : 0
  const projectedTotal = isCurrentMonth ? Math.round(dailyAvg * daysInFullMonth) : activeTotal
  const avgOrderValue = selectedOrders.length ? Math.round(totalRevenue / selectedOrders.length) : 0
  const netSharePct = totalRevenue > 0 ? Math.round((revenueWithoutDelivery / totalRevenue) * 100) : 0
  const deliverySharePct = totalRevenue > 0 ? Math.round((deliveryTotal / totalRevenue) * 100) : 0

  const recentNetSpark = chronologicalDays.slice(-14).map((day) => day.withoutDelivery)
  const recentOrderSpark = chronologicalDays.slice(-14).map((day) => day.count)

  // Gauge comparison: vs previous month if previous month has sales, else net product share
  const hasPrevBaseline = prevActiveTotal > 0
  const gaugeRawPct = hasPrevBaseline
    ? Math.round((activeTotal / prevActiveTotal) * 100)
    : (totalRevenue > 0 ? netSharePct : 0)
  const gaugeCenterBottom = hasPrevBaseline
    ? `${compactCurrency(activeTotal)} of ${compactCurrency(prevActiveTotal)}`
    : `${compactCurrency(revenueWithoutDelivery)} net`
  const gaugeSubLabel = hasPrevBaseline ? `vs ${shortMonthLabel(prevMonthKey)}` : 'Net product share'

  // Weekday breakdown for compact heatmap strip
  const weekdayStats = useMemo(() => {
    const map = new Map(WEEKDAYS.map((w) => [w.dayIndex, { ...w, revenue: 0, orders: 0 }]))
    for (const day of chronologicalDays) {
      const entry = map.get(day.date.getDay())
      if (entry) {
        entry.revenue += useWithDelivery ? day.total : day.withoutDelivery
        entry.orders += day.count
      }
    }
    return WEEKDAYS.map((w) => map.get(w.dayIndex))
  }, [chronologicalDays, useWithDelivery])

  const peakWeekday = weekdayStats.reduce((best, day) => (day.revenue > best.revenue ? day : best), weekdayStats[0])
  const peakWeekdayRev = Math.max(1, peakWeekday?.revenue || 0)

  const weekdayTileTone = (revenue) => {
    if (revenue <= 0) return 'border-[#ECE7DD] bg-[#F7F4EE] text-[#8B8479]'
    const ratio = revenue / peakWeekdayRev
    if (ratio >= 0.999) return 'border-[#532F30] bg-[#532F30] text-[#FDFCF9] shadow-[0_6px_16px_rgba(83,47,48,0.20)]'
    if (ratio >= 0.62) return 'border-[#CFA8A3] bg-[#E2C5C1] text-[#3F1F21]'
    if (ratio >= 0.32) return 'border-[#DFC2BE] bg-[#EED9D6] text-[#4A2728]'
    return 'border-[#EAD8D5] bg-[#F6ECEA] text-[#532F30]'
  }

  if (loading && !data) {
    return (
      <div className="mx-auto max-w-[1360px] space-y-5 pb-8">
        <div className="h-14 w-64 animate-pulse rounded-xl bg-[#EAE5DB]" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-36 animate-pulse rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9]" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9]" />
      </div>
    )
  }
  if (error) {
    return (
      <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Revenue data could not be loaded. Please refresh the page.
      </p>
    )
  }

  return (
    <div className="mx-auto max-w-[1360px] pb-8 text-[#2A2824]">
      <header className="admin-card-enter mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-[32px] font-medium leading-tight tracking-[-0.01em] sm:text-[36px]">Revenue</h1>
          <p className="mt-1 text-sm text-[#6B665C]">
            Sales overview, daily pace and product breakdown · <span className="font-medium text-[#2A2824]">{monthLabel(selectedMonth)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl bg-[#EFEBE2] p-1" role="group" aria-label="Revenue display mode">
            {[['withDelivery', 'With delivery'], ['withoutDelivery', 'Excl. delivery']].map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={metricMode === id}
                onClick={() => setMetricMode(id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
                  metricMode === id
                    ? 'bg-[#532F30] text-[#FDFCF9] shadow-xs'
                    : 'text-[#6B665C] hover:text-[#2A2824]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 rounded-xl border border-[#D9D4C7] bg-[#FDFCF9] px-3 py-2 text-sm shadow-2xs transition-colors hover:border-[#C7C0B1]">
            <CalendarDays size={16} className="text-[#532F30]" />
            <span className="sr-only">Choose revenue month</span>
            <select
              aria-label="Choose revenue month"
              value={selectedMonth}
              onChange={(event) => setSelectedMonth(event.target.value)}
              className="min-h-7 bg-transparent font-medium outline-none"
            >
              {monthOptions.map((key) => <option key={key} value={key}>{monthLabel(key)}</option>)}
            </select>
          </label>
        </div>
      </header>

      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Revenue summary">
        <HeroIncomeCard
          amount={totalRevenue}
          completedCount={selectedOrders.length}
          monthText={monthLabel(selectedMonth)}
          prevAmount={prevTotalRevenue}
          prevLabel={shortMonthLabel(prevMonthKey)}
          delay={0}
        />
        <MetricCard
          label="Income · delivery excluded"
          amount={revenueWithoutDelivery}
          pill={`Delivery ${formatPrice(deliveryTotal)}`}
          pillTone="info"
          subText={totalRevenue > 0 ? `${netSharePct}% net product revenue` : 'no completed sales'}
          icon={CheckCircle2}
          sparkValues={recentNetSpark.length >= 2 ? recentNetSpark : [0, revenueWithoutDelivery]}
          sparkColor="#532F30"
          delay={55}
        />
        <MetricCard
          label="Completed orders"
          amount={selectedOrders.length}
          isCurrency={false}
          pill={selectedOrders.length ? `Avg ${formatPrice(avgOrderValue)}` : 'Avg ৳0'}
          pillTone="positive"
          subText={`${activeDaysCount} active selling ${activeDaysCount === 1 ? 'day' : 'days'}`}
          icon={ShoppingBag}
          sparkValues={recentOrderSpark.length >= 2 ? recentOrderSpark : [0, selectedOrders.length]}
          sparkColor="#4D8A4F"
          delay={110}
        />
        <MetricCard
          label="Best day"
          amount={bestDayValue}
          pill={bestDay.date && bestDayValue > 0 ? bestDay.date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : 'No peak yet'}
          pillTone="warm"
          subText={bestDay.count > 0 ? `${bestDay.count} completed ${bestDay.count === 1 ? 'order' : 'orders'}` : 'complete an order to track'}
          icon={Award}
          delay={165}
        />
      </section>

      <div className="mb-6 grid gap-6 xl:grid-cols-[minmax(0,1.58fr)_minmax(290px,1fr)]">
        <Section
          title="Daily revenue pulse"
          note={useWithDelivery ? 'Daily completed sales including delivery charges.' : 'Daily product sales excluding delivery charges.'}
          aside={
            <span className="rounded-full bg-[#F3EFE7] px-3 py-1 text-xs font-medium text-[#5E5A52] tabular-nums">
              {lastDay} {lastDay === 1 ? 'day' : 'days'} tracked
            </span>
          }
          delay={210}
        >
          <DailyRevenueChart
            key={`${selectedMonth}-${metricMode}`}
            chronologicalDays={chronologicalDays}
            mode={metricMode}
            todayKey={dateKey(now)}
            isCurrentMonth={isCurrentMonth}
            monthId={selectedMonth}
          />
        </Section>

        <Section
          title={hasPrevBaseline ? 'Monthly pace' : 'Revenue mix'}
          note={hasPrevBaseline ? `Comparing ${shortMonthLabel(selectedMonth)} against ${shortMonthLabel(prevMonthKey)}` : 'Net product share & pace summary'}
          delay={260}
        >
          <div className="flex h-full flex-col justify-between p-5 sm:p-6">
            <RadialTickGauge
              key={`${selectedMonth}-${metricMode}`}
              percent={Math.min(100, gaugeRawPct)}
              centerTop={`${gaugeRawPct}%`}
              centerBottom={gaugeCenterBottom}
              subLabel={gaugeSubLabel}
            />

            <div className="mt-4 space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F7F4EE] px-4 py-3">
                <span className="text-[#5E584F]">{isCurrentMonth ? 'Projected month pace' : 'Month total'}</span>
                <strong className="font-semibold text-[#2A2824] tabular-nums">{formatPrice(projectedTotal)}</strong>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F7F4EE] px-4 py-3">
                <span className="text-[#5E584F]">Daily average</span>
                <strong className="font-semibold text-[#2A2824] tabular-nums">{formatPrice(Math.round(dailyAvg))} / day</strong>
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F7F4EE] px-4 py-3">
                <span className="text-[#5E584F]">Delivery share</span>
                <strong className="font-semibold text-[#532F30] tabular-nums">{deliverySharePct}% · {formatPrice(deliveryTotal)}</strong>
              </div>
            </div>
          </div>
        </Section>
      </div>

      <Section
        title={
          <span className="inline-flex items-center gap-2">
            <Flame size={15} className="text-[#532F30]" />
            Weekday demand
          </span>
        }
        note={
          peakWeekday && peakWeekday.revenue > 0
            ? `${peakWeekday.full} brought your highest sales this month (${formatPrice(peakWeekday.revenue)} from ${peakWeekday.orders} ${peakWeekday.orders === 1 ? 'order' : 'orders'}).`
            : 'Completed sales grouped by day of the week.'
        }
        className="mb-6"
        delay={300}
      >
        <div className="grid grid-cols-2 gap-2.5 p-5 sm:grid-cols-4 sm:p-6 lg:grid-cols-7">
          {weekdayStats.map((day, index) => (
            <div
              key={day.short}
              className={`admin-card-enter rounded-xl border p-3 transition-transform duration-200 hover:-translate-y-0.5 ${weekdayTileTone(day.revenue)}`}
              style={{ animationDelay: `${120 + index * 35}ms` }}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] font-semibold uppercase tracking-wide opacity-80">
                <span>{day.short}</span>
                <span className="tabular-nums">{day.orders}</span>
              </div>
              <p className="mt-2 font-serif text-lg font-medium leading-tight tabular-nums">
                {day.revenue > 0 ? compactCurrency(day.revenue) : '৳0'}
              </p>
              <p className="mt-0.5 text-[10px] opacity-75 tabular-nums">
                {day.orders === 1 ? '1 order' : `${day.orders} orders`}
              </p>
            </div>
          ))}
        </div>
      </Section>

      <div className="mb-6 grid gap-6 xl:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
        <Section
          title="Income breakdown"
          note="Product sales and delivery charges are shown separately."
          aside={<span className="rounded-full bg-[#F3EFE7] px-2.5 py-1 text-xs font-medium text-[#5E5A52] tabular-nums">{visibleCategories.length} categories</span>}
          delay={340}
        >
          {visibleCategories.length ? (
            <>
              {positiveCategories.length > 0 && (
                <div className="border-b border-[#EEEAE0] bg-[#FCFAF6] px-5 py-4 sm:px-6">
                  <div
                    className="flex h-3 gap-[3px] overflow-hidden rounded-full bg-[#EFEBE1]"
                    onMouseLeave={() => setHoveredCategory(null)}
                  >
                    {positiveCategories.map((category, index) => {
                      const pct = (category.revenue / positiveCatSum) * 100
                      const dimmed = hoveredCategory && hoveredCategory !== category.id
                      return (
                        <span
                          key={category.id}
                          onMouseEnter={() => setHoveredCategory(category.id)}
                          title={`${category.label}: ${formatPrice(category.revenue)} (${Math.round(pct)}%)`}
                          className="admin-bar-fill h-full cursor-pointer transition-opacity duration-200 first:rounded-l-full last:rounded-r-full"
                          style={{
                            width: `${pct}%`,
                            background: category.color,
                            opacity: dimmed ? 0.3 : 1,
                            animationDelay: `${100 + index * 45}ms`,
                          }}
                        />
                      )
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 border-b border-[#EEEAE0] bg-[#FBFAF7] px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-[#6B665C] sm:px-6">
                <span>Product / charge</span>
                <span className="text-right">Orders / units</span>
                <span className="min-w-24 text-right">Amount</span>
              </div>

              {visibleCategories.map((category, index) => {
                const sharePct = category.revenue > 0 ? Math.round((category.revenue / positiveCatSum) * 100) : 0
                const barWidth = category.revenue > 0 ? Math.max(5, (category.revenue / topCategoryRev) * 100) : 0
                const highlighted = hoveredCategory === category.id
                return (
                  <div
                    key={category.id}
                    onMouseEnter={() => setHoveredCategory(category.id)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    className={`grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-[#EEEAE0] px-5 py-3.5 transition-colors duration-200 last:border-0 sm:px-6 ${
                      highlighted ? 'bg-[#F8F4EC]' : 'hover:bg-[#FAF8F3]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="size-2 shrink-0 rounded-full" style={{ background: category.color }} />
                        <span className="truncate text-sm font-medium text-[#2A2824]">{category.label}</span>
                        {sharePct > 0 && (
                          <span className="rounded-full bg-[#F2EEE6] px-1.5 py-0.5 text-[10px] font-semibold text-[#6B665C] tabular-nums">
                            {sharePct}%
                          </span>
                        )}
                      </div>
                      {barWidth > 0 && (
                        <div className="mt-1.5 h-1.5 max-w-[200px] overflow-hidden rounded-full bg-[#EFEBE1]">
                          <span
                            className="admin-bar-fill block h-full rounded-full"
                            style={{ width: `${barWidth}%`, background: category.color, animationDelay: `${140 + index * 40}ms` }}
                          />
                        </div>
                      )}
                    </div>
                    <span className="text-right text-xs text-[#6B665C] tabular-nums">{category.orders.size} / {category.units || '—'}</span>
                    <span className="min-w-24 text-right text-sm font-semibold text-[#2A2824] tabular-nums">{formatPrice(category.revenue)}</span>
                  </div>
                )
              })}
            </>
          ) : (
            <p className="p-6 text-sm text-[#6B665C]">No completed orders for this month.</p>
          )}

          <div className="space-y-2 border-t border-[#D9D4C7] bg-[#FBFAF7] px-5 py-4 text-sm sm:px-6">
            <div className="flex justify-between gap-3">
              <span>Income without delivery</span>
              <span className="font-semibold tabular-nums">{formatPrice(revenueWithoutDelivery)}</span>
            </div>
            <div className="flex justify-between gap-3 text-[#6B665C]">
              <span>Delivery charge</span>
              <span className="tabular-nums">{formatPrice(deliveryTotal)}</span>
            </div>
            <div className="flex justify-between gap-3 border-t border-[#E6E2D8] pt-2 font-semibold">
              <span>Total income with delivery</span>
              <span className="text-[#532F30] tabular-nums">{formatPrice(totalRevenue)}</span>
            </div>
          </div>
        </Section>

        <Section
          title="Daily revenue"
          note={`প্রতিদিনের completed order ও amount · ${monthLabel(selectedMonth)}`}
          aside={<PackageCheck size={17} className="text-[#532F30]" />}
          delay={390}
        >
          <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 border-b border-[#EEEAE0] bg-[#FBFAF7] px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-[#6B665C] sm:px-6">
            <span>Date</span>
            <span className="text-right">Orders</span>
            <span className="min-w-24 text-right">With / without delivery</span>
          </div>
          <div className="max-h-[520px] overflow-y-auto">
            {days.map(({ date, count, total, withoutDelivery }) => {
              const barPct = total > 0 ? Math.max(6, (total / maxDailyTotal) * 100) : 0
              const isToday = dateKey(date) === dateKey(now) && isCurrentMonth
              return (
                <div
                  key={dateKey(date)}
                  className={`grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-[#EEEAE0] px-5 py-3 transition-colors duration-150 last:border-0 sm:px-6 ${
                    isToday ? 'bg-[#F8F5EE]/70' : 'hover:bg-[#FAF8F3]'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="text-sm font-medium text-[#2A2824]">
                      {date.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' })}
                      {isToday && (
                        <span className="ml-2 rounded-full bg-[#E0EBDD] px-2 py-0.5 text-[10px] font-semibold text-[#2F5230]">
                          Today
                        </span>
                      )}
                    </span>
                    {barPct > 0 && (
                      <div className="mt-1.5 h-1 max-w-[140px] overflow-hidden rounded-full bg-[#EFEBE1]">
                        <span
                          className="admin-bar-fill block h-full rounded-full bg-gradient-to-r from-[#532F30] to-[#874B4E]"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    )}
                  </div>
                  <span className="text-right text-sm text-[#6B665C] tabular-nums">{count}</span>
                  <span className="min-w-24 text-right text-xs font-semibold leading-5 tabular-nums">
                    {formatPrice(total)}
                    <span className="block font-normal text-[#6B665C]">{formatPrice(withoutDelivery)}</span>
                  </span>
                </div>
              )
            })}
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-[#D9D4C7] bg-[#FBFAF7] px-5 py-4 text-sm font-semibold sm:px-6">
            <span>
              Month total
              <br />
              <span className="font-normal text-[#6B665C]">With / without delivery</span>
            </span>
            <span className="text-right tabular-nums">
              {formatPrice(totalRevenue)}
              <span className="block font-normal text-[#6B665C]">{formatPrice(revenueWithoutDelivery)}</span>
            </span>
          </div>
        </Section>
      </div>

      <p className="text-xs text-[#6B665C]">
        Only completed orders are included. Income without delivery subtracts the recorded delivery charge from the order total; rush and other charges remain included.
      </p>
    </div>
  )
}
