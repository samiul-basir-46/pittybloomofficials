import { useMemo, useState } from 'react'
import { CalendarDays, CheckCircle2, PackageCheck, Wallet } from 'lucide-react'
import useOrders from '../shared/hooks/useOrders'
import { itemCategory } from '../shared/utils/orderCategory'
import { formatPrice } from '../shared/utils/format'

const CATEGORIES = [
  ['magazine', 'Magazine'], ['frame', 'Frame'], ['polaroids', 'Polaroids'], ['song-book', 'Song Book'],
  ['mini-magazine', 'Mini Pocket Magazine'], ['photo-strip', 'Photo Strip'], ['sticker', 'Sticker'],
  ['gift-card', 'Gift Card'], ['wish-card', 'Wish Card'], ['addon', 'Add-ons'], ['other', 'Other'], ['extras', 'Other charges'], ['delivery', 'Delivery charge'],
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

function SummaryCard({ label, value, note, icon: Icon }) {
  return <article className="rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9] p-5">
    <div className="flex items-center justify-between gap-2"><span className="text-sm text-[#6B665C]">{label}</span><span className="grid size-10 place-items-center rounded-xl bg-[#F1E6E4] text-[#532F30]"><Icon size={19} /></span></div>
    <p className="my-3 font-serif text-3xl font-medium">{value}</p>
    <p className="text-xs text-[#6B665C]">{note}</p>
  </article>
}

function Section({ title, note, children, aside }) {
  return <section className="overflow-hidden rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9]">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEEAE0] px-5 py-4 sm:px-6">
      <div><h2 className="font-semibold">{title}</h2>{note && <p className="mt-1 text-xs text-[#6B665C]">{note}</p>}</div>{aside}
    </div>{children}
  </section>
}

