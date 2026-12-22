import { useEffect, useId, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  ClipboardList,
  Clock3,
  Flame,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from 'lucide-react'
import useAsync from '../shared/hooks/useAsync'
import useOrders from '../shared/hooks/useOrders'
import { getOrderSettings } from '../shared/services/contentService'
import { watchVisitorStats } from '../shared/services/visitorAnalytics'
import { formatPrice } from '../shared/utils/format'
import { itemCategory } from '../shared/utils/orderCategory'
import { ACTIVE_STATUSES, compareByDelivery, getUrgency } from '../shared/utils/urgency'
import { InlineSparkline, relativeTime, smoothSvgPath, useCountUp } from './adminCharts'

const PIPELINE_STAGES = [
  { id: 'pending', label: 'Pending', color: '#B8892B', badgeBg: 'bg-[#F3E9CF]', badgeText: 'text-[#6B531A]' },
  { id: 'dispatched', label: 'Dispatched', color: '#4F7491', badgeBg: 'bg-[#E1E8EE]', badgeText: 'text-[#33495C]' },
  { id: 'completed', label: 'Completed', color: '#4D8A4F', badgeBg: 'bg-[#E0EBDD]', badgeText: 'text-[#2F5230]' },
  { id: 'cancelled', label: 'Cancelled', color: '#9A958A', badgeBg: 'bg-[#ECE9E3]', badgeText: 'text-[#5E5A52]' },
]

const CATEGORIES = [
  { id: 'magazine', label: 'Magazine' },
  { id: 'frame', label: 'Frame' },
  { id: 'polaroids', label: 'Polaroids' },
  { id: 'song-book', label: 'Song Book' },
  { id: 'mini-magazine', label: 'Mini Magazine' },
  { id: 'photo-strip', label: 'Photo Strip' },
  { id: 'sticker', label: 'Sticker' },
  { id: 'gift-card', label: 'Gift Card' },
  { id: 'wish-card', label: 'Wish Card' },
]

const CATEGORY_LABELS = new Map(CATEGORIES.map((entry) => [entry.id, entry.label]))

const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const validDate = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}
const isSameDay = (value, day) => {
  const date = validDate(value)
  return Boolean(date) && dateKey(date) === dateKey(day)
}
const itemsText = (items = []) => {
  const counts = new Map()
  for (const item of items) {
    const id = itemCategory(item)
    const label = CATEGORY_LABELS.get(id) || item.name || 'Other'
    counts.set(label, (counts.get(label) || 0) + (Number(item.qty) || 1))
  }
  return [...counts].map(([name, qty]) => `${name}${qty > 1 ? ` × ${qty}` : ''}`).join(', ') || 'No items'
}
const orderLink = (order) => `/admin/orders/${encodeURIComponent(order.id)}`

const percentageDelta = (today, yesterday) => {
  if (!yesterday) {
    if (!today) return { label: '0%', tone: 'neutral' }
    return { label: `+${today} new`, tone: 'positive' }
  }
  const percent = Math.round(((today - yesterday) / yesterday) * 100)
  return {
    label: `${percent > 0 ? '+' : ''}${percent}%`,
    tone: percent > 0 ? 'positive' : percent < 0 ? 'negative' : 'neutral',
  }
}

const compactCurrency = (amount) => {
  if (amount >= 100000) return `৳${(amount / 1000).toFixed(0)}k`
  if (amount >= 1000) {
    const k = amount / 1000
    return `৳${Number.isInteger(k) ? k : k.toFixed(1)}k`
  }
  return `৳${Math.round(amount)}`
}

const niceMax = (peak, isCurrency) => {
  if (!isCurrency) return Math.max(4, Math.ceil(peak / 4) * 4)
  if (peak <= 0) return 1000
  const magnitude = Math.pow(10, Math.floor(Math.log10(peak)))
  const normalized = peak / magnitude
  const step = normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10
  return Math.max(500, Math.ceil(peak / (magnitude * step * 0.25)) * (magnitude * step * 0.25))
}

