import { useMemo, useState } from 'react'
import { Award, CalendarDays, CheckCircle2, Flame, PackageCheck, ShoppingBag } from 'lucide-react'
import useOrders from '../shared/hooks/useOrders'
import { formatPrice } from '../shared/utils/format'
import { itemCategory } from '../shared/utils/orderCategory'
import { RadialTickGauge } from './adminCharts'
import { compactCurrency, localDateKey as dateKey, monthKey } from './adminFormatters'
import { DailyRevenueChart, HeroIncomeCard, MetricCard, Section } from './analytics/RevenueWidgets'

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