export default function RevenuePage() {
  const { data, loading, error } = useOrders()
  const now = useMemo(() => new Date(), [])
  const currentMonth = monthKey(now)
  const [selectedMonth, setSelectedMonth] = useState(currentMonth)
  const completed = (data ?? []).filter((order) => order.status === 'Delivered' && orderDate(order))
  const monthOptions = [...new Set([currentMonth, ...completed.map((order) => monthKey(orderDate(order)))])].sort().reverse()
  const selectedOrders = completed.filter((order) => monthKey(orderDate(order)) === selectedMonth)
  const totalRevenue = selectedOrders.reduce((sum, order) => sum + (Number(order.total) || 0), 0)
  const deliveryTotal = selectedOrders.reduce((sum, order) => sum + deliveryAmount(order), 0)
  const revenueWithoutDelivery = totalRevenue - deliveryTotal

  const categoryStats = CATEGORIES.map(([id, label]) => ({ id, label, revenue: 0, orders: new Set(), units: 0 }))
  const categoryById = new Map(categoryStats.map((item) => [item.id, item]))
  for (const order of selectedOrders) {
    let itemsTotal = 0
    const seenCategories = new Set()
    for (const item of order.items ?? []) {
      const amount = (Number(item.price) || 0) * (Number(item.qty) || 1)
      itemsTotal += amount
      const id = item.kind === 'addon' ? 'addon' : itemCategory(item) || 'other'
      const category = categoryById.get(id) ?? categoryById.get('other')
      category.revenue += amount
      category.units += Number(item.qty) || 1
      seenCategories.add(category.id)
    }
    const delivery = deliveryAmount(order)
    const otherCharges = (Number(order.total) || 0) - itemsTotal - delivery
    if (otherCharges) {
      categoryById.get('extras').revenue += otherCharges
      seenCategories.add('extras')
    }
    if (delivery) {
      categoryById.get('delivery').revenue += delivery
      seenCategories.add('delivery')
    }
    for (const id of seenCategories) categoryById.get(id).orders.add(order.id)
  }
  const visibleCategories = categoryStats.filter((category) => category.revenue !== 0 || category.orders.size > 0)
  const lastDay = selectedMonth === currentMonth
    ? now.getDate()
    : new Date(Number(selectedMonth.slice(0, 4)), Number(selectedMonth.slice(5, 7)), 0).getDate()
  const [year, month] = selectedMonth.split('-').map(Number)
  const days = Array.from({ length: lastDay }, (_, index) => {
    const date = new Date(year, month - 1, lastDay - index)
    const dayOrders = selectedOrders.filter((order) => dateKey(orderDate(order)) === dateKey(date))
    const total = dayOrders.reduce((sum, order) => sum + (Number(order.total) || 0), 0)
    const delivery = dayOrders.reduce((sum, order) => sum + deliveryAmount(order), 0)
    return { date, count: dayOrders.length, total, withoutDelivery: total - delivery }
  })

  if (loading && !data) return <p className="py-10 text-center text-sm text-[#6B665C]">Loading revenue…</p>
  if (error) return <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Revenue data could not be loaded. Please refresh the page.</p>

  return <div className="mx-auto max-w-[1240px] pb-8 text-[#2A2824]">
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="font-serif text-[34px] font-medium leading-tight">Revenue</h1><p className="mt-1 text-sm text-[#6B665C]">Sales overview and product breakdown</p></div>
      <label className="flex items-center gap-2 rounded-xl border border-[#D9D4C7] bg-[#FDFCF9] px-3 py-2 text-sm">
        <CalendarDays size={17} className="text-[#532F30]" /><span className="sr-only">Choose revenue month</span>
        <select aria-label="Choose revenue month" value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)} className="min-h-8 bg-transparent font-medium outline-none">
          {monthOptions.map((key) => <option key={key} value={key}>{monthLabel(key)}</option>)}
        </select>
      </label>
    </header>

    <section className="mb-6 grid gap-4 sm:grid-cols-2" aria-label="Revenue summary">
      <SummaryCard label="Total income · delivery included" value={formatPrice(totalRevenue)} note={`${selectedOrders.length} completed orders · ${monthLabel(selectedMonth)}`} icon={Wallet} />
      <SummaryCard label="Income · delivery excluded" value={formatPrice(revenueWithoutDelivery)} note={`Delivery charge: ${formatPrice(deliveryTotal)}`} icon={CheckCircle2} />
    </section>

    <div className="mb-6 grid gap-6 xl:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)]">
      <Section title="Income breakdown" note="Product sales and delivery charges are shown separately." aside={<span className="text-xs text-[#6B665C]">{visibleCategories.length} categories</span>}>
        {visibleCategories.length ? <>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 border-b border-[#EEEAE0] bg-[#FBFAF7] px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-[#6B665C] sm:px-6"><span>Product / charge</span><span className="text-right">Orders / units</span><span className="min-w-24 text-right">Amount</span></div>
          {visibleCategories.map((category) => <div key={category.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-[#EEEAE0] px-5 py-3.5 last:border-0 sm:px-6"><span className="text-sm font-medium">{category.label}</span><span className="text-right text-xs text-[#6B665C]">{category.orders.size} / {category.units || '—'}</span><span className="min-w-24 text-right text-sm font-semibold">{formatPrice(category.revenue)}</span></div>)}
        </> : <p className="p-6 text-sm text-[#6B665C]">No completed orders for this month.</p>}
        <div className="space-y-2 border-t border-[#D9D4C7] bg-[#FBFAF7] px-5 py-4 text-sm sm:px-6"><div className="flex justify-between gap-3"><span>Income without delivery</span><span className="font-semibold">{formatPrice(revenueWithoutDelivery)}</span></div><div className="flex justify-between gap-3 text-[#6B665C]"><span>Delivery charge</span><span>{formatPrice(deliveryTotal)}</span></div><div className="flex justify-between gap-3 border-t border-[#E6E2D8] pt-2 font-semibold"><span>Total income with delivery</span><span>{formatPrice(totalRevenue)}</span></div></div>
      </Section>

      <Section title="Daily revenue" note={`প্রতিদিনের completed order ও amount · ${monthLabel(selectedMonth)}`} aside={<PackageCheck size={17} className="text-[#532F30]" />}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-3 border-b border-[#EEEAE0] bg-[#FBFAF7] px-5 py-3 text-[11px] font-semibold uppercase tracking-wide text-[#6B665C] sm:px-6"><span>Date</span><span className="text-right">Orders</span><span className="min-w-24 text-right">With / without delivery</span></div>
        <div className="max-h-[520px] overflow-y-auto">
          {days.map(({ date, count, total, withoutDelivery }) => <div key={dateKey(date)} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-[#EEEAE0] px-5 py-3 last:border-0 sm:px-6"><span className="text-sm font-medium">{date.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' })}{dateKey(date) === dateKey(now) && selectedMonth === currentMonth && <span className="ml-2 rounded-full bg-[#E0EBDD] px-2 py-1 text-[10px] font-semibold text-[#2F5230]">Today</span>}</span><span className="text-right text-sm text-[#6B665C]">{count}</span><span className="min-w-24 text-right text-xs font-semibold leading-5">{formatPrice(total)}<span className="block font-normal text-[#6B665C]">{formatPrice(withoutDelivery)}</span></span></div>)}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-[#D9D4C7] bg-[#FBFAF7] px-5 py-4 text-sm font-semibold sm:px-6"><span>Month total<br /><span className="font-normal text-[#6B665C]">With / without delivery</span></span><span className="text-right">{formatPrice(totalRevenue)}<span className="block font-normal text-[#6B665C]">{formatPrice(revenueWithoutDelivery)}</span></span></div>
      </Section>
    </div>
    <p className="text-xs text-[#6B665C]">Only completed orders are included. Income without delivery subtracts the recorded delivery charge from the order total; rush and other charges remain included.</p>
  </div>
}