const PILL_TONES = {
  positive: 'bg-[#E5F0E4] text-[#2F5230]',
  negative: 'bg-[#F7E4E0] text-[#8F3A31]',
  warning: 'bg-[#F4EAD2] text-[#7A5915]',
  info: 'bg-[#E3EAF0] text-[#33495C]',
  neutral: 'bg-[#EFECE4] text-[#5E5A52]',
}

function Panel({ title, subtitle, aside, children, className = '', delay = 0 }) {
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

function HeroRevenueCard({ revenue, completedCount, avg7d, delay = 0 }) {
  const animated = useCountUp(revenue, 680)
  const ratio = avg7d > 0 ? Math.round((revenue / avg7d) * 100) : (revenue > 0 ? 100 : 0)
  const barWidth = Math.min(100, Math.max(revenue > 0 ? 8 : 0, ratio))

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
        <span
          className="admin-bar-fill block h-full rounded-full bg-gradient-to-r from-[#EBD5CE] to-[#FDFCF9]"
          style={{ width: `${barWidth}%`, animationDelay: '180ms' }}
        />
      </div>
    </article>
  )
}

function KpiCard({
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
          <div className="font-serif text-[34px] font-medium leading-[1.12] text-[#2A2824] tabular-nums">
            {renderedValue}
          </div>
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

function OrdersChart({ orders, now, range, metric }) {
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
      const revenue = matched.reduce((sum, order) => (
        order.status === 'Cancelled' ? sum : sum + (Number(order.total) || 0)
      ), 0)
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
  const maxVal = niceMax(Math.max(...buckets.map((item) => item.value), 0), isRevenue)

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
  const areaPath = coords.length
    ? `${linePath} L ${coords[coords.length - 1][0].toFixed(1)},${baseY} L ${coords[0][0].toFixed(1)},${baseY} Z`
    : ''
  const ticks = [0, maxVal / 2, maxVal]
  const avgY = y(avgValue)
  const colBandWidth = buckets.length > 1 ? Math.max(14, Math.min(44, spanX / buckets.length * 0.72)) : 36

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
      <div
        key={`${range}-${metric}`}
        className="admin-value-flash mb-3.5 flex flex-wrap items-center gap-x-6 gap-y-1.5 rounded-xl bg-[#F7F4EE] px-4 py-3 text-[13px]"
      >
        <div>
          <span className="text-[#6B665C]">Total </span>
          <strong className="font-semibold text-[#2A2824] tabular-nums">
            {isRevenue ? formatPrice(totalValue) : `${totalOrders} orders`}
          </strong>
        </div>
        <div>
          <span className="text-[#6B665C]">{range === 'year' ? 'Monthly avg ' : 'Daily avg '}</span>
          <strong className="font-semibold text-[#2A2824] tabular-nums">
            {isRevenue ? formatPrice(Math.round(avgValue)) : avgValue.toFixed(1)}
          </strong>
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
        className="h-auto w-full overflow-visible select-none"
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
            <text x={padRight - 23} y={Math.max(topY + 13, avgY + 3)} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#FDFCF9">
              AVG
            </text>
          </g>
        )}

        {areaPath && <path d={areaPath} fill={`url(#${areaGradId})`} className="admin-area-in" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="#532F30"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="admin-line-draw"
          />
        )}

        {hovered != null && (
          <rect
            x={activeX - colBandWidth / 2}
            y={topY}
            width={colBandWidth}
            height={baseY - topY}
            rx="8"
            fill="#532F30"
            opacity="0.065"
            pointerEvents="none"
            style={{ transition: 'x 0.16s ease-out' }}
          />
        )}

        {buckets.map((bucket, index) => {
          const cx = x(index)
          const cy = y(bucket.value)
          const isLast = index === buckets.length - 1
          const isHovered = hovered === index
          const showLabel = range !== 'month' || index === 0 || index === buckets.length - 1 || index % 5 === 0
          return (
            <g
              key={`${dateKey(bucket.date)}-${range}-${metric}`}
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
                <text
                  x={cx}
                  y={baseY + 26}
                  textAnchor="middle"
                  fontSize="12"
                  fill={isHovered ? '#532F30' : '#6B665C'}
                  fontWeight={isHovered || isLast ? '600' : '400'}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {bucket.label}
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
              {isRevenue ? formatPrice(active.revenue) : `${active.count} ${active.count === 1 ? 'order' : 'orders'}`}
            </text>
            {avgDeltaPct !== null && (
              <text
                x={tooltipX + tooltipW - 13}
                y={tooltipY + 21}
                textAnchor="end"
                fontSize="11.5"
                fontWeight="600"
                fill={avgDeltaPct >= 0 ? '#A9D9AA' : '#F2B8B0'}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {avgDeltaPct >= 0 ? `+${avgDeltaPct}%` : `${avgDeltaPct}%`} avg
              </text>
            )}
            <text x={tooltipX + 13} y={tooltipY + 40} fontSize="11.5" fill="#DFDBD2" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {isRevenue ? `${active.count} ${active.count === 1 ? 'order' : 'orders'} (excl. cancelled)` : `Sales ${formatPrice(active.revenue)}`}
            </text>
            <text x={tooltipX + 13} y={tooltipY + 56} fontSize="11" fill="#C4BFB5">
              {active.longLabel}
            </text>
          </g>
        )}
      </svg>
    </div>
  )
}

