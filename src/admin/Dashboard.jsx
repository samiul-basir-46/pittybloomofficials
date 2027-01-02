import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  ClipboardList,
  Clock3,
  Flame,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react'
import useAsync from '../shared/hooks/useAsync'
import useOrders from '../shared/hooks/useOrders'
import { getOrderSettings } from '../shared/services/contentService'
import { watchVisitorStats } from '../shared/services/visitorAnalytics'
import { formatPrice } from '../shared/utils/format'
import { itemCategory } from '../shared/utils/orderCategory'
import { ACTIVE_STATUSES, compareByDelivery, getUrgency } from '../shared/utils/urgency'
import { relativeTime } from './adminCharts'
import { localDateKey } from './adminFormatters'
import { OrderStatusPill as StatusPill } from './orderUi'
import { HeroRevenueCard, KpiCard, OrdersChart, Panel } from './analytics/DashboardWidgets'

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

const validDate = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}
const isSameDay = (value, day) => {
  const date = validDate(value)
  return Boolean(date) && localDateKey(date) === localDateKey(day)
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
