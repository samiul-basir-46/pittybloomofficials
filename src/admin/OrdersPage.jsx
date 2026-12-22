import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { itemCategory } from '../shared/utils/orderCategory'
import { Search, ClipboardList, ChevronDown, Check, LoaderCircle, Plus, CalendarDays, SlidersHorizontal, Truck, X } from 'lucide-react'
import useAsync from '../shared/hooks/useAsync'
import useOrders from '../shared/hooks/useOrders'
import { getOrderSettings, ordersApi } from '../shared/services/contentService'
import { formatPrice } from '../shared/utils/format'
import { compactDate, getUrgency } from '../shared/utils/urgency'
import { PAYMENT_STATUS, paymentSummaryFor } from '../shared/utils/advancePayment'
import { courierStatusMeta, normalizeCourierStatus } from '../shared/utils/steadfastTracking'
import { inputClass } from './classes'
import { CopyButton } from './orderUi'
import { groupedOrderSummaries } from './orderSummary'

const CATEGORY_TABS = [
  ['magazine', 'Magazine'], ['song-book', 'Song Book'], ['frame', 'Frame'], ['polaroids', 'Polaroids'], ['photo-strip', 'Photo Strip'], ['sticker', 'Sticker'], ['mini-magazine', 'Mini Pocket Magazine'], ['gift-card', 'Gift Card'], ['wish-card', 'Wish Card'],
].map(([id, label]) => ({ id, label, matches: (item) => itemCategory(item) === id }))

const STATUS_FILTERS = [
  { id: 'all', label: 'All statuses' },
  { id: 'pending', label: 'Pending dispatch' },
  { id: 'New', label: 'New' },
  { id: 'Confirmed', label: 'Confirmed' },
  { id: 'In production', label: 'Preparing' },
]
const COURIER_STATUS_FILTERS = [
  { id: 'all', label: 'All courier statuses' },
  { id: 'in_review', label: 'In Review' },
  { id: 'pending', label: 'Pending' },
  { id: 'hold', label: 'On Hold' },
  { id: 'delivered_approval_pending', label: 'Delivered (Pending)' },
  { id: 'partial_delivered', label: 'Partial Delivered' },
  { id: 'cancelled', label: 'Cancelled by Courier' },
  { id: 'return_requested', label: 'Return Requested' },
  { id: 'returned', label: 'Returned' },
  { id: 'unknown', label: 'Unknown' },
]
const DISPATCHED_ALERT_STATUSES = ['hold', 'partial_delivered', 'partial_delivered_approval_pending', 'cancelled', 'cancelled_approval_pending', 'return_requested', 'returned']
const DATE_FILTERS = [
  { id: '7d', label: 'Last 7 days' },
  { id: 'today', label: 'Today' },
  { id: '30d', label: 'Last 30 days' },
  { id: 'all', label: 'All dates' },
]
const PAYMENT_FILTERS = [
  { id: 'all', label: 'All payments' },
  { id: PAYMENT_STATUS.PENDING, label: 'Pending Verification' },
  { id: PAYMENT_STATUS.VERIFIED, label: 'Verified' },
  { id: PAYMENT_STATUS.PARTIALLY_PAID, label: 'Partially Paid' },
  { id: PAYMENT_STATUS.PAY_LATER, label: 'Pay Later' },
  { id: PAYMENT_STATUS.NOT_SUBMITTED, label: 'Not Submitted' },
  { id: PAYMENT_STATUS.REJECTED, label: 'Rejected' },
]
const PENDING = ['New', 'Confirmed', 'In production']
const localDate = (value) => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const orderDate = (order) => new Date(order.createdAt)
const phoneOf = (order) => order.customer?.phone || order.customer?.whatsapp || order.deliveryInfo?.phone || '—'
const searchValuesOf = (order) => [
  order.id,
  order.customer?.name,
  order.customer?.recipient,
  order.deliveryInfo?.recipient,
  order.recipientName,
  phoneOf(order),
  order.customer?.deliveryPhone,
  order.customer?.customerPhone,
  order.deliveryInfo?.phone,
  order.customerPhone,
  order.customer?.instagram,
  order.trackingNumber,
  order.tracking_code,
  order.consignmentId,
  order.consignment_id,
  order.steadfastConsignment,
  ...(order.items ?? []).flatMap((item) => [item.name, item.optionLabel]),
].filter(Boolean)
const instagramOf = (order) => String(order.customer?.instagram || '').trim().replace(/^@+/, '')
const categoryOf = (item) => {
  const category = CATEGORY_TABS.find((tab) => tab.matches(item))
  return category?.label || item.name || 'Other'
}