function StatusPill({ status }) {
  const cfg = status === 'Shipped'
    ? { bg: 'bg-[#E1E8EE] text-[#33495C]', dot: '#4F7491', label: 'Dispatched' }
    : status === 'Delivered'
      ? { bg: 'bg-[#E0EBDD] text-[#2F5230]', dot: '#4D8A4F', label: 'Completed' }
      : status === 'Cancelled'
        ? { bg: 'bg-[#ECE9E3] text-[#5E5A52]', dot: '#9A958A', label: 'Cancelled' }
        : { bg: 'bg-[#F3E9CF] text-[#6B531A]', dot: '#B8892B', label: status === 'New' || status === 'Confirmed' || status === 'In production' ? 'Pending' : status }

  return (
    <span className={`pill inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${cfg.bg}`}>
      <span className="size-1.5 rounded-full" style={{ background: cfg.dot }} aria-hidden="true" />
      {cfg.label}
    </span>
  )
}

export default function Dashboard() {
  const [visitorStats, setVisitorStats] = useState(null)
  useEffect(() => watchVisitorStats(setVisitorStats, (err) => console.warn('[VisitorStats]', err)), [])
  const ordersQuery = useOrders()
  const settingsQuery = useAsync(getOrderSettings)
  const now = useMemo(() => new Date(), [])
  const [chartRange, setChartRange] = useState('7d')
  const [chartMetric, setChartMetric] = useState('orders')
  const [hoveredStage, setHoveredStage] = useState(null)

  const orders = ordersQuery.data ?? []
  const settings = settingsQuery.data ?? {}

  const yesterday = useMemo(() => {
    const d = new Date(now)
    d.setDate(d.getDate() - 1)
    return d
  }, [now])

  const last7Days = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const d = new Date(now)
    d.setHours(0, 0, 0, 0)
    d.setDate(d.getDate() - (6 - index))
    return d
  }), [now])

  const todayOrders = orders.filter((order) => isSameDay(order.createdAt, now))
  const yesterdayOrders = orders.filter((order) => isSameDay(order.createdAt, yesterday))
  const pending = orders.filter((order) => ACTIVE_STATUSES.includes(order.status))
  const dispatched = orders.filter((order) => order.status === 'Shipped')
  const completed = orders.filter((order) => order.status === 'Delivered')
  const cancelled = orders.filter((order) => order.status === 'Cancelled')
  const completedToday = completed.filter((order) => isSameDay(order.completedAt || order.statusUpdatedAt || order.createdAt, now))
  const revenueToday = completedToday.reduce((total, order) => total + (Number(order.total) || 0), 0)
  const dispatchedToday = dispatched.filter((order) => isSameDay(order.statusUpdatedAt, now)).length

  // 7-day sparklines & daily revenue baseline
  const ordersSpark7d = last7Days.map((day) => orders.filter((order) => isSameDay(order.createdAt, day)).length)
  const pendingSpark7d = last7Days.map((day) => pending.filter((order) => isSameDay(order.createdAt, day)).length)
  const dispatchedSpark7d = last7Days.map((day) => orders.filter((order) => (order.status === 'Shipped' || order.status === 'Delivered') && isSameDay(order.statusUpdatedAt || order.createdAt, day)).length)
  const completedRev7d = last7Days.map((day) => completed
    .filter((order) => isSameDay(order.completedAt || order.statusUpdatedAt || order.createdAt, day))
    .reduce((sum, order) => sum + (Number(order.total) || 0), 0))
  const avgDailyRev7d = completedRev7d.reduce((sum, val) => sum + val, 0) / 7

  const urgency = (order) => getUrgency(order, settings, now)
  const overdue = pending.filter((order) => urgency(order).level === 'overdue').length
  const urgent = pending.filter((order) => urgency(order).level === 'urgent').length
  const urgentCount = overdue + urgent

  const pipelineCounts = {
    pending: pending.length,
    dispatched: dispatched.length,
    completed: completed.length,
    cancelled: cancelled.length,
  }
  const pipelineTotal = pending.length + dispatched.length + completed.length + cancelled.length

  const categoryCounts = useMemo(() => {
    const mapped = CATEGORIES.map((category) => ({
      ...category,
      count: orders.filter((order) => (order.items || []).some((item) => itemCategory(item) === category.id)).length,
    }))
    const active = mapped.filter((item) => item.count > 0).sort((a, b) => b.count - a.count)
    return active.length ? active.slice(0, 7) : mapped.slice(0, 6)
  }, [orders])

  const totalCategoryHits = Math.max(1, categoryCounts.reduce((sum, item) => sum + item.count, 0))
  const topCategory = Math.max(1, ...categoryCounts.map((category) => category.count))

  const urgentOrders = [...pending]
    .filter((order) => ['overdue', 'urgent'].includes(urgency(order).level))
    .sort((a, b) => compareByDelivery(a, b, settings, now))
    .slice(0, 4)

  const recentOrders = [...orders]
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 5)

  const todayDelta = percentageDelta(todayOrders.length, yesterdayOrders.length)
  const chartPeriodLabel = chartRange === '7d' ? 'Last 7 days' : chartRange === 'month' ? 'This month' : 'This year'
  const todayText = now.toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' })

  if (ordersQuery.loading && !ordersQuery.data) {
    return (
      <div className="mx-auto max-w-[1500px] space-y-5 pb-8">
        <div className="h-14 w-64 animate-pulse rounded-xl bg-[#EAE5DB]" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="h-36 animate-pulse rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9]" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9]" />
      </div>
    )
  }
  if (ordersQuery.error) {
    return (
      <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        The dashboard could not load orders. Please refresh the page.
      </p>
    )
  }

  return (
    <div className="dashboard-page mx-auto max-w-[1500px] pb-8 text-[#2A2824]">
      <header className="admin-card-enter mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="m-0 font-serif text-[32px] font-medium leading-tight tracking-[-0.01em] sm:text-[36px]">Dashboard</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#6B665C]">
            <span className="inline-flex items-center gap-2 font-medium text-[#2A2824]">
              <span className="admin-live-dot bg-[#3B8B47] text-[#3B8B47]" aria-hidden="true" />
              {todayText}
            </span>
            <span className="text-[#C5BEB1]" aria-hidden="true">·</span>
            <span className="tabular-nums">
              {formatPrice(revenueToday)} completed today · {pending.length} pending
              {urgentCount > 0 ? ` · ${urgentCount} urgent` : ''}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/admin/revenue"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[#DDD7CB] bg-[#FDFCF9] px-4 text-sm font-medium text-[#2A2824] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C9C1B2] hover:bg-[#FAF7F1]"
          >
            <TrendingUp size={15} className="text-[#532F30]" />
            Revenue
          </Link>
          <Link
            to="/admin/orders"
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[#532F30] bg-[#532F30] px-4 text-sm font-medium text-[#FDFCF9] shadow-[0_6px_18px_rgba(83,47,48,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#462627] hover:shadow-[0_10px_24px_rgba(83,47,48,0.24)]"
          >
            View all orders
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </header>

      <section className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5" aria-label="Store overview">
        <HeroRevenueCard
          revenue={revenueToday}
          completedCount={completedToday.length}
          avg7d={avgDailyRev7d}
          delay={0}
        />
        <KpiCard
          label="Today’s orders"
          value={todayOrders.length}
          icon={ClipboardList}
          pillText={todayDelta.label}
          pillTone={todayDelta.tone}
          subText="vs yesterday"
          sparkValues={ordersSpark7d}
          sparkColor="#532F30"
          delay={55}
        />
        <KpiCard
          label="Pending dispatch"
          value={pending.length}
          icon={Clock3}
          pillText={urgentCount > 0 ? `${urgentCount} urgent` : 'All on track'}
          pillTone={urgentCount > 0 ? 'negative' : 'positive'}
          subText={urgentCount > 0 ? 'need quick action' : 'no overdue items'}
          sparkValues={pendingSpark7d}
          sparkColor="#B8892B"
          delay={110}
        />
        <KpiCard
          label="Dispatched"
          value={dispatched.length}
          icon={Truck}
          pillText={`+${dispatchedToday} today`}
          pillTone={dispatchedToday > 0 ? 'info' : 'neutral'}
          subText="in courier transit"
          sparkValues={dispatchedSpark7d}
          sparkColor="#4F7491"
          delay={165}
        />
        <KpiCard
          label="Visitors online"
          value={visitorStats?.online ?? '—'}
          isNumeric={typeof visitorStats?.online === 'number'}
          icon={Users}
          pillText={typeof visitorStats?.total === 'number' ? `${visitorStats.total.toLocaleString()} visits` : 'Live feed'}
          pillTone="positive"
          subText={
            visitorStats?.online > 0 && (visitorStats.ordering > 0 || visitorStats.browsing > 0)
              ? visitorStats.ordering > 0 && visitorStats.browsing > 0
                ? `${visitorStats.ordering} on order form · ${visitorStats.browsing} browsing`
                : visitorStats.ordering > 0
                  ? `${visitorStats.ordering} on order form right now`
                  : `${visitorStats.browsing} browsing storefront`
              : 'active on storefront'
          }
          live
          delay={220}
        />
      </section>

      <Panel
        title="Order pipeline"
        aside={
          <span className="rounded-full bg-[#F3EFE7] px-3 py-1 text-xs font-medium text-[#5E5A52] tabular-nums">
            {orders.length} total orders
          </span>
        }
        className="mb-5"
        delay={240}
      >
        <div
          className="my-1.5 mb-4 flex h-3.5 gap-[3px] overflow-hidden rounded-full bg-[#EFEBE1]"
          onMouseLeave={() => setHoveredStage(null)}
        >
          {PIPELINE_STAGES.map((stage, index) => {
            const count = pipelineCounts[stage.id]
            const pct = pipelineTotal ? (count / pipelineTotal) * 100 : 0
            if (pct <= 0) return null
            const dimmed = hoveredStage && hoveredStage !== stage.id
            return (
              <span
                key={stage.id}
                onMouseEnter={() => setHoveredStage(stage.id)}
                title={`${stage.label}: ${count} (${Math.round(pct)}%)`}
                className="admin-bar-fill h-full cursor-pointer transition-opacity duration-200 first:rounded-l-full last:rounded-r-full"
                style={{
                  width: `${pct}%`,
                  background: stage.color,
                  opacity: dimmed ? 0.35 : 1,
                  animationDelay: `${120 + index * 70}ms`,
                }}
              />
            )
          })}
        </div>
        <div className="flex flex-wrap gap-2.5 text-[13px]">
          {PIPELINE_STAGES.map((stage) => {
            const count = pipelineCounts[stage.id]
            const pct = pipelineTotal ? Math.round((count / pipelineTotal) * 100) : 0
            const active = hoveredStage === stage.id
            return (
              <button
                key={stage.id}
                type="button"
                onMouseEnter={() => setHoveredStage(stage.id)}
                onMouseLeave={() => setHoveredStage(null)}
                onFocus={() => setHoveredStage(stage.id)}
                onBlur={() => setHoveredStage(null)}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs transition-all duration-200 ${
                  active
                    ? 'border-[#D1C9B9] bg-[#F7F3EA] shadow-xs'
                    : 'border-transparent bg-[#F8F6F1] hover:border-[#E6E2D8]'
                }`}
              >
                <span className="size-2 rounded-full" style={{ background: stage.color }} />
                <span className="text-[#5E5A52]">{stage.label}</span>
                <b className="font-semibold text-[#2A2824] tabular-nums">{count}</b>
                <span className="text-[11px] text-[#8B8479] tabular-nums">{pct}%</span>
              </button>
            )
          })}
        </div>
      </Panel>

      <div className="mb-5 grid gap-5 xl:grid-cols-[minmax(0,1.62fr)_minmax(300px,1fr)]">
        <Panel
          title={`${chartMetric === 'revenue' ? 'Order value' : 'Orders'} · ${chartPeriodLabel}`}
          aside={
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-[#F1EDE4] p-1" role="group" aria-label="Chart metric">
                {[['orders', 'Orders'], ['revenue', 'Sales']].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={chartMetric === id}
                    onClick={() => setChartMetric(id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all duration-200 ${
                      chartMetric === id
                        ? 'bg-[#FDFCF9] text-[#532F30] shadow-xs'
                        : 'text-[#6B665C] hover:text-[#2A2824]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="inline-flex rounded-xl bg-[#F1EDE4] p-1" role="group" aria-label="Chart period">
                {[['7d', '7D'], ['month', 'Month'], ['year', 'Year']].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={chartRange === id}
                    onClick={() => setChartRange(id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all duration-200 ${
                      chartRange === id
                        ? 'bg-[#532F30] text-[#FDFCF9] shadow-xs'
                        : 'text-[#6B665C] hover:text-[#2A2824]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          }
          delay={280}
        >
          <OrdersChart key={`${chartRange}-${chartMetric}`} orders={orders} now={now} range={chartRange} metric={chartMetric} />
        </Panel>

        <Panel
          title="Orders by category"
          aside={<span className="text-xs text-[#7A7469] tabular-nums">Top {categoryCounts.length}</span>}
          delay={330}
        >
          <div className="space-y-3.5">
            {categoryCounts.map((category, index) => {
              const widthPct = category.count ? Math.max(6, (category.count / topCategory) * 100) : 0
              const sharePct = Math.round((category.count / totalCategoryHits) * 100)
              return (
                <div key={category.id} className="group">
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <span className="grid size-5 shrink-0 place-items-center rounded-md bg-[#F1E6E4] text-[11px] font-semibold text-[#532F30] tabular-nums">
                        {index + 1}
                      </span>
                      <span className="truncate font-medium text-[#2A2824]">{category.label}</span>
                    </span>
                    <span className="shrink-0 text-xs text-[#6B665C] tabular-nums">
                      <b className="font-semibold text-[#2A2824]">{category.count}</b> · {sharePct}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[#EFEBE1]">
                    <span
                      className="admin-bar-fill block h-full rounded-full bg-gradient-to-r from-[#532F30] to-[#874B4E] transition-opacity duration-200 group-hover:opacity-90"
                      style={{ width: `${widthPct}%`, animationDelay: `${160 + index * 55}ms` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel
          title={
            <span className="inline-flex items-center gap-2">
              <Flame size={15} className="text-[#8F3A31]" />
              Urgent orders
            </span>
          }
          aside={
            <Link to="/admin/orders?urgency=urgent&date=all" className="inline-flex items-center gap-1 text-[13px] font-medium text-[#532F30] hover:underline">
              View all <ArrowUpRight size={14} />
            </Link>
          }
          delay={380}
        >
          {urgentOrders.length ? (
            <div>
              {urgentOrders.map((order) => {
                const state = urgency(order)
                return (
                  <div
                    key={order.id}
                    className="group -mx-2 flex items-center gap-3 rounded-xl border-t border-[#EEEAE0] px-2.5 py-3 transition-colors duration-200 hover:bg-[#F8F5EE] first:border-0 first:pt-0 last:pb-0"
                  >
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${state.level === 'overdue' ? 'bg-[#F6DFDB] text-[#8F3A31]' : 'bg-[#F5E8CE] text-[#7A5915]'}`}>
                      {state.level === 'overdue' ? 'Overdue' : 'Urgent'}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">
                        <Link className="font-semibold text-[#532F30] hover:underline" to={orderLink(order)}>
                          #{order.id}
                        </Link>{' '}
                        · {order.customer?.name || 'Customer'}
                      </div>
                      <p className="truncate text-xs text-[#6B665C]">
                        {itemsText(order.items)}
                        {order.createdAt && <span className="text-[#958E82]"> · {relativeTime(order.createdAt, now)}</span>}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[11px] text-[#7A7469]">Due</p>
                      <p className="text-sm font-medium tabular-nums">
                        {state.date ? new Date(`${state.date}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) : 'No date'}
                      </p>
                    </div>
                    <Link
                      to={orderLink(order)}
                      aria-label={`Open order ${order.id}`}
                      className="grid size-7 shrink-0 place-items-center rounded-lg text-[#7A7469] opacity-60 transition-all duration-200 hover:bg-[#EFEAE0] hover:text-[#532F30] group-hover:opacity-100 sm:opacity-0"
                    >
                      <ArrowUpRight size={15} />
                    </Link>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-sm text-[#6B665C]">No urgent orders. You’re all caught up.</p>
          )}
        </Panel>

        <Panel
          title="Recent orders"
          aside={
            <Link to="/admin/orders?date=all" className="inline-flex items-center gap-1 text-[13px] font-medium text-[#532F30] hover:underline">
              View all <ArrowUpRight size={14} />
            </Link>
          }
          delay={430}
        >
          {recentOrders.length ? (
            <div>
              {recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="group -mx-2 flex items-center gap-3 rounded-xl border-t border-[#EEEAE0] px-2.5 py-3 transition-colors duration-200 hover:bg-[#F8F5EE] first:border-0 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">
                      <Link className="font-semibold text-[#532F30] hover:underline" to={orderLink(order)}>
                        #{order.id}
                      </Link>{' '}
                      · {order.customer?.name || 'Customer'}
                    </div>
                    <p className="truncate text-xs text-[#6B665C]">
                      {itemsText(order.items)}
                      {order.createdAt && <span className="text-[#958E82]"> · {relativeTime(order.createdAt, now)}</span>}
                    </p>
                  </div>
                  <StatusPill status={order.status} />
                  <span className="min-w-[66px] shrink-0 text-right text-sm font-semibold text-[#2A2824] tabular-nums">
                    {formatPrice(order.total)}
                  </span>
                  <Link
                    to={orderLink(order)}
                    aria-label={`Open order ${order.id}`}
                    className="grid size-7 shrink-0 place-items-center rounded-lg text-[#7A7469] opacity-60 transition-all duration-200 hover:bg-[#EFEAE0] hover:text-[#532F30] group-hover:opacity-100 sm:opacity-0"
                  >
                    <ArrowUpRight size={15} />
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-[#6B665C]">No orders yet.</p>
          )}
        </Panel>
      </div>
    </div>
  )
}