function StatusPill({ status }) {
  const config = PENDING.includes(status)
    ? ['bg-[#F3E9CF] text-[#6B531A]', '#B8892B', 'Pending']
    : status === 'Shipped'
      ? ['bg-[#E1E8EE] text-[#33495C]', '#4F7491', 'Dispatched']
      : status === 'Delivered'
        ? ['bg-[#E0EBDD] text-[#2F5230]', '#4D8A4F', 'Completed']
        : ['bg-[#ECE9E3] text-[#5E5A52]', '#8C877C', status === 'Cancelled' ? 'Cancelled' : status]
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-[13px] font-medium ${config[0]}`}><span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: config[1] }} />{config[2]}</span>
}

function itemTags(items = []) {
  const groups = new Map()
  for (const item of items) {
    const label = categoryOf(item)
    groups.set(label, (groups.get(label) || 0) + (Number(item.qty) || 1))
  }
  return [...groups].map(([label, qty]) => ({ label, qty }))
}

function displayDate(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true })
}

function deliveryDateLabel(order, urgency) {
  if (urgency?.date) return compactDate(urgency.date)
  const fallback = String(order?.delivery || '').split(' · ').slice(1).join(' · ').trim()
  if (fallback && !/delivery details received/i.test(fallback)) return fallback
  return ''
}

function useIsMobile(breakpoint = 768) {
  const query = `(max-width: ${breakpoint - 1}px)`
  const [mobile, setMobile] = useState(() => (
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(query).matches
      : false
  ))
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined
    const media = window.matchMedia(query)
    const onChange = (event) => setMobile(event.matches)
    setMobile(media.matches)
    if (media.addEventListener) {
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    }
    media.addListener?.(onChange)
    return () => media.removeListener?.(onChange)
  }, [query])
  return mobile
}

export default function OrdersPage({ fixedView = 'all' }) {
  const isMobile = useIsMobile(768)
  const isCompact = useIsMobile(640)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const ordersQuery = useOrders()
  const settingsQuery = useAsync(getOrderSettings)
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const listLocation = `${location.pathname}${location.search}`
  const [completingDispatched, setCompletingDispatched] = useState(false)
  const [bulkNotice, setBulkNotice] = useState('')
  useEffect(() => {
    if (!bulkNotice) return undefined
    const timer = window.setTimeout(() => setBulkNotice(''), 4000)
    return () => window.clearTimeout(timer)
  }, [bulkNotice])
  const now = useMemo(() => new Date(), [])
  const all = ordersQuery.data ?? []
  const legacyDispatchedRedirect = fixedView === 'all' && params.get('status') === 'dispatched'
  // Active, dispatched, completed, and cancelled orders each have their own dedicated section.
  const listOrders = fixedView === 'dispatched'
    ? all.filter((order) => order.status === 'Shipped')
    : fixedView === 'completed'
      ? all.filter((order) => order.status === 'Delivered')
      : fixedView === 'cancelled'
        ? all.filter((order) => order.status === 'Cancelled')
        : all.filter((order) => !['Shipped', 'Delivered', 'Cancelled'].includes(order.status))
  const settings = settingsQuery.data ?? {}
  const query = params.get('q') ?? ''
  const urgencyFilter = ['all', 'overdue', 'urgent', 'standard'].includes(params.get('urgency')) ? params.get('urgency') : 'all'
  const category = CATEGORY_TABS.some((tab) => tab.id === params.get('category')) ? params.get('category') : 'all'
  const statusOptions = fixedView === 'dispatched'
    ? COURIER_STATUS_FILTERS
    : fixedView === 'completed'
      ? [{ id: 'all', label: 'All statuses' }, { id: 'completed', label: 'Completed' }]
      : fixedView === 'cancelled'
        ? [{ id: 'all', label: 'All statuses' }, { id: 'cancelled', label: 'Cancelled' }]
        : STATUS_FILTERS
  const statusFilter = statusOptions.some((filter) => filter.id === params.get('status')) ? params.get('status') : 'all'
  const dateFilter = DATE_FILTERS.some((filter) => filter.id === params.get('date')) ? params.get('date') : 'all'
  const paymentFilter = PAYMENT_FILTERS.some((filter) => filter.id === params.get('payment')) ? params.get('payment') : 'all'
  const requestedPage = Math.max(1, Number(params.get('page')) || 1)

  const set = (key, value, fallback, resetPage = true) => {
    const next = new URLSearchParams(params)
    if (value === fallback || value === '') next.delete(key)
    else next.set(key, value)
    if (resetPage && key !== 'page') next.delete('page')
    if (['status', 'category', 'urgency'].includes(key)) next.delete('view')
    setParams(next, { replace: true })
  }
  const selectAll = () => {
    const next = new URLSearchParams(params)
    next.delete('urgency')
    next.delete('status')
    next.delete('category')
    next.delete('page')
    setParams(next, { replace: true })
  }

  const search = query.trim().toLowerCase()
  const matching = useMemo(() => {
    const currentNow = new Date()
    return listOrders.map((order) => ({ order, urgency: getUrgency(order, settings, now) })).filter(({ order, urgency }) => {
      const created = orderDate(order)
      const age = currentNow.getTime() - created.getTime()
      const matchesDate = dateFilter === 'all' || (dateFilter === 'today' ? localDate(order.createdAt) === localDate(currentNow) : dateFilter === '30d' ? age <= 30 * 86400000 : age <= 7 * 86400000)
      const matchesStatus = statusFilter === 'all' || (
        fixedView === 'dispatched'
          ? (() => {
              const courierStatus = normalizeCourierStatus(order.courierStatus || order.steadfastConsignment?.status) || 'in_review'
              if (statusFilter === 'partial_delivered') return courierStatus === 'partial_delivered' || courierStatus === 'partial_delivered_approval_pending'
              if (statusFilter === 'cancelled') return courierStatus === 'cancelled' || courierStatus === 'cancelled_approval_pending'
              if (statusFilter === 'unknown') return courierStatus === 'unknown' || courierStatus === 'unknown_approval_pending'
              return courierStatus === statusFilter
            })()
          : statusFilter === 'pending'
            ? PENDING.includes(order.status)
            : statusFilter === 'completed'
              ? order.status === 'Delivered'
              : statusFilter === 'cancelled'
                ? order.status === 'Cancelled'
                : order.status === statusFilter
      )
      const searchDigits = search.replace(/\D/g, '')
      const matchesSearch = !search || searchValuesOf(order).some((value) => {
        const text = String(value).toLowerCase()
        return text.includes(search) || (searchDigits.length > 0 && /\d/.test(text) && text.replace(/\D/g, '').includes(searchDigits))
      })
      const selectedCategory = CATEGORY_TABS.find((tab) => tab.id === category)
      const matchesCategory = !selectedCategory || (order.items ?? []).some(selectedCategory.matches)
      const matchesUrgency = urgencyFilter === 'all' || urgency.level === urgencyFilter
      const matchesPayment = paymentFilter === 'all' || paymentSummaryFor(order).status === paymentFilter
      return matchesDate && matchesStatus && matchesSearch && matchesCategory && matchesPayment && (fixedView !== 'all' || matchesUrgency)
    }).sort((a, b) => {
      if (fixedView === 'dispatched') {
        const alertA = DISPATCHED_ALERT_STATUSES.includes(normalizeCourierStatus(a.order.courierStatus)) ? 0 : 1
        const alertB = DISPATCHED_ALERT_STATUSES.includes(normalizeCourierStatus(b.order.courierStatus)) ? 0 : 1
        if (alertA !== alertB) return alertA - alertB
        const stampA = String(a.order.dispatchDate || a.order.statusUpdatedAt || a.order.createdAt || '')
        const stampB = String(b.order.dispatchDate || b.order.statusUpdatedAt || b.order.createdAt || '')
        return stampB.localeCompare(stampA)
      }
      if (fixedView !== 'all') return String(b.order.createdAt || '').localeCompare(String(a.order.createdAt || ''))
      const rank = (entry) => entry.order.status === 'Shipped' ? 3 : ({ overdue: 0, urgent: 1, standard: 2 }[entry.urgency.level] ?? 2)
      const difference = rank(a) - rank(b)
      if (difference) return difference
      if (rank(a) < 3 && a.urgency.date !== b.urgency.date) {
        if (!a.urgency.date) return 1
        if (!b.urgency.date) return -1
        return a.urgency.date.localeCompare(b.urgency.date)
      }
      return String(b.order.createdAt || '').localeCompare(String(a.order.createdAt || ''))
    })
  }, [listOrders, now, dateFilter, statusFilter, paymentFilter, fixedView, search, category, urgencyFilter, settings])

  const deliveredToday = all.filter((order) => order.status === 'Delivered' && localDate(order.completedAt) === localDate(now))
  const pendingCount = all.filter((order) => PENDING.includes(order.status)).length
  const overdueCount = all.filter((order) => PENDING.includes(order.status) && getUrgency(order, settings, now).level === 'overdue').length
  const urgentCount = all.filter((order) => PENDING.includes(order.status) && getUrgency(order, settings, now).level === 'urgent').length
  const dispatchedCount = all.filter((order) => order.status === 'Shipped').length
  const completeAllDispatched = async () => {
    const dispatched = all.filter((order) => order.status === 'Shipped')
    if (!dispatched.length || completingDispatched) return
    const confirmed = window.confirm(`Mark all ${dispatched.length} dispatched order${dispatched.length === 1 ? '' : 's'} as completed?`)
    if (!confirmed) return
    setCompletingDispatched(true)
    setBulkNotice('')
    const completedAt = new Date().toISOString()
    const results = await Promise.allSettled(dispatched.map((order) => ordersApi.updateStatus(order.id, 'Delivered', { statusUpdatedAt: completedAt, completedAt })))
    const failed = results.filter((result) => result.status === 'rejected').length
    setBulkNotice(failed ? `${dispatched.length - failed} completed; ${failed} could not be updated. Refresh and try again.` : `All ${dispatched.length} dispatched orders marked complete.`)
    setCompletingDispatched(false)
  }
  const revenueToday = deliveredToday.reduce((sum, order) => sum + (Number(order.total) || 0), 0)
  const urgentOrders = all.filter((order) => PENDING.includes(order.status) && ['overdue', 'urgent'].includes(getUrgency(order, settings, now).level))
  const tabsCount = (matcher) => listOrders.filter((order) => (order.items ?? []).some(matcher)).length
  const tabClass = (active) => `tb inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition sm:min-h-11 sm:gap-2 sm:px-4 sm:text-sm ${active ? 'border-[#2F3A33] bg-[#2F3A33] text-[#FDFCF9]' : 'border-[#D9D4C7] bg-[#FDFCF9] text-[#2A2824] hover:bg-[#F1EEE6]'}`
  const activeFilterCount = (statusFilter !== 'all' ? 1 : 0) + (paymentFilter !== 'all' ? 1 : 0) + (dateFilter !== 'all' ? 1 : 0)
  const clearFilters = () => {
    const next = new URLSearchParams(params)
    next.delete('status')
    next.delete('payment')
    next.delete('date')
    next.delete('page')
    setParams(next, { replace: true })
  }
  const pages = Math.max(1, Math.ceil(matching.length / 9))
  const page = Math.min(requestedPage, pages)
  const pageRows = matching.slice((page - 1) * 9, page * 9)
  const first = matching.length ? (page - 1) * 9 + 1 : 0
  const last = Math.min(page * 9, matching.length)

  if (legacyDispatchedRedirect) {
    const nextParams = new URLSearchParams(params)
    nextParams.delete('status')
    const qs = nextParams.toString()
    return <Navigate to={`/admin/dispatched-orders${qs ? `?${qs}` : ''}`} replace />
  }

  return (
    <div className="orders-list-page -m-4 min-h-screen bg-[#F7F5F0] px-3 py-3 text-[#2A2824] sm:-m-8 sm:p-8 lg:-mx-6 lg:-my-8 lg:px-6 lg:py-8">
      <div className="mx-auto max-w-[1240px] pb-6">
        <header className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-6 sm:items-end sm:gap-4">
          <div className="min-w-0">
            <h1 className="font-serif text-2xl font-medium leading-tight tracking-[-.01em] sm:text-[34px]">
              {fixedView === 'dispatched' ? 'Dispatched orders' : fixedView === 'completed' ? 'Completed orders' : fixedView === 'cancelled' ? 'Cancelled orders' : 'Orders'}
            </h1>
            <p className="mt-1 hidden text-sm text-[#6B665C] sm:block">
              {fixedView === 'dispatched'
                ? 'Orders handed to Steadfast Courier. Delivered orders move to Completed orders automatically.'
                : now.toLocaleDateString('en-GB', { weekday: 'long', day: '2-digit', month: 'short', year: 'numeric' })}
            </p>
          </div>
          {fixedView === 'all' && <div className="flex flex-wrap items-center gap-1.5 sm:gap-2"><Link to="/admin/orders/new" className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] border border-[#2F3A33] bg-white px-3 py-1.5 text-xs font-semibold text-[#2F3A33] hover:bg-[#F1ECE0] sm:min-h-10 sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm"><Plus size={15} /> Add order</Link><CopyButton label="Copy urgent summary" doneLabel="Urgent orders copied!" className={`!rounded-[10px] !bg-[#2F3A33] !px-3 !py-1.5 !text-xs sm:!px-4 sm:!py-2.5 sm:!text-sm ${urgentOrders.length ? '' : 'pointer-events-none opacity-45'}`} getText={() => groupedOrderSummaries(urgentOrders, settings, now)} /></div>}
          {fixedView === 'dispatched' && dispatchedCount > 0 && (
            <button type="button" onClick={completeAllDispatched} disabled={completingDispatched} className="inline-flex min-h-9 items-center gap-1.5 rounded-[10px] bg-[#4D8A4F] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3F7441] disabled:cursor-wait disabled:opacity-70 sm:min-h-10 sm:gap-2 sm:px-4 sm:py-2.5 sm:text-sm">
              {completingDispatched ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={14} />}
              {completingDispatched ? 'Completing…' : `Complete all (${dispatchedCount})`}
            </button>
          )}
        </header>

        <section className="orders-summary-row -mx-0.5 mb-2.5 flex gap-2 overflow-x-auto px-0.5 pb-0.5 sm:mx-0 sm:mb-6 sm:grid sm:grid-cols-[repeat(auto-fit,minmax(180px,1fr))] sm:gap-4 sm:overflow-visible sm:px-0 sm:pb-0" aria-label="Order summary">
          <Stat to="/admin/orders" active={fixedView === 'all'} label="Pending" fullLabel="Pending dispatch" value={pendingCount} note={`${overdueCount} overdue · ${urgentCount} urgent`} />
          <Stat to="/admin/dispatched-orders" active={fixedView === 'dispatched'} label="Dispatched" fullLabel="Dispatched" value={dispatchedCount} note="With courier" />
          <Stat to="/admin/completed-orders" active={fixedView === 'completed'} label="Today" fullLabel="Completed today" value={deliveredToday.length} note={now.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })} />
          <Stat to="/admin/revenue" label="Revenue" fullLabel="Revenue today" value={formatPrice(revenueToday)} note="From completed orders" />
        </section>

        <nav className="orders-filter-tabs mb-2 flex items-center gap-1.5 overflow-x-auto pb-1.5 sm:gap-3 sm:pb-3" aria-label="Order filters">
          {fixedView === 'all' && <>
          <button type="button" aria-pressed={urgencyFilter === 'all' && category === 'all'} onClick={selectAll} className={tabClass(urgencyFilter === 'all' && category === 'all')}>All orders <span className="text-[11px] opacity-75 sm:text-xs">{listOrders.length}</span></button>
          <label className="relative inline-flex shrink-0">
            <span className="sr-only">Filter by priority</span>
            <select aria-label="Filter by priority" value={urgencyFilter} onChange={(event) => set('urgency', event.target.value, 'all')} className="min-h-8 appearance-none rounded-full border border-[#D9D4C7] bg-[#FDFCF9] py-1 pl-3 pr-8 text-xs font-medium text-[#2A2824] outline-none hover:bg-[#F1EEE6] focus:border-[#2F3A33] sm:min-h-11 sm:py-2 sm:pl-4 sm:pr-10 sm:text-sm">
              <option value="all">All</option>
              <option value="overdue">Overdue ({overdueCount})</option>
              <option value="urgent">Urgent ({urgentCount})</option>
              <option value="standard">Standard ({all.filter((order) => PENDING.includes(order.status) && getUrgency(order, settings, now).level === 'standard').length})</option>
            </select>
            <ChevronDown size={14} aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B665C] sm:right-3" />
          </label>
          <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 bg-[#D9D4C7] sm:mx-1 sm:h-6" />
          </>}
          {CATEGORY_TABS.map((tab) => <button key={tab.id} type="button" aria-pressed={category === tab.id} onClick={() => set('category', tab.id, 'all')} className={tabClass(category === tab.id)}>{tab.label}<span className="text-[11px] opacity-75 sm:text-xs">{tabsCount(tab.matches)}</span></button>)}
        </nav>

        <section className="min-w-0 overflow-hidden rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9]" aria-label="Orders">
          {isCompact ? (
            <div className="border-b border-[#EEEAE0] bg-[#FBFAF7] p-2.5">
              <div className="flex items-center gap-2">
                <label className="relative block min-w-0 flex-1">
                  <span className="sr-only">Search by order number, customer name, WhatsApp or Instagram username</span>
                  <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#817B70]" />
                  <input type="search" className={`${inputClass} min-h-10 w-full rounded-xl border-[#E4DED2] bg-white pl-9 pr-3 text-base shadow-[0_1px_2px_rgba(42,40,36,0.03)] transition focus:border-[#9A8870] focus:ring-2 focus:ring-[#9A8870]/15`} placeholder={fixedView === 'dispatched' ? 'Search order, tracking…' : 'Search orders…'} value={query} onChange={(event) => set('q', event.target.value, '')} />
                </label>
                <button
                  type="button"
                  aria-expanded={filtersOpen}
                  onClick={() => setFiltersOpen((open) => !open)}
                  className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                    filtersOpen || activeFilterCount > 0
                      ? 'border-[#532F30] bg-[#532F30] text-white'
                      : 'border-[#E4DED2] bg-white text-[#2A2824] hover:bg-[#F4F1EA]'
                  }`}
                >
                  <SlidersHorizontal size={14} aria-hidden="true" />
                  <span>Filter</span>
                  {activeFilterCount > 0 && (
                    <span className="grid size-4 place-items-center rounded-full bg-white text-[10px] font-bold text-[#532F30]">
                      {activeFilterCount}
                    </span>
                  )}
                </button>
              </div>
              {filtersOpen && (
                <div className="mt-2.5 space-y-2 border-t border-dashed border-[#E4DED2] pt-2.5">
                  <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
                    <div className="min-[380px]:col-span-2">
                      <FilterSelect label={fixedView === 'dispatched' ? 'Courier status' : 'Status'} value={statusFilter} onChange={(value) => set('status', value, 'all')} options={statusOptions} />
                    </div>
                    <FilterSelect label="Payment" value={paymentFilter} onChange={(value) => set('payment', value, 'all')} options={PAYMENT_FILTERS} />
                    <FilterSelect label="Date" value={dateFilter} onChange={(value) => set('date', value, 'all')} options={DATE_FILTERS} />
                  </div>
                  {activeFilterCount > 0 && (
                    <div className="flex justify-end">
                      <button type="button" onClick={clearFilters} className="text-xs font-semibold text-[#532F30] hover:underline">
                        Reset filters
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-[minmax(0,1fr)_156px_156px_138px] items-center gap-3 border-b border-[#EEEAE0] bg-[#FBFAF7] px-5 py-3.5">
              <label className="relative block min-w-0">
                <span className="sr-only">Search by order number, customer name, WhatsApp or Instagram username</span>
                <Search size={17} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#817B70]" />
                <input type="search" className={`${inputClass} min-h-11 w-full rounded-xl border-[#E4DED2] bg-white pl-10 pr-3 text-sm shadow-[0_1px_2px_rgba(42,40,36,0.03)] transition focus:border-[#9A8870] focus:ring-2 focus:ring-[#9A8870]/15`} placeholder={fixedView === 'dispatched' ? 'Search order, customer, tracking code…' : 'Search orders…'} value={query} onChange={(event) => set('q', event.target.value, '')} />
              </label>
              <FilterSelect label={fixedView === 'dispatched' ? 'Courier status' : 'Status'} value={statusFilter} onChange={(value) => set('status', value, 'all')} options={statusOptions} />
              <FilterSelect label="Payment" value={paymentFilter} onChange={(value) => set('payment', value, 'all')} options={PAYMENT_FILTERS} />
              <FilterSelect label="Date" value={dateFilter} onChange={(value) => set('date', value, 'all')} options={DATE_FILTERS} />
            </div>
          )}

          {ordersQuery.error ? <p role="alert" className="m-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">The orders could not be loaded. Please refresh the page.</p> : ordersQuery.loading && !ordersQuery.data ? <p className="py-12 text-center text-sm text-[#6B665C]">Loading orders…</p> : matching.length === 0 ? <div className="py-16 text-center text-[#6B665C]"><ClipboardList className="mx-auto mb-3" />{all.length ? 'No orders match these filters.' : 'No orders yet.'}</div> : <>
            {isMobile ? (
              <div className="divide-y divide-[#EEEAE0] bg-[#FDFCF9]">
                {pageRows.map(({ order, urgency }) => {
                  const payment = paymentSummaryFor(order)
                  const deliveryText = deliveryDateLabel(order, urgency)
                  const trackingCode = String(order.trackingNumber || order.tracking_code || order.steadfastTrackingCode || '').trim()
                  const consignmentId = String(order.consignmentId || order.consignment_id || '').trim()
                  const courierMeta = fixedView === 'dispatched' ? courierStatusMeta(order.courierStatus || order.steadfastConsignment?.status || 'in_review') : null
                  return (
                    <article key={order.id} className="space-y-2.5 p-3.5 transition hover:bg-[#FAF8F3]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link className="text-sm font-semibold text-[#2F3A33] hover:underline" to={`/admin/orders/${encodeURIComponent(order.id)}`} state={{ from: listLocation }}>
                            #{order.id}
                          </Link>
                          <div className="mt-0.5 text-[11px] text-[#6B665C]">
                            {displayDate(fixedView === 'dispatched' ? (order.dispatchDate || order.statusUpdatedAt || order.createdAt) : order.createdAt)}
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                          {fixedView !== 'dispatched' && (urgency.level === 'urgent' || urgency.level === 'overdue') && (
                            <span className="inline-block whitespace-nowrap rounded-full bg-[#F6E3DF] px-2.5 py-0.5 text-[11px] font-semibold text-[#8F3A31]">
                              {urgency.level === 'overdue' ? 'Overdue' : 'Urgent'}
                            </span>
                          )}
                          {fixedView === 'dispatched' && courierMeta ? (
                            <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${courierMeta.pill}`}>
                              <span aria-hidden="true" className={`size-1.5 rounded-full ${courierMeta.dot}`} />
                              {courierMeta.label}
                            </span>
                          ) : (
                            <StatusPill status={order.status} />
                          )}
                        </div>
                      </div>

                      <div className="text-xs">
                        <div className="font-medium text-[#2A2824]">{order.customer?.name || '—'}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[#6B665C]">
                          <span>{phoneOf(order)}</span>
                          {instagramOf(order) && <span className="text-[#8A665F]">@{instagramOf(order)}</span>}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {itemTags(order.items).map((tag) => (
                          <span key={tag.label} className="inline-block rounded-full bg-[#EFEBE1] px-2.5 py-0.5 text-[11px] font-medium text-[#4A463E]">
                            {tag.label}{tag.qty > 1 ? ` × ${tag.qty}` : ''}
                          </span>
                        ))}
                      </div>

                      {fixedView === 'dispatched' && (trackingCode || consignmentId) && (
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-[#E6E2D8] bg-[#F4F1EA] px-3 py-2 text-[11px]">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#532F30]">
                            <Truck size={12} aria-hidden="true" />
                            <span className="break-all font-mono">{trackingCode || 'No code yet'}</span>
                          </span>
                          {consignmentId && <span className="font-mono text-[#6B665C]">CID: {consignmentId}</span>}
                        </div>
                      )}

                      <div className="flex items-end justify-between gap-3 border-t border-dashed border-[#EEEAE0] pt-2.5">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[#2A2824]">{formatPrice(payment.total)}</span>
                            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${payment.meta.pill}`}>{payment.meta.label}</span>
                          </div>
                          <div className="mt-1 flex items-center gap-1 text-[11px] text-[#6B665C]">
                            <CalendarDays size={12} className="shrink-0 text-[#8A8277]" aria-hidden="true" />
                            {deliveryText ? (
                              <span className={urgency.level === 'overdue' || urgency.daysLeft === 0 ? 'font-semibold text-[#8F3A31]' : 'font-medium text-[#2A2824]'}>
                                {deliveryText}
                              </span>
                            ) : (
                              <span>No delivery date</span>
                            )}
                          </div>
                        </div>
                        <Link className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl border border-[#D9D4C7] bg-white px-4 text-xs font-semibold text-[#2A2824] hover:bg-[#F1EEE6]" to={`/admin/orders/${encodeURIComponent(order.id)}`} state={{ from: listLocation }}>
                          View
                        </Link>
                      </div>
                    </article>
                  )
                })}
              </div>
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1040px] border-collapse text-sm">
                <thead><tr className="bg-[#F7F4ED] text-left text-xs font-semibold uppercase tracking-[.06em] text-[#6B665C]"><th className="px-5 py-3">Order</th><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Items</th><th className="px-5 py-3">{fixedView === 'dispatched' ? 'Courier' : 'Priority'}</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Delivery &amp; Payment</th><th className="px-5 py-3" /></tr></thead>
                <tbody>{pageRows.map(({ order, urgency }) => {
                  const payment = paymentSummaryFor(order)
                  const deliveryText = deliveryDateLabel(order, urgency)
                  const trackingCode = String(order.trackingNumber || order.tracking_code || order.steadfastTrackingCode || '').trim()
                  const consignmentId = String(order.consignmentId || order.consignment_id || '').trim()
                  const courierMeta = fixedView === 'dispatched' ? courierStatusMeta(order.courierStatus || order.steadfastConsignment?.status || 'in_review') : null
                  return <tr key={order.id} className="border-t border-[#EEEAE0] hover:bg-[#FAF8F3]">
                  <td className="px-5 py-4"><Link className="font-semibold text-[#2F3A33] hover:underline" to={`/admin/orders/${encodeURIComponent(order.id)}`} state={{ from: listLocation }}>#{order.id}</Link><div className="mt-0.5 whitespace-nowrap text-xs text-[#6B665C]">{displayDate(fixedView === 'dispatched' ? (order.dispatchDate || order.statusUpdatedAt || order.createdAt) : order.createdAt)}</div></td>
                  <td className="px-5 py-4"><div className="max-w-48 truncate font-medium">{order.customer?.name || '—'}</div><div className="mt-0.5 whitespace-nowrap text-xs text-[#6B665C]">{phoneOf(order)}</div>{instagramOf(order) && <div className="max-w-48 truncate text-xs text-[#8A665F]">@{instagramOf(order)}</div>}</td>
                  <td className="max-w-[260px] px-5 py-4">{itemTags(order.items).map((tag) => <span key={tag.label} className="mr-1 inline-block whitespace-nowrap rounded-full bg-[#EFEBE1] px-2.5 py-0.5 text-xs font-medium text-[#4A463E]">{tag.label}{tag.qty > 1 ? ` × ${tag.qty}` : ''}</span>)}</td>
                  <td className="px-5 py-4">
                    {fixedView === 'dispatched' ? (
                      <div className="text-xs">
                        <div className="font-mono font-semibold text-[#2A2824]">{trackingCode || 'No code yet'}</div>
                        {consignmentId && <div className="mt-0.5 text-[#6B665C]">CID: {consignmentId}</div>}
                      </div>
                    ) : urgency.level === 'urgent' || urgency.level === 'overdue' ? (
                      <span className="inline-block whitespace-nowrap rounded-full bg-[#F6E3DF] px-3 py-1 text-xs font-semibold text-[#8F3A31]">{urgency.level === 'overdue' ? 'Overdue' : 'Urgent'}</span>
                    ) : (
                      <span className="whitespace-nowrap text-[13px] text-[#6B665C]">{PENDING.includes(order.status) ? 'Standard' : '—'}</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    {fixedView === 'dispatched' && courierMeta ? (
                      <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${courierMeta.pill}`}>
                        <span aria-hidden="true" className={`size-1.5 rounded-full ${courierMeta.dot}`} />
                        {courierMeta.label}
                      </span>
                    ) : (
                      <StatusPill status={order.status} />
                    )}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4">
                    <div className="font-semibold text-[#2A2824]">{formatPrice(payment.total)}</div>
                    <div className="mt-0.5 flex items-center gap-1 text-xs text-[#6B665C]">
                      <CalendarDays size={12} className="shrink-0 text-[#8A8277]" aria-hidden="true" />
                      {deliveryText ? (
                        <span className={urgency.level === 'overdue' || urgency.daysLeft === 0 ? 'font-semibold text-[#8F3A31]' : 'font-medium text-[#2A2824]'}>
                          {deliveryText}
                        </span>
                      ) : (
                        <span>No delivery date</span>
                      )}
                    </div>
                    <span className={`mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${payment.meta.pill}`}>{payment.meta.label}</span>
                  </td>
                  <td className="px-5 py-4 text-right"><Link className="inline-flex min-h-10 items-center justify-center rounded-[10px] border border-[#D9D4C7] bg-[#FDFCF9] px-3.5 text-[13px] font-medium text-[#2A2824] hover:bg-[#F1EEE6]" to={`/admin/orders/${encodeURIComponent(order.id)}`} state={{ from: listLocation }}>View</Link></td>
                </tr>})}</tbody>
              </table>
            </div>
            )}
            <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EEEAE0] px-4 py-3.5 sm:px-5"><span className="text-xs text-[#6B665C]">Showing {first}–{last} of {matching.length} orders</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => set('page', String(page - 1), '1', false)} className="inline-flex min-h-11 items-center rounded-[10px] border border-[#D9D4C7] bg-[#FDFCF9] px-4 text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-45">Previous</button><button type="button" disabled={page >= pages} onClick={() => set('page', String(page + 1), '1', false)} className="inline-flex min-h-11 items-center rounded-[10px] border border-[#D9D4C7] bg-[#FDFCF9] px-4 text-[13px] font-medium disabled:cursor-not-allowed disabled:opacity-45">Next</button></div></footer>
          </>}
        </section>
      </div>
      {bulkNotice && (
        <div role="status" className="animate-snackbar-in fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-[90] flex max-w-[min(24rem,calc(100vw-2rem))] items-center gap-2.5 rounded-xl bg-[#2A2824] px-4 py-3 text-xs font-medium text-[#FDFCF9] shadow-[0_12px_32px_rgba(0,0,0,0.22)]">
          <Check size={15} className="shrink-0 text-emerald-400" />
          <span className="min-w-0 flex-1 leading-snug">{bulkNotice}</span>
          <button type="button" aria-label="Dismiss snackbar" onClick={() => setBulkNotice('')} className="grid size-6 shrink-0 place-items-center rounded-md text-white/70 transition hover:bg-white/10 hover:text-white"><X size={14} /></button>
        </div>
      )}
      <style>{`.orders-list-page{font-family:Inter,system-ui,sans-serif;font-size:14px;line-height:1.5}.orders-list-page .font-serif{font-family:Fraunces,Georgia,serif}.orders-filter-tabs,.orders-summary-row{scrollbar-width:none}.orders-filter-tabs::-webkit-scrollbar,.orders-summary-row::-webkit-scrollbar{display:none}`}</style>
    </div>
  )
}

function Stat({ label, fullLabel, value, note, to, active = false }) {
  const cls = `shrink-0 rounded-xl border px-3 py-2 transition sm:min-w-0 sm:rounded-2xl sm:px-5 sm:py-[18px] ${
    active
      ? 'border-[#532F30]/40 bg-[#F6EFEE]/70 sm:border-[#E6E2D8] sm:bg-[#FDFCF9]'
      : 'border-[#E6E2D8] bg-[#FDFCF9] hover:border-[#C9C0B1] hover:bg-white'
  }`
  const body = (
    <>
      <div className="flex items-baseline gap-1.5 sm:block">
        <span className="font-serif text-lg font-semibold leading-none text-[#2A2824] sm:hidden">{value}</span>
        <span className="whitespace-nowrap text-[11px] font-medium text-[#6B665C] sm:hidden">{label}</span>
      </div>
      <div className="mb-0.5 hidden whitespace-nowrap text-xs text-[#6B665C] sm:block">{fullLabel || label}</div>
      <div className="hidden font-serif text-[28px] font-medium leading-[1.2] sm:block">{value}</div>
      <div className="hidden whitespace-nowrap text-xs text-[#6B665C] sm:block">{note}</div>
    </>
  )
  return to ? <Link to={to} className={`block ${cls}`}>{body}</Link> : <div className={cls}>{body}</div>
}

function FilterSelect({ label, value, onChange, options }) {
  return <label className="relative block min-w-0">
    <span className="sr-only">{label}</span>
    <select aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} className={`${inputClass} min-h-11 w-full appearance-none rounded-xl border-[#E4DED2] bg-white py-2 pl-3 pr-8 text-sm shadow-[0_1px_2px_rgba(42,40,36,0.03)] transition hover:border-[#C9C0B1] focus:border-[#9A8870] focus:ring-2 focus:ring-[#9A8870]/15 sm:pl-3.5 sm:pr-10`}>
      {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
    </select>
    <ChevronDown size={15} aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B665C] sm:right-3.5" />
  </label>
}
