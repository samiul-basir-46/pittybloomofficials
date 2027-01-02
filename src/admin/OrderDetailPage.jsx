import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowDownToLine, ArrowLeft, Check, ChevronDown, Clock3, Copy, ExternalLink, Instagram, LoaderCircle, Mail, MapPin, MessageCircle, Package, Pencil, Plus, RefreshCw, Send, ShieldAlert, ShieldCheck, ShieldQuestion, Trash2, Truck, UserRound, X } from 'lucide-react'
import SmartImage from '../shared/ui/SmartImage'
import useAsync from '../shared/hooks/useAsync'
import { addonsApi, getMagazines, getOrderSettings, ordersApi } from '../shared/services/contentService'
import { formatPrice } from '../shared/utils/format'
import { itemDisplayQty, itemQtyBadge } from '../shared/utils/orders'
import { whatsappNumber } from '../shared/utils/social'
import { getUrgency } from '../shared/utils/urgency'
import { inputClass } from './classes'
import { LEVEL_STYLE, StatusBadge, UrgencyPill, when } from './orderUi'
import { cityText, formatOrderSummary } from './orderSummary'
import { photoStore } from '../pages/order/lib/photoStore'
import { adminAuth } from '../shared/services/firebaseClient'
import { useAdminAuth } from './AdminAuthContext'
import { longDate } from '../pages/order/lib/pricing'
import { checkSteadfastFraud, clearUnauthorizedWebhookLogs, createSteadfastConsignment, evaluateFraudRisk, fetchSteadfastWebhookLogs, normalizeBangladeshPhone, refreshSteadfastStatus } from './steadfastApi'
import { dispatchOrder, hasManualOrderAddress, hasShipment, isManualAdminOrder } from './dispatchFlow'
import { courierStatusMeta, safeSteadfastTrackingUrl } from '../shared/utils/steadfastTracking'
import { downloadPhotoZip } from './photoZip'
import { copyText } from './clipboard'
import InvoiceButton from '../shared/invoice/InvoiceButton'
import { paymentSummaryFor } from '../shared/utils/advancePayment'
import { syncOrderPaymentFields } from '../shared/services/advancePaymentService'
import OrderItemAddPanel from './OrderItemAddPanel'

const Card = ({ title, aside, children, className = '' }) => (
  <section className={`min-w-0 rounded-2xl border border-sand bg-white p-4 shadow-sm sm:p-6 ${className}`}>
    {(title || aside) && <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 sm:mb-5"><h2 className="text-xs font-semibold uppercase tracking-[.12em] text-ink/60">{title}</h2>{aside}</div>}
    {children}
  </section>
)

const WEBHOOK_EVENT_LABEL = {
  delivery_status: 'Delivery status',
  tracking_update: 'Tracking update',
  consignment_update: 'Consignment updated',
  pickup_request: 'Pickup request',
  cancel_request: 'Cancel request',
  return_request: 'Return request',
  return_list_accepted: 'Return accepted',
  payment_request: 'Payout request',
  user_update: 'Account update',
}

const WEBHOOK_OUTCOME_STYLE = {
  updated: { label: 'Synced', pill: 'border-emerald-200 bg-emerald-50 text-emerald-800' },
  ignored_non_order: { label: 'Non-order', pill: 'border-stone-200 bg-stone-100 text-stone-700' },
  duplicate: { label: 'Duplicate', pill: 'border-stone-200 bg-stone-100 text-stone-700' },
  order_not_found: { label: 'Unmatched', pill: 'border-amber-200 bg-amber-50 text-amber-800' },
  consignment_mismatch: { label: 'Mismatch', pill: 'border-red-200 bg-red-50 text-red-700' },
  unauthorized: { label: 'Unauthorized', pill: 'border-red-200 bg-red-50 text-red-700' },
  bad_request: { label: 'Bad request', pill: 'border-red-200 bg-red-50 text-red-700' },
  lookup_error: { label: 'Lookup error', pill: 'border-red-200 bg-red-50 text-red-700' },
  patch_error: { label: 'Save error', pill: 'border-red-200 bg-red-50 text-red-700' },
  misconfigured: { label: 'Config error', pill: 'border-red-200 bg-red-50 text-red-700' },
}

const summarizeWebhookLog = (log = {}) => {
  const payload = log.payload && typeof log.payload === 'object' ? log.payload : null
  if (log.error) return log.error
  if (payload?.tracking_message) return String(payload.tracking_message)
  if (log.notificationType === 'consignment_update' && Array.isArray(payload?.changed) && payload.changed.length) {
    const values = payload.values && typeof payload.values === 'object' ? payload.values : {}
    const parts = payload.changed.map((field) => {
      const label = String(field).replace(/^cus_/, '').replace(/_/g, ' ')
      const val = values[field]
      return val != null && val !== '' ? `${label}: ${field === 'cod_amount' ? `৳${val}` : val}` : label
    })
    return `Updated ${parts.join(', ')}`
  }
  if (log.notificationType === 'pickup_request' && payload?.pickup_location) {
    return `Pickup location: ${payload.pickup_location}`
  }
  if (payload?.status) return `Reported courier status: ${payload.status}`
  if (log.outcome === 'ignored_non_order') return 'Account-level Steadfast event (acknowledged without changing orders).'
  if (log.outcome === 'order_not_found') return 'No matching order was found in the website database.'
  return ''
}

const LabelValue = ({ label, children, className = '' }) => children ? <div className={className}><p className="text-xs text-ink/55">{label}</p><div className="mt-0.5 break-words whitespace-pre-wrap text-sm font-medium">{children}</div></div> : null

function ExpandableText({ children, className = '' }) {
  const [expanded, setExpanded] = useState(false)
  const text = String(children ?? '')
  const expandable = text.length > 220
  return <div>
    <p className={`${className} break-words whitespace-pre-wrap leading-5 ${expandable && !expanded ? 'line-clamp-5' : ''}`}>{text}</p>
    {expandable && <button type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded} className="mt-1 min-h-8 text-xs font-semibold text-brand underline underline-offset-2">{expanded ? 'Show less' : 'Show full note'}</button>}
  </div>
}
const EMPTY_PHOTO_FILES = []
const safeFilenamePart = (value) => String(value || '').normalize('NFKC').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').trim().replace(/\s+/g, '-').slice(0, 60)
const isSteadfastUrl = (value) => Boolean(safeSteadfastTrackingUrl(value))
// Invoice look, PDF/JPG export and the "View invoice" preview modal are shared with the customer-facing pages
// (src/shared/invoice) so admin and customer always see the same design.
export function PhotoGallery({ photos }) {
  const { user } = useAdminAuth()
  const pageSize = 12
  const [urls, setUrls] = useState({})
  const [preview, setPreview] = useState(null)
  const [page, setPage] = useState(0)
  const [loadingPhotos, setLoadingPhotos] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [retry, setRetry] = useState(0)
  // Browsers (Chrome/Edge/Firefox) cannot draw iPhone HEIC/HEIF photos. The file is fine; it only needs downloading.
  const [unreadable, setUnreadable] = useState({})
  const files = photos?.files ?? EMPTY_PHOTO_FILES
  const pageCount = Math.ceil(files.length / pageSize)
  const visibleFiles = useMemo(() => files.slice(page * pageSize, (page + 1) * pageSize), [files, page])
  useEffect(() => setPage(0), [files])
  useEffect(() => {
    if (!user) {
      setUrls({})
      setPhotoError('Sign in with the admin account to view order photos.')
      return undefined
    }
    let active = true
    setLoadingPhotos(true)
    setPhotoError('')
    Promise.all(visibleFiles.map(async (file) => [file.id, await photoStore.getUrl(file.id, file.storageKey, adminAuth)]))
      .then((entries) => {
        if (!active) return
        setUrls((current) => ({ ...current, ...Object.fromEntries(entries) }))
        if (entries.some(([, url]) => !url)) setPhotoError('Some photos could not load. Check the admin account and try again.')
      })
      .catch((error) => { if (active) setPhotoError(`${error instanceof Error ? error.message : 'Photos could not load.'} Check the admin account and try again.`) })
      .finally(() => { if (active) setLoadingPhotos(false) })
    return () => { active = false }
  }, [visibleFiles, user?.uid, retry])
  if (!files.length) return photos?.count ? <p className="mt-3 text-xs text-ink/55">{photos.count} photo{photos.count === 1 ? '' : 's'} selected; files are unavailable on this device.</p> : null
  const download = (file) => {
    if (!urls[file.id]) return
    const anchor = document.createElement('a')
    anchor.href = urls[file.id]
    anchor.download = file.name || 'order-photo'
    anchor.click()
  }
  return <>
    {photoError && <div role={user ? 'alert' : 'status'} className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sand bg-[#FFFAF8] p-3 text-xs text-ink/70">
      <span>{photoError}{loadingPhotos && ' Loading…'}</span>
      {user && <button type="button" onClick={() => setRetry((current) => current + 1)} className="min-h-9 rounded-lg border border-sand bg-white px-3 font-semibold text-brand">Try again</button>}
    </div>}
    <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-2.5 xl:grid-cols-6">
      {visibleFiles.map((file) => {
        const coverLabel = file.id === photos.frontId || file.name === photos.front
          ? 'Front cover'
          : file.id === photos.backId || file.name === photos.back
            ? 'Back cover'
            : ''
        return <div key={file.id} className="min-w-0">
        <button type="button" onClick={() => urls[file.id] && !unreadable[file.id] && setPreview({ ...file, url: urls[file.id] })} className="relative block aspect-square w-full overflow-hidden rounded-xl border border-sand bg-cream text-left">
          {urls[file.id] && unreadable[file.id] ? <span className="grid h-full place-content-center gap-1 px-2 text-center text-[11px] leading-4 text-ink/60"><span className="font-bold text-brand">{(String(file.name).split('.').pop() || file.type || 'IMAGE').slice(0, 5).toUpperCase()}</span>Can’t preview in this browser. Download to open.</span> : urls[file.id] ? <img src={urls[file.id]} alt={file.name} onError={() => setUnreadable((current) => ({ ...current, [file.id]: true }))} className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center px-2 text-center text-xs text-ink/50">Preview unavailable</span>}
          {coverLabel && <span className={`absolute left-1.5 top-1.5 rounded-md px-2 py-1 text-[10px] font-bold text-white shadow-sm ${coverLabel === 'Front cover' ? 'bg-brand' : 'bg-ink/80'}`}>{coverLabel}</span>}
        </button>
        <div className="mt-1.5 flex items-center justify-between gap-2"><span className="truncate text-xs text-ink/65" title={file.name}>{file.name}</span><button type="button" aria-label={`Download ${file.name}`} disabled={!urls[file.id]} onClick={() => download(file)} className="grid size-8 shrink-0 place-items-center rounded-lg border border-sand text-brand hover:bg-cream disabled:opacity-40"><ArrowDownToLine size={15} /></button></div>
      </div>
      })}
    </div>
    {pageCount > 1 && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-sand pt-3">
      <span className="text-xs text-ink/55">Showing {page * pageSize + 1}–{Math.min((page + 1) * pageSize, files.length)} of {files.length} photos</span>
      <div className="flex gap-2">
        <button type="button" disabled={page === 0} onClick={() => setPage((current) => current - 1)} className="min-h-9 rounded-lg border border-sand px-3 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
        <button type="button" disabled={page >= pageCount - 1} onClick={() => setPage((current) => current + 1)} className="min-h-9 rounded-lg border border-sand px-3 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40">Next</button>
      </div>
    </div>}
    {preview && <div role="dialog" aria-modal="true" aria-label={`Preview ${preview.name}`} onClick={() => setPreview(null)} className="fixed inset-0 z-[90] grid place-items-center bg-black/80 p-4"><button type="button" onClick={() => setPreview(null)} className="absolute right-5 top-5 rounded-full bg-white px-4 py-2 text-sm font-semibold">Close</button><img src={preview.url} alt={preview.name} className="max-h-[88vh] max-w-full rounded-xl object-contain" /></div>}
  </>
}

function OrderItem({ item, index, image, onDownloadPhotos, zipLoading }) {
  const itemName = `${item.name ?? ''} ${item.optionLabel ?? ''}`
  const label = item.kind === 'magazine' ? 'Magazine'
    : item.kind === 'song-book' ? 'Song Book'
      : item.kind === 'addon' ? 'Add-on'
        : item.kind === 'frame' || /frame/i.test(itemName) ? 'Frame'
          : item.kind === 'polaroids' || /polaroid/i.test(itemName) ? 'Polaroids'
            : item.id === 'photo-strip' || /photo\s*strip/i.test(itemName) ? 'Photo Strip'
              : item.kind === 'mini-magazine' || /mini.*magazine|magazine.*mini/i.test(itemName) ? 'Mini Magazine'
                : item.kind === 'gift-card' || /gift\s*card/i.test(itemName) ? 'Gift Card'
                  : item.kind === 'wish-card' || /wish\s*card/i.test(itemName) ? 'Wish Card'
                    : item.id === 'sticker' || /sticker/i.test(itemName) ? 'Sticker'
                      : item.kind === 'product' || !item.kind ? 'Product' : item.kind
  const magazine = item.kind === 'magazine'
  const displayQty = itemDisplayQty(item)
  const qtyBadgeText = itemQtyBadge(item)
  const borderColorName = String(
    item.meta?.borderColor
    || item.details?.find((row) => /^border\s*colou?r$/i.test(row.label))?.value
    || '',
  ).trim()
  const borderColorHex = String(item.meta?.borderColorHex || '').trim()
  return <article className="overflow-hidden rounded-xl border border-sand bg-[#fffefa]">
    <div className="flex items-center gap-3 p-4 sm:px-5">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-xs font-semibold text-white">{index + 1}</span>
      <div className={`${magazine ? 'h-20 w-16' : 'size-12'} shrink-0 overflow-hidden rounded-lg bg-cream`}><SmartImage src={item.image || image} alt={item.name} /></div>
      <div className="min-w-0 flex-1"><p className="truncate font-semibold">{item.name}</p><div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink/60"><span className="rounded-full bg-sand/70 px-2 py-0.5">{label}</span>{borderColorName && <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-cream px-2 py-0.5 font-medium text-brand">{borderColorHex && <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: borderColorHex }} />}<span>{borderColorName} border</span></span>}{item.optionLabel && <span>{item.optionLabel}</span>}</div></div>
      <div className="shrink-0 text-right">
        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums sm:text-sm ${displayQty > 1 ? 'border-amber-300 bg-amber-100 text-amber-950 shadow-xs' : 'border-sand bg-cream text-ink/80'}`}>
          {qtyBadgeText}
        </span>
        <p className="mt-1 font-semibold">{formatPrice(item.price * item.qty)}</p>
      </div>
    </div>
    {(item.details?.length > 0 || item.note || item.photos || item.design) && <div className="border-t border-sand px-4 pb-4 sm:px-5">
      {item.design?.custom && <div className="mt-4 rounded-lg border border-brand/30 bg-cream p-3 text-sm"><p className="font-semibold text-brand">Customer's own design</p><p className="mt-0.5 text-ink/70">No template chosen. Print the uploaded picture exactly as it was sent.</p></div>}
      {item.design?.image && <div className="mt-4"><h3 className="mb-2 text-xs font-semibold text-ink/65">Selected design</h3><div className="flex items-center gap-3 rounded-lg bg-cream p-3"><a href={item.design.image} target="_blank" rel="noreferrer" className="block size-24 shrink-0 overflow-hidden rounded-lg bg-white"><SmartImage src={item.design.image} alt={item.design.name || 'Selected design'} /></a><p className="text-sm font-medium">{item.design.name || 'Unnamed design'}</p></div></div>}
      {item.details?.length > 0 && <><h3 className="mb-2 mt-4 text-xs font-semibold text-ink/65">Personalization</h3><dl className="grid gap-2 sm:grid-cols-2">{item.details.map((row, n) => <LabelValue key={`${row.label}-${n}`} label={row.label}><ExpandableText>{row.value}</ExpandableText></LabelValue>)}</dl></>}
      {item.note && <div className="mt-4"><p className="mb-1 text-xs text-ink/55">Customer note</p><div className="rounded-lg bg-cream p-3 text-sm text-ink/80"><ExpandableText>{item.note}</ExpandableText></div></div>}
      {item.photos && <><div className="mt-4 flex flex-wrap items-center justify-between gap-2"><h3 className="text-xs font-semibold text-ink/65">Item photos{item.photos.count ? ` · ${item.photos.count}` : ''}</h3>{item.photos.files?.length > 0 && <button type="button" disabled={zipLoading} onClick={onDownloadPhotos} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-sand bg-white px-3 text-xs font-medium hover:bg-cream disabled:opacity-50"><ArrowDownToLine size={14} />{zipLoading ? 'Preparing ZIP…' : 'Download photos (ZIP)'}</button>}</div><PhotoGallery photos={item.photos} />{item.photos.reference && <div className="mt-4"><h4 className="mb-2 text-xs font-semibold text-ink/65">Design reference</h4><PhotoGallery photos={{ count: 1, files: [item.photos.reference] }} /></div>}</>}
    </div>}
  </article>
}

const FRAUD_STYLES = {
  safe: { box: 'border-emerald-200 bg-emerald-50/75', badge: 'bg-emerald-600 text-white', text: 'text-emerald-900', Icon: ShieldCheck },
  caution: { box: 'border-amber-200 bg-amber-50/80', badge: 'bg-amber-600 text-white', text: 'text-amber-950', Icon: ShieldAlert },
  unsafe: { box: 'border-red-200 bg-red-50/85', badge: 'bg-red-600 text-white', text: 'text-red-900', Icon: ShieldAlert },
  new: { box: 'border-sand bg-cream', badge: 'bg-ink/70 text-white', text: 'text-ink', Icon: ShieldQuestion },
}

function FraudCheckCard({ phone }) {
  const normalized = normalizeBangladeshPhone(phone)
  const [state, setState] = useState({ status: 'idle', data: null, error: '' })
  const [refreshTick, setRefreshTick] = useState(0)
  const hasCheckedOnceRef = useRef(false)

  useEffect(() => {
    if (!normalized) {
      setState({ status: 'invalid', data: null, error: '' })
      return undefined
    }
    const controller = new AbortController()
    const delay = hasCheckedOnceRef.current ? 400 : 0
    const timer = window.setTimeout(async () => {
      setState((prev) => ({ status: 'loading', data: prev.data, error: '' }))
      try {
        const record = await checkSteadfastFraud(normalized, { signal: controller.signal })
        if (!controller.signal.aborted) {
          hasCheckedOnceRef.current = true
          setState({ status: 'done', data: evaluateFraudRisk(record), error: '' })
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          hasCheckedOnceRef.current = true
          setState({ status: 'error', data: null, error: error instanceof Error ? error.message : 'Could not run fraud check.' })
        }
      }
    }, delay)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [normalized, refreshTick])

  if (state.status === 'invalid') {
    return <div className="rounded-xl border border-sand bg-cream/70 p-3 text-xs text-ink/60">Enter a valid 11-digit recipient phone number (01XXXXXXXXX) to run the Steadfast fraud check.</div>
  }

  const risk = state.data
  const theme = risk ? FRAUD_STYLES[risk.status] : FRAUD_STYLES.new
  const StatusIcon = theme.Icon

  return <div aria-live="polite" className={`rounded-xl border p-3.5 transition-colors ${state.status === 'error' ? 'border-amber-200 bg-amber-50/70' : theme.box}`}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-2">
        {state.status === 'loading'
          ? <LoaderCircle size={16} className="shrink-0 animate-spin text-brand" />
          : <StatusIcon size={16} className={`shrink-0 ${state.status === 'error' ? 'text-amber-700' : theme.text}`} />}
        <span className="text-xs font-semibold uppercase tracking-[.08em] text-ink/70">Fraud check · {normalized}</span>
        {risk && <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${theme.badge}`}>{risk.label}</span>}
      </div>
      <button type="button" disabled={state.status === 'loading'} onClick={() => setRefreshTick((n) => n + 1)} className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-black/10 bg-white/80 px-2.5 text-xs font-medium text-ink hover:bg-white disabled:opacity-50"><RefreshCw size={12} className={state.status === 'loading' ? 'animate-spin' : ''} />Re-check</button>
    </div>

    {state.status === 'loading' && !risk && <p className="mt-2 text-xs text-ink/60">Checking customer delivery history on Steadfast…</p>}
    {state.status === 'error' && <p className="mt-2 text-xs text-amber-900">{state.error}</p>}

    {risk && <>
      <p className={`mt-2 text-xs font-medium ${theme.text}`}>{risk.summary}</p>
      <dl className="mt-2.5 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <div className="rounded-lg bg-white/85 px-2.5 py-2">
          <dt className="text-[11px] text-ink/55">Delivered</dt>
          <dd className="mt-0.5 font-semibold text-ink">{risk.deliveredCount}{risk.deliveryRatio != null ? ` (${risk.deliveryRatio}%)` : ''}</dd>
        </div>
        <div className="rounded-lg bg-white/85 px-2.5 py-2">
          <dt className="text-[11px] text-ink/55">Cancelled</dt>
          <dd className="mt-0.5 font-semibold text-ink">{risk.cancelledCount}{risk.cancellationRatio != null ? ` (${risk.cancellationRatio}%)` : ''}</dd>
        </div>
        <div className="rounded-lg bg-white/85 px-2.5 py-2">
          <dt className="text-[11px] text-ink/55">Reports</dt>
          <dd className={`mt-0.5 font-semibold ${risk.totalReports > 0 || risk.doubtfulReports ? 'text-red-700' : 'text-ink'}`}>{risk.totalReports}{risk.doubtfulReports ? ' · Doubtful' : ''}</dd>
        </div>
        <div className="rounded-lg bg-white/85 px-2.5 py-2">
          <dt className="text-[11px] text-ink/55">{risk.score != null ? 'Score' : 'Volume'}</dt>
          <dd className="mt-0.5 font-semibold capitalize text-ink">{risk.score != null ? risk.score : (risk.volumeRange || risk.volumeBand || '—')}</dd>
        </div>
      </dl>
      {(risk.fraudCategories.length > 0 || risk.reasons.length > 0) && <div className="mt-2.5 flex flex-wrap gap-1.5">
        {risk.fraudCategories.map((category) => <span key={category} className="rounded-md bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-800">{category}</span>)}
        {risk.reasons.map((reason) => <span key={reason} className="rounded-md bg-white/85 px-2 py-0.5 text-[11px] text-ink/75">{reason}</span>)}
      </div>}
    </>}
  </div>
}

export default function OrderDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state: locationState } = useLocation()
  // Return to the exact list (filters, page) the admin came from.
  const listPath = typeof locationState?.from === 'string' && /^\/admin\/(orders|dispatched-orders|completed-orders|cancelled-orders)(\?|$)/.test(locationState.from)
    ? locationState.from
    : '/admin/orders'
  const backLabel = listPath.startsWith('/admin/dispatched-orders')
    ? 'Dispatched orders'
    : listPath.startsWith('/admin/completed-orders')
      ? 'Completed orders'
      : listPath.startsWith('/admin/cancelled-orders')
        ? 'Cancelled orders'
        : 'All orders'
  const orders = useAsync(ordersApi.list)
  const addons = useAsync(addonsApi.list)
  const magazines = useAsync(getMagazines)
  const settingsData = useAsync(getOrderSettings)
  const now = useMemo(() => new Date(), [])
  const [notice, setNotice] = useState({ type: '', text: '' })
  const [noteText, setNoteText] = useState('')
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState(null)
  const [addingItem, setAddingItem] = useState(false)
  const [editError, setEditError] = useState('')
  const [zipLoading, setZipLoading] = useState('')
  const [dispatchForm, setDispatchForm] = useState(null)
  const [dispatchError, setDispatchError] = useState('')
  const [addressPrompt, setAddressPrompt] = useState(null)
  const [dispatching, setDispatching] = useState(false)
  const [refreshingStatus, setRefreshingStatus] = useState(false)
  const [copiedTrackingCode, setCopiedTrackingCode] = useState(false)
  const [webhookLogs, setWebhookLogs] = useState(null)
  const [logScope, setLogScope] = useState('order')
  const [logsLoading, setLogsLoading] = useState(false)
  const [logsError, setLogsError] = useState('')
  const actionBusyRef = useRef(false)
  useEffect(() => {
    if (!notice.text || notice.type === 'error' || notice.type === 'warn') return undefined
    const timer = window.setTimeout(() => setNotice({ type: '', text: '' }), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    if (!copiedTrackingCode) return undefined
    const timer = window.setTimeout(() => setCopiedTrackingCode(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copiedTrackingCode])
  const order = orders.data?.find((o) => o.id === id)
  const back = <Link to={listPath} className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"><ArrowLeft size={16} /> {backLabel}</Link>
  if (orders.loading && !orders.data) return <p className="py-10 text-center text-ink/60">Loading…</p>
  if (orders.error || !order) return <div>{back}<div className="rounded-2xl border border-dashed border-sand bg-white py-16 text-center"><p className="font-semibold">{orders.error ? 'The order could not be loaded.' : 'Order not found.'}</p><p className="mt-1 text-sm text-ink/60">{orders.error ? 'Please refresh the page.' : 'It may have been deleted.'}</p></div></div>

  const c = order.customer ?? {}
  const manualOrder = isManualAdminOrder(order)
  const missingManualAddress = manualOrder && !hasManualOrderAddress(order)
  const settings = settingsData.data ?? {}
  const urgency = getUrgency(order, settings, now)
  const allItems = order.items ?? []
  const itemCount = allItems.reduce((sum, item) => sum + itemDisplayQty(item), 0)
  const summary = formatOrderSummary(order, settings, now)
  const changeStatus = async (status) => {
    if (actionBusyRef.current) return false
    actionBusyRef.current = true
    setNotice({ type: '', text: '' })
    try {
      const changedAt = new Date().toISOString()
      await ordersApi.updateStatus(order.id, status, { statusUpdatedAt: changedAt, ...(status === 'Delivered' ? { completedAt: changedAt } : {}) })
      await orders.reload()
      if (status === 'In production') {
        setNotice({ type: 'ok', text: 'Order marked as preparing. Customer tracking has been updated.' })
        return true
      }
      const destination = status === 'Delivered'
        ? '/admin/completed-orders?date=all'
        : status === 'Cancelled'
          ? '/admin/cancelled-orders?date=all'
          : status === 'Shipped'
            ? '/admin/dispatched-orders?date=all'
            : '/admin/orders?date=all'
      navigate(destination)
      return true
    }
    catch { setNotice({ type: 'error', text: 'The status could not be saved. Please try again.' }); return false }
    finally { actionBusyRef.current = false }
  }
  const saveNote = async () => {
    const text = noteText.trim()
    if (!text || actionBusyRef.current) return
    actionBusyRef.current = true
    const notes = [...(order.adminNotes ?? []), { text, createdAt: new Date().toISOString(), author: 'Admin' }]
    try { await ordersApi.save({ ...order, adminNotes: notes }); await orders.reload(); setNoteText(''); setNotice({ type: 'ok', text: 'Admin note saved.' }) }
    catch { setNotice({ type: 'error', text: 'The note could not be saved. Please try again.' }) }
    finally { actionBusyRef.current = false }
  }
  const closeEditor = () => {
    setEditing(false)
    setAddingItem(false)
    setEditError('')
  }
  const updateEditItem = (editKey, field, value) => {
    setEditForm((curr) => curr && ({
      ...curr,
      editItems: curr.editItems.map((row) => row.editKey === editKey ? { ...row, [field]: value } : row),
    }))
  }
  const removeEditItem = (editKey) => {
    setEditForm((curr) => {
      if (!curr || curr.editItems.length <= 1) return curr
      return { ...curr, editItems: curr.editItems.filter((row) => row.editKey !== editKey) }
    })
  }
  const appendEditItem = (newItem) => {
    const editKey = `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    setEditForm((curr) => curr && ({
      ...curr,
      editItems: [
        ...curr.editItems,
        {
          editKey,
          item: newItem,
          qty: String(Math.max(1, Number(newItem.qty) || 1)),
          price: String(newItem.price ?? 0),
          isNew: true,
        },
      ],
    }))
    setAddingItem(false)
    setEditError('')
  }
  const saveEdit = async (event) => {
    event.preventDefault()
    if (actionBusyRef.current || !editForm) return
    setEditError('')
    if (!editForm.editItems?.length) {
      setEditError('An order must have at least one item.')
      return
    }
    actionBusyRef.current = true
    try {
      const items = editForm.editItems.map((row) => ({
        ...row.item,
        qty: Math.max(1, Math.floor(Number(row.qty) || 1)),
        price: Math.max(0, Number(row.price) || 0),
      }))
      const totals = items.reduce((sum, item) => {
        const key = item.kind === 'magazine' ? 'magazineTotal' : item.kind === 'addon' ? 'addonTotal' : 'otherTotal'
        sum[key] += item.price * (Number(item.qty) || 0)
        return sum
      }, { magazineTotal: 0, addonTotal: 0, otherTotal: 0 })
      const deliveryCharge = Math.max(0, Number(editForm.deliveryCharge) || 0)
      const rushCharge = Math.max(0, Number(editForm.rushCharge) || 0)
      const total = totals.magazineTotal + totals.addonTotal + totals.otherTotal + deliveryCharge + rushCharge
      const advancePaid = Math.min(total, Math.max(0, Number(editForm.advancePaid) || 0))
      const deliveryInfo = {
        ...(order.deliveryInfo ?? {}),
        locationLabel: editForm.locationLabel,
        city: editForm.city,
        date: editForm.deliveryDate,
      }
      const delivery = [editForm.locationLabel, editForm.deliveryDate ? longDate(editForm.deliveryDate) : '']
        .filter(Boolean).join(' · ') || order.delivery
      const trackingUrl = String(editForm.trackingUrl || '').trim()
      if (trackingUrl && !isSteadfastUrl(trackingUrl)) {
        setEditError('Use the HTTPS tracking link from Steadfast.')
        setNotice({ type: 'error', text: 'Use the HTTPS tracking link from Steadfast.' })
        return
      }
      const updatedOrderForPayment = { ...order, items }
      const editedStreet = String(editForm.address ?? '').trim()
      const editedCity = String(editForm.city ?? '').trim()
      const editedFullAddress = manualOrder
        ? (editedStreet ? [editedStreet, editedCity].filter(Boolean).join(', ') : '')
        : [editForm.address, editForm.city].filter(Boolean).join(', ')
      await ordersApi.save({
        ...order,
        trackingUrl,
        customer: {
          ...c,
          name: editForm.name,
          phone: editForm.phone,
          whatsapp: editForm.phone,
          instagram: editForm.instagram,
          email: editForm.email,
          note: editForm.note,
          recipient: editForm.recipient,
          deliveryPhone: editForm.deliveryPhone,
          address: editedFullAddress,
          ...(manualOrder ? { deliveryAddress: editedStreet } : {}),
        },
        items,
        ...totals,
        deliveryInfo: {
          ...deliveryInfo,
          phone: editForm.deliveryPhone || editForm.phone,
          ...(manualOrder ? { address: editedStreet } : {}),
        },
        delivery,
        deliveryCharge,
        rushCharge,
        ...syncOrderPaymentFields(updatedOrderForPayment, total, advancePaid),
        total,
      })
      await orders.reload(); closeEditor(); setNotice({ type: 'ok', text: 'Order details updated.' })
    } catch {
      setEditError('Order details could not be saved. Please try again.')
      setNotice({ type: 'error', text: 'Order details could not be saved.' })
    } finally { actionBusyRef.current = false }
  }
  const openEditor = () => {
    const city = order.deliveryInfo?.city ?? ''
    const fullAddress = c.address ?? ''
    const address = city && fullAddress.toLowerCase().endsWith(`, ${city}`.toLowerCase())
      ? fullAddress.slice(0, -(city.length + 2))
      : fullAddress
    setEditForm({
      name: c.name ?? '', phone: c.phone ?? '', instagram: c.instagram ?? '', email: c.email ?? '', note: c.note ?? '',
      recipient: c.recipient ?? '', deliveryPhone: c.deliveryPhone ?? c.phone ?? '', address, city,
      locationLabel: order.deliveryInfo?.locationLabel ?? order.delivery?.split(' · ')[0] ?? '',
      deliveryDate: order.deliveryInfo?.date ?? '',
      trackingUrl: order.trackingUrl ?? '',
      editItems: allItems.map((item, idx) => ({
        editKey: `existing-${idx}-${item.id || 'item'}`,
        item,
        qty: String(Math.max(1, Number(item.qty) || 1)),
        price: String(item.price ?? 0),
        isNew: false,
      })),
      deliveryCharge: String(order.deliveryCharge ?? 0), rushCharge: String(order.rushCharge ?? 0),
      advancePaid: String(order.advancePaid ?? 0),
    })
    setAddingItem(false)
    setEditError('')
    setEditing(true)
  }
  const buildDispatchDraft = (addressOverride = c.address || '') => {
    const phone = String(c.deliveryPhone || c.phone || '').replace(/\D/g, '')
    const localPhone = phone.startsWith('8801') ? phone.slice(2) : phone
    const altBd = c.phone && c.phone !== (c.deliveryPhone || c.phone) ? normalizeBangladeshPhone(c.phone) : ''
    return {
      recipient_name: c.recipient || c.name || '',
      recipient_phone: localPhone,
      alternative_phone: altBd,
      recipient_address: addressOverride,
      cod_amount: String(Math.max(0, (Number(order.total) || 0) - (Number(order.advancePaid) || 0))),
      note: '',
    }
  }
  const openAddressPrompt = () => {
    setAddressPrompt({
      address: '',
      city: order.deliveryInfo?.city ?? '',
      error: '',
      saving: false,
    })
  }
  const openDispatch = () => {
    if (missingManualAddress) {
      openAddressPrompt()
      return
    }
    setDispatchError('')
    setDispatchForm(buildDispatchDraft())
  }
  const saveManualAddress = async ({ continueToDispatch = true } = {}) => {
    if (!addressPrompt || addressPrompt.saving || actionBusyRef.current) return
    const street = String(addressPrompt.address || '').trim()
    const city = String(addressPrompt.city || '').trim()
    if (!street) {
      setAddressPrompt((current) => current && ({ ...current, error: 'Please enter the customer\'s delivery address before dispatching.' }))
      return
    }
    actionBusyRef.current = true
    setAddressPrompt((current) => current && ({ ...current, error: '', saving: true }))
    const fullAddress = [street, city].filter(Boolean).join(', ')
    try {
      await ordersApi.save({
        ...order,
        customer: {
          ...c,
          address: fullAddress,
          deliveryAddress: street,
        },
        deliveryInfo: {
          ...(order.deliveryInfo ?? {}),
          address: street,
          city,
        },
      })
      await orders.reload()
      setAddressPrompt(null)
      setNotice({ type: 'ok', text: 'Delivery address saved.' })
      if (continueToDispatch) {
        setDispatchError('')
        setDispatchForm(buildDispatchDraft(fullAddress))
      }
    } catch {
      setAddressPrompt((current) => current && ({
        ...current,
        saving: false,
        error: 'Could not save the delivery address. Please try again.',
      }))
    } finally {
      actionBusyRef.current = false
    }
  }
  const submitDispatch = async (event) => {
    event.preventDefault()
    if (!dispatchForm || dispatching) return
    setDispatchError('')
    if (manualOrder && !String(dispatchForm.recipient_address || '').trim()) {
      setDispatchError('Delivery address is required before dispatching this manual order.')
      return
    }
    setDispatching(true)
    setNotice({ type: '', text: '' })
    const outcome = await dispatchOrder({ order, form: dispatchForm, email: c.email || '', createConsignment: createSteadfastConsignment, recordShipment: ordersApi.recordShipment })
    try {
      if (outcome.ok) {
        try { await orders.reload() } catch { /* the shipment is saved; a stale list is refreshed on the next load */ }
        setDispatchForm(null)
        setDispatchError('')
        const successText = `Parcel created at Steadfast! Tracking: ${outcome.fields.trackingNumber}${outcome.fields.consignmentId ? ` · Consignment #${outcome.fields.consignmentId}` : ''}.`
        setNotice({ type: 'ok', text: successText })
      } else if (outcome.stage === 'validation') {
        setDispatchError(outcome.message)
      } else {
        setNotice({ type: outcome.stage === 'save' ? 'warn' : 'error', text: outcome.message })
        if (outcome.stage !== 'courier') setDispatchForm(null)
      }
    } finally { setDispatching(false) }
  }
  const handleRefreshCourierStatus = async () => {
    if (refreshingStatus) return
    setRefreshingStatus(true)
    setNotice({ type: '', text: '' })
    try {
      const result = await refreshSteadfastStatus(order.id)
      await orders.reload()
      setNotice({
        type: 'ok',
        text: result.changed
          ? `Courier status updated to ${result.courierStatusLabel || result.courierStatus}.`
          : `Status checked — still ${result.courierStatusLabel || result.courierStatus}.`,
      })
    } catch (error) {
      setNotice({
        type: 'error',
        text: error instanceof Error ? error.message : 'Could not refresh status from Steadfast.',
      })
    } finally {
      setRefreshingStatus(false)
    }
  }
  const handleLoadWebhookLogs = async (scope = logScope) => {
    if (logsLoading) return
    setLogScope(scope)
    setLogsLoading(true)
    setLogsError('')
    try {
      const logs = await fetchSteadfastWebhookLogs(scope === 'all' ? '' : order.id, 20)
      setWebhookLogs(logs)
    } catch (error) {
      setLogsError(error instanceof Error ? error.message : 'Could not load webhook logs.')
    } finally {
      setLogsLoading(false)
    }
  }
  const handleClearUnauthorizedLogs = async () => {
    if (logsLoading) return
    setLogsLoading(true)
    setLogsError('')
    try {
      const deleted = await clearUnauthorizedWebhookLogs()
      const logs = await fetchSteadfastWebhookLogs(logScope === 'all' ? '' : order.id, 20)
      setWebhookLogs(logs)
      setNotice({ type: 'ok', text: deleted ? `Cleared ${deleted} old unauthorized log${deleted === 1 ? '' : 's'}.` : 'No unauthorized logs to clear.' })
    } catch (error) {
      setLogsError(error instanceof Error ? error.message : 'Could not clear unauthorized logs.')
    } finally {
      setLogsLoading(false)
    }
  }
  const remove = async () => {
    if (!window.confirm(`Delete order ${order.id}? This cannot be undone.`)) return
    try { await ordersApi.remove(order.id); navigate(listPath) }
    catch { setNotice({ type: 'error', text: 'The order could not be deleted. Please try again.' }) }
  }
  const addonImage = (item) => addons.data?.find((a) => a.id === item.id)?.image ?? ''
  const downloadPhotos = async (groups, key, filename) => {
    setZipLoading(key)
    setNotice({ type: '', text: '' })
    try {
      await downloadPhotoZip(groups.flatMap(({ photos, folder }) => photos.map((photo) => ({
        ...photo, folder,
        getBlob: () => photoStore.getBlob(photo.id, photo.storageKey, adminAuth),
      }))), filename)
      if (['New', 'Confirmed'].includes(order.status)) {
        const updated = await changeStatus('In production')
        if (updated) setNotice({ type: 'ok', text: 'Photo ZIP downloaded. Order marked as preparing; customer tracking has been updated.' })
      } else {
        setNotice({ type: 'ok', text: 'Photo ZIP downloaded.' })
      }
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Could not create the photo ZIP.' })
    } finally { setZipLoading('') }
  }
  const subtotal = (Number(order.magazineTotal) || 0) + (Number(order.addonTotal) || 0) + (Number(order.otherTotal) || 0)
  const liveEditTotals = editForm ? (() => {
    const itemsSubtotal = (editForm.editItems ?? []).reduce(
      (sum, row) => sum + Math.max(0, Number(row.price) || 0) * Math.max(1, Math.floor(Number(row.qty) || 1)),
      0,
    )
    const deliveryCharge = Math.max(0, Number(editForm.deliveryCharge) || 0)
    const rushCharge = Math.max(0, Number(editForm.rushCharge) || 0)
    const total = itemsSubtotal + deliveryCharge + rushCharge
    const advancePaid = Math.min(total, Math.max(0, Number(editForm.advancePaid) || 0))
    const due = Math.max(0, total - advancePaid)
    const diff = total - (Number(order.total) || 0)
    return { itemsSubtotal, deliveryCharge, rushCharge, total, advancePaid, due, diff }
  })() : null
  const copySummary = async () => {
    const ok = await copyText(summary)
    setNotice(ok ? { type: 'ok', text: 'Production summary copied.' } : { type: 'error', text: 'Could not copy the production summary.' })
  }

  return <div className="pb-8">
    {back}
    <header className="mb-5 flex items-start justify-between gap-2 sm:mb-7 sm:items-end sm:gap-4">
      <div className="min-w-0 flex-1"><div className="mb-2 flex flex-wrap items-center gap-2"><StatusBadge status={order.status} /><UrgencyPill urgency={urgency} /></div><h1 className="break-words font-serif text-[1.7rem] leading-tight sm:text-[2.1rem]">Order {order.id}</h1><div className="mt-1 flex items-baseline justify-between gap-2 sm:block"><p className="text-xs text-ink/60 sm:text-sm">Placed {when(order.createdAt)}</p><p className="shrink-0 font-serif text-xl font-semibold sm:hidden">{formatPrice(order.total)}</p></div></div>
      <div className="flex shrink-0 flex-wrap items-start justify-end gap-2 sm:items-end sm:gap-4"><button type="button" title="Copy production summary" aria-label="Copy production summary" onClick={copySummary} className="inline-flex size-10 items-center justify-center rounded-xl border border-sand bg-white text-brand transition hover:bg-cream sm:size-11"><Copy size={17} /></button><InvoiceButton order={order} className="justify-end" /><div className="hidden text-right sm:block"><p className="text-xs uppercase tracking-widest text-ink/50">Total amount</p><p className="font-serif text-3xl font-semibold">{formatPrice(order.total)}</p></div></div>
    </header>

    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="order-last space-y-5 xl:order-first">
        <Card title="Customer">
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            <div className="flex min-w-0 gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cream text-brand"><UserRound size={18} /></span><LabelValue label="Customer name">{c.name}</LabelValue></div>
            {c.phone && <div className="flex min-w-0 gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cream text-brand"><MessageCircle size={18} /></span><LabelValue label="WhatsApp"><a href={`https://wa.me/${whatsappNumber(c.phone) || String(c.phone).replace(/\D/g, '')}`} className="text-brand hover:underline">{c.phone}</a></LabelValue></div>}
            {c.instagram && <div className="flex min-w-0 gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cream text-brand"><Instagram size={18} /></span><LabelValue label="Instagram"><a href={`https://instagram.com/${String(c.instagram).replace(/^@/, '')}`} target="_blank" rel="noreferrer" className="text-brand hover:underline">{c.instagram}</a></LabelValue></div>}
            {c.email && <div className="flex min-w-0 gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cream text-brand"><Mail size={18} /></span><LabelValue label="Email"><a href={`mailto:${c.email}`} className="text-brand hover:underline">{c.email}</a></LabelValue></div>}
          </div>
          {c.note && <p className="mt-5 rounded-xl bg-cream p-3 text-sm text-ink/75">{c.note}</p>}
        </Card>

        <Card title={`Ordered items · ${allItems.length}`} aside={<span className="text-xs text-ink/55">{itemCount} units total</span>}>
          <div className="space-y-3">{allItems.map((item, index) => {
            const zipFilename = safeFilenamePart(c.name || c.recipient || 'Order')
            const image = item.kind === 'addon'
              ? addonImage(item)
              : item.kind === 'magazine'
                ? magazines.data?.find((magazine) => magazine.id === item.id)?.image ?? ''
                : ''
            return <OrderItem key={`${item.id}-${index}`} item={item} index={index} image={image} zipLoading={zipLoading === `item-${index + 1}`} onDownloadPhotos={() => downloadPhotos([{ photos: item.photos?.files ?? [], folder: '' }], `item-${index + 1}`, zipFilename)} />
          })}</div>
        </Card>

        {order.screenshots?.length > 0 && <Card title="Message screenshots" aside={<span className="text-xs text-ink/55">{order.source}</span>}>
          <div className="flex flex-wrap gap-3">{order.screenshots.map((url, index) => <a key={url} href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-sand bg-cream"><img src={url} alt={`Screenshot ${index + 1}`} loading="lazy" className="h-44 w-auto max-w-full object-contain" /></a>)}</div>
        </Card>}

        <Card title="Admin notes" aside={<span className="text-xs text-ink/55">Internal only</span>}>
          <div className="space-y-2">
            {(order.adminNotes ?? []).map((note, index) => <div key={`${note.createdAt}-${index}`} className="rounded-xl bg-cream p-3"><p className="text-xs text-ink/55">{note.author || 'Admin'} · {when(note.createdAt)}</p><p className="mt-0.5 whitespace-pre-wrap text-sm">{note.text}</p></div>)}
            {!order.adminNotes?.length && <p className="text-sm text-ink/55">No internal notes yet.</p>}
          </div>
          <label htmlFor="admin-note" className="mb-1 mt-4 block text-xs text-ink/55">Add a note</label>
          <textarea id="admin-note" value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Write an internal note for the team..." rows={4} className="w-full resize-y rounded-xl border border-sand bg-white p-3 text-sm outline-none focus:border-brand" />
          <div className="mt-3 text-right"><button type="button" disabled={!noteText.trim()} onClick={saveNote} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-45"><Send size={15} /> Save note</button></div>
        </Card>

        {(hasShipment(order) || order.trackingHistory?.length > 0) && (
          <Card
            title="Tracking & webhook history"
            aside={(
              <button
                type="button"
                disabled={logsLoading}
                onClick={() => handleLoadWebhookLogs(logScope)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-sand bg-cream/60 px-3 text-xs font-semibold text-brand transition hover:border-brand/30 hover:bg-cream disabled:opacity-50"
              >
                <RefreshCw size={12} className={logsLoading ? 'animate-spin' : ''} />
                {webhookLogs ? 'Refresh logs' : 'Webhook logs'}
              </button>
            )}
          >
            {Array.isArray(order.trackingHistory) && order.trackingHistory.length > 0 ? (
              <ol className="relative space-y-3 pl-5 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-sand">
                {[...order.trackingHistory]
                  .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))
                  .map((entry, idx) => {
                    const entryMeta = courierStatusMeta(entry.courierStatus)
                    const sourceBadge = entry.source === 'Webhook'
                      ? 'bg-sky-50 text-sky-800 border-sky-200'
                      : entry.source === 'API'
                        ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                        : 'bg-cream text-ink/75 border-sand'
                    const dotColor = entry.source === 'Webhook'
                      ? 'bg-sky-500 ring-sky-100'
                      : entry.source === 'API'
                        ? 'bg-indigo-500 ring-indigo-100'
                        : 'bg-brand ring-brand/15'
                    return (
                      <li key={`${entry.timestamp || 'none'}-${entry.source}-${idx}`} className="relative">
                        <span aria-hidden="true" className={`absolute -left-5 top-3.5 size-3.5 rounded-full border-2 border-white ring-2 ${dotColor}`} />
                        <div className="rounded-xl border border-sand/80 bg-[#FFFEFB] px-3.5 py-2.5 text-xs shadow-[0_1px_2px_rgba(42,26,28,0.03)]">
                          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${sourceBadge}`}>{entry.source || 'Admin'}</span>
                              {entryMeta && <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${entryMeta.pill}`}>{entryMeta.label}</span>}
                              {entry.status && <span className="font-semibold text-ink">{entry.status}</span>}
                            </div>
                            {entry.timestamp && (
                              <span className="inline-flex shrink-0 items-center gap-1 text-[11px] tabular-nums text-ink/55">
                                <Clock3 size={11} aria-hidden="true" />
                                {when(entry.timestamp)}
                              </span>
                            )}
                          </div>
                          {entry.description && <p className="mt-1.5 break-words leading-relaxed text-ink/75">{entry.description}</p>}
                        </div>
                      </li>
                    )
                  })}
              </ol>
            ) : (
              <div className="rounded-xl border border-dashed border-sand bg-cream/40 px-4 py-5 text-center text-xs text-ink/60">
                No tracking or webhook updates recorded yet. Real-time updates from Steadfast will appear here automatically.
              </div>
            )}

            {logsError && <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{logsError}</p>}

            {Array.isArray(webhookLogs) && (
              <div className="mt-5 border-t border-dashed border-sand pt-4">
                <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-[.08em] text-ink/60">
                      Steadfast webhook logs ({webhookLogs.length})
                    </h3>
                    {webhookLogs.some((log) => log.outcome === 'unauthorized') && (
                      <button
                        type="button"
                        disabled={logsLoading}
                        onClick={handleClearUnauthorizedLogs}
                        className="rounded-lg border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                      >
                        Clear old errors
                      </button>
                    )}
                  </div>
                  <div className="inline-flex w-full rounded-xl border border-sand bg-cream p-0.5 text-xs font-medium sm:w-auto">
                    <button
                      type="button"
                      disabled={logsLoading}
                      onClick={() => handleLoadWebhookLogs('order')}
                      className={`min-h-8 flex-1 rounded-lg px-3 py-1 transition sm:flex-none ${logScope === 'order' ? 'bg-white font-semibold text-brand shadow-xs' : 'text-ink/65 hover:text-ink'}`}
                    >
                      This order
                    </button>
                    <button
                      type="button"
                      disabled={logsLoading}
                      onClick={() => handleLoadWebhookLogs('all')}
                      className={`min-h-8 flex-1 rounded-lg px-3 py-1 transition sm:flex-none ${logScope === 'all' ? 'bg-white font-semibold text-brand shadow-xs' : 'text-ink/65 hover:text-ink'}`}
                    >
                      All recent
                    </button>
                  </div>
                </div>
                {webhookLogs.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-sand bg-cream/40 px-3.5 py-4 text-xs leading-relaxed text-ink/60">
                    {logScope === 'all'
                      ? 'No webhook requests have reached the Worker yet. Check Steadfast → Webhook → Delivery health.'
                      : 'No matched webhook logs for this order yet. Switch to "All recent" to inspect recent Steadfast events.'}
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {webhookLogs.map((log) => {
                      const outcomeMeta = WEBHOOK_OUTCOME_STYLE[log.outcome] || { label: log.outcome || 'Logged', pill: 'border-sand bg-white text-ink/75' }
                      const eventLabel = WEBHOOK_EVENT_LABEL[log.notificationType] || log.notificationType || 'Webhook event'
                      const summaryText = summarizeWebhookLog(log)
                      return (
                        <li key={log.key} className="min-w-0 rounded-xl border border-sand/90 bg-gradient-to-b from-white to-cream/40 p-3 text-xs">
                          <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span className="font-semibold text-ink">{eventLabel}</span>
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${outcomeMeta.pill}`}>{outcomeMeta.label}</span>
                              {(log.orderId || log.invoice) && (
                                <span className="rounded-full border border-sand bg-white px-2 py-0.5 font-mono text-[10px] text-ink/70">
                                  #{log.orderId || log.invoice}
                                </span>
                              )}
                            </div>
                            {log.loggedAt && (
                              <span className="shrink-0 text-[11px] tabular-nums text-ink/55">{when(log.loggedAt)}</span>
                            )}
                          </div>
                          {summaryText && (
                            <p className={`mt-1.5 break-words leading-relaxed ${log.error ? 'font-medium text-red-700' : 'text-ink/75'}`}>
                              {summaryText}
                            </p>
                          )}
                          {(log.userAgent || log.hasSignatureHeader !== undefined || log.hasAuthHeader !== undefined) && (
                            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-ink/60">
                              {log.hasSignatureHeader !== undefined && (
                                <span className="rounded-md border border-sand bg-white px-2 py-0.5">X-Signature: {log.hasSignatureHeader ? 'present' : 'missing'}</span>
                              )}
                              {log.hasAuthHeader !== undefined && (
                                <span className="rounded-md border border-sand bg-white px-2 py-0.5">Auth: {log.hasAuthHeader ? 'present' : 'missing'}</span>
                              )}
                              {log.userAgent && (
                                <span className="max-w-full truncate rounded-md border border-sand bg-white px-2 py-0.5">{log.userAgent}</span>
                              )}
                            </div>
                          )}
                          {log.payload && (
                            <details className="group mt-2.5">
                              <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[11px] font-semibold text-brand hover:underline">
                                <ChevronDown size={13} className="transition-transform group-open:rotate-180" />
                                View raw JSON
                              </summary>
                              <pre className="mt-2 max-h-44 max-w-full overflow-x-auto overflow-y-auto rounded-lg border border-sand bg-[#2A1A1C] p-2.5 font-mono text-[11px] leading-relaxed text-[#FDFCF9]">
                                {JSON.stringify(log.payload, null, 2)}
                              </pre>
                            </details>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            )}
          </Card>
        )}

      </div>

      <aside className="order-first space-y-5 xl:sticky xl:top-5 xl:order-last">
        <Card title="Order actions">
          <div className="flex flex-col gap-2.5">
            {['New', 'Confirmed'].includes(order.status) && <button type="button" onClick={() => changeStatus('In production')} className="min-h-11 rounded-xl border border-[#D9C79A] bg-[#F7F0DC] px-4 text-sm font-semibold text-[#6B531A] hover:bg-[#F1E8CE]">Start preparing</button>}
            <button type="button" disabled={!['New', 'Confirmed', 'In production'].includes(order.status) || hasShipment(order)} onClick={openDispatch} className="min-h-11 rounded-xl border border-brand bg-brand px-4 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45">{hasShipment(order) ? 'Already dispatched' : 'Dispatch order'}</button>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={openEditor} className="min-h-11 rounded-xl border border-sand bg-white px-4 text-sm font-medium hover:bg-cream"><Pencil size={14} className="mr-1.5 inline" />Edit</button>
              <button type="button" disabled={['Delivered', 'Cancelled'].includes(order.status)} onClick={() => changeStatus('Delivered')} className="min-h-11 rounded-xl border border-sand bg-white px-4 text-sm font-medium hover:bg-cream disabled:cursor-not-allowed disabled:opacity-45">Complete</button>
            </div>
            <button type="button" disabled={['Delivered', 'Cancelled'].includes(order.status)} onClick={() => { if (window.confirm(`Cancel order ${order.id}?`)) changeStatus('Cancelled') }} className="min-h-11 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-medium text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-45">Cancel order</button>
          </div>
          <button type="button" onClick={remove} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 text-sm font-semibold text-red-700 hover:bg-red-100"><Trash2 size={16} /> Delete order</button>
        </Card>

        <Card title="Delivery">
          <div className="space-y-4">
            <LabelValue label="Recipient">{c.recipient || c.name}</LabelValue>
            {missingManualAddress ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50/85 p-3 text-xs text-amber-950">
                <p className="font-semibold">Delivery address not added yet</p>
                <p className="mt-1 leading-relaxed text-amber-900/80">Add the customer's address before dispatching this manual order to Steadfast.</p>
                <button
                  type="button"
                  onClick={openAddressPrompt}
                  className="mt-2.5 inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-950 transition hover:bg-amber-100/70"
                >
                  <MapPin size={13} /> Add address
                </button>
              </div>
            ) : (
              <LabelValue label="Address">{c.address}</LabelValue>
            )}
            <LabelValue label="Phone">{c.deliveryPhone || c.phone ? <a href={`tel:${c.deliveryPhone || c.phone}`} className="text-brand hover:underline">{c.deliveryPhone || c.phone}</a> : ''}</LabelValue>
            <LabelValue label="Delivery date">{order.deliveryInfo?.date ? <span className="inline-flex items-center gap-1.5"><Package size={15} />{(order.delivery || '').split(' · ').slice(1).join(' · ') || order.deliveryInfo.date}</span> : order.delivery}</LabelValue>
            {order.deliveryInfo?.locationLabel && <LabelValue label="Delivery area"><span className="inline-flex items-center gap-1.5"><MapPin size={15} />{order.deliveryInfo.locationLabel}{cityText(order) ? ` · ${cityText(order)}` : ''}</span></LabelValue>}
            {order.deliveryInfo?.date && <div className={`rounded-xl border px-3 py-2 text-sm font-semibold ${LEVEL_STYLE[urgency.level].pill}`}>{urgency.level === 'none' ? 'No longer open' : `${LEVEL_STYLE[urgency.level].title}: ${urgency.label}`}</div>}
            {hasShipment(order) && (() => {
              const trackingCode = String(order.trackingNumber || order.tracking_code || order.steadfastTrackingCode || '').trim()
              const consignmentId = String(order.consignmentId || order.consignment_id || '').trim()
              const directUrl = safeSteadfastTrackingUrl(order.trackingUrl || order.tracking_link || order.steadfastConsignment?.tracking_link || order.steadfastConsignment?.tracking_url)
              const cMeta = courierStatusMeta(order.courierStatus || order.steadfastConsignment?.status)
              const isLiveTransit = ['in_review', 'pending', 'hold'].includes(cMeta?.key)
              const lastSync = order.courierStatusUpdatedAt || order.lastTrackingSyncAt || ''
              return (
                <div className="space-y-3 rounded-2xl border border-sand bg-gradient-to-b from-[#FDFCF9] to-[#FAF4EE] p-3.5 shadow-[0_2px_10px_rgba(81,46,48,0.05)] sm:p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
                        <Truck size={15} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold tracking-[.04em] text-ink">{order.courierName || 'Steadfast Courier'}</p>
                        <p className="text-[11px] text-ink/55">Webhook live tracking</p>
                      </div>
                    </div>
                    {cMeta && (
                      <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cMeta.pill}`}>
                        <span className={`size-1.5 rounded-full ${cMeta.dot} ${isLiveTransit ? 'animate-pulse' : ''}`} />
                        {cMeta.label}
                      </span>
                    )}
                  </div>

                  <dl className="grid gap-2 text-xs">
                    {trackingCode && (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-sand/80 bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(42,26,28,0.03)]">
                        <div className="min-w-0">
                          <dt className="text-[10px] font-semibold uppercase tracking-[.08em] text-ink/50">Tracking code</dt>
                          <dd className="mt-0.5 break-all font-mono text-[13px] font-semibold text-ink">{trackingCode}</dd>
                        </div>
                        <button
                          type="button"
                          aria-label="Copy tracking code"
                          onClick={async () => {
                            const ok = await copyText(trackingCode)
                            if (ok) setCopiedTrackingCode(true)
                            setNotice(ok ? { type: 'ok', text: 'Tracking code copied.' } : { type: 'error', text: 'Could not copy tracking code.' })
                          }}
                          className={`grid size-9 shrink-0 place-items-center rounded-xl border transition ${
                            copiedTrackingCode
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-sand bg-cream text-brand hover:bg-sand/60'
                          }`}
                        >
                          {copiedTrackingCode ? <Check size={14} /> : <Copy size={14} />}
                        </button>
                      </div>
                    )}
                    <div className="grid grid-cols-1 gap-2 min-[340px]:grid-cols-2">
                      <div className="rounded-xl border border-sand/80 bg-white px-3 py-2">
                        <dt className="text-[10px] font-semibold uppercase tracking-[.08em] text-ink/50">Consignment ID</dt>
                        <dd className="mt-0.5 break-all font-mono text-xs font-semibold text-ink">{consignmentId || '—'}</dd>
                      </div>
                      <div className="rounded-xl border border-sand/80 bg-white px-3 py-2">
                        <dt className="text-[10px] font-semibold uppercase tracking-[.08em] text-ink/50">Invoice</dt>
                        <dd className="mt-0.5 break-all font-mono text-xs font-semibold text-ink">{order.courierInvoice || order.id}</dd>
                      </div>
                    </div>
                    {(order.dispatchDate || lastSync) && (
                      <div className="space-y-1 rounded-xl border border-sand/70 bg-white/75 px-3 py-2 text-[11px]">
                        {order.dispatchDate && (
                          <div className="flex flex-wrap items-center justify-between gap-1 text-ink/65">
                            <span>Dispatched</span>
                            <span className="font-medium tabular-nums text-ink">{when(order.dispatchDate)}</span>
                          </div>
                        )}
                        {lastSync && (
                          <div className="flex flex-wrap items-center justify-between gap-1 text-ink/65">
                            <span>Last updated</span>
                            <span className="font-medium tabular-nums text-ink">{when(lastSync)}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </dl>

                  {order.courierMessage && (
                    <p className="rounded-xl border border-sand border-l-2 border-l-brand bg-white px-3 py-2 text-xs leading-relaxed text-ink/80">
                      {order.courierMessage}
                    </p>
                  )}

                  <div className="grid grid-cols-1 gap-2 min-[340px]:grid-cols-2">
                    <button
                      type="button"
                      disabled={refreshingStatus}
                      onClick={handleRefreshCourierStatus}
                      className="inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-brand/25 bg-white px-3 text-xs font-semibold text-brand transition hover:bg-brand hover:text-white disabled:opacity-50"
                    >
                      <RefreshCw size={13} className={refreshingStatus ? 'animate-spin' : ''} />
                      {refreshingStatus ? 'Checking…' : 'Refresh status'}
                    </button>
                    <a
                      href={directUrl || 'https://steadfast.com.bd/tracking'}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-brand px-3 text-xs font-semibold text-white transition hover:opacity-90"
                    >
                      Steadfast <ExternalLink size={12} />
                    </a>
                  </div>
                  <Link to="/admin/dispatched-orders" className="block pt-0.5 text-center text-[11px] font-semibold text-brand hover:underline">
                    View all dispatched orders →
                  </Link>
                </div>
              )
            })()}
          </div>
        </Card>

        <Card title="Payment summary" aside={(() => { const p = paymentSummaryFor(order); return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${p.meta.pill}`}>{p.meta.label}</span> })()}>
          <dl className="space-y-0 text-sm">
            {allItems.map((item, index) => <div key={`${item.id}-${index}`} className="flex justify-between gap-3 border-b border-dashed border-sand py-2"><dt className="min-w-0 text-ink/65">{item.name} × <strong className={itemDisplayQty(item) > 1 ? 'font-bold text-ink' : 'font-medium'}>{itemDisplayQty(item)}</strong></dt><dd className="shrink-0 font-medium">{formatPrice(item.price * item.qty)}</dd></div>)}
            <div className="flex justify-between gap-3 border-b border-dashed border-sand py-2"><dt className="font-semibold">Product price</dt><dd className="font-medium">{formatPrice(subtotal)}</dd></div>
            {order.deliveryInfo && <div className="flex justify-between gap-3 border-b border-dashed border-sand py-2"><dt className="text-ink/65">Delivery charge</dt><dd>{formatPrice(order.deliveryCharge || 0)}</dd></div>}
            {!!order.rushCharge && <div className="flex justify-between gap-3 py-2"><dt className="text-ink/65">Rush delivery</dt><dd>{formatPrice(order.rushCharge)}</dd></div>}
            <div className="flex justify-between gap-3 border-t border-dashed border-sand py-2"><dt className="text-ink/65">Verified advance paid</dt><dd className="font-medium text-emerald-700">{formatPrice(order.advancePaid || 0)}</dd></div>
            <div className="flex justify-between gap-3 py-1 font-semibold"><dt>Due on delivery</dt><dd>{formatPrice(Math.max(0, (Number(order.total) || 0) - (Number(order.advancePaid) || 0)))}</dd></div>
          </dl>
          <div className="mt-3 flex items-baseline justify-between gap-3 rounded-xl bg-brand px-4 py-3 text-white"><span className="text-sm">Total amount</span><span className="font-serif text-2xl font-semibold">{formatPrice(order.total)}</span></div>
          {order.latestPayment && (
            <div className="mt-3 rounded-xl border border-sand bg-cream p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-ink">Latest submission ({order.latestPayment.method})</span>
                <span className="font-mono font-semibold text-brand">{order.latestPayment.trxId}</span>
              </div>
              <p className="mt-1 text-ink/70">Submitted {formatPrice(order.latestPayment.submittedAmount)} · Status: <strong className="capitalize">{order.latestPayment.status.replace('_', ' ')}</strong></p>
              {order.latestPayment.rejectionReason && <p className="mt-1 text-red-700">Reason: {order.latestPayment.rejectionReason}</p>}
              <Link to={`/admin/advance-payments?status=all&q=${encodeURIComponent(order.id)}`} className="mt-2 inline-flex font-semibold text-brand underline">
                Open in Advance Payments →
              </Link>
            </div>
          )}
        </Card>
      </aside>
    </div>
    {editing && editForm && liveEditTotals && <div role="dialog" aria-modal="true" aria-labelledby="edit-order-title" className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-3 sm:p-4"><form onSubmit={saveEdit} className="max-h-[90dvh] w-full max-w-2xl space-y-5 overflow-y-auto overscroll-contain rounded-2xl border border-sand bg-[#fdfcf9] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:p-6">
      <div className="sticky top-0 z-10 -mx-5 -mt-5 flex items-center justify-between border-b border-sand/70 bg-[#fdfcf9] px-5 py-3.5 sm:-mx-6 sm:-mt-6 sm:px-6">
        <div>
          <h2 id="edit-order-title" className="font-serif text-2xl">Edit order details</h2>
          <p className="text-xs text-ink/55">Order {order.id}</p>
        </div>
        <button type="button" onClick={closeEditor} className="rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-cream">Close</button>
      </div>
      <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-2 text-xs font-semibold uppercase tracking-widest text-ink/60">Customer</legend>
        {[['name','Customer name','text'],['phone','WhatsApp number','tel'],['instagram','Instagram','text'],['email','Email','email'],['recipient','Delivery recipient','text'],['deliveryPhone','Delivery phone number','tel'],['address','Delivery address','text'],['city','City / district','text']].map(([key,label,type]) => <label key={key} className="block text-xs text-ink/60">{label}<input type={type} className={`${inputClass} mt-1`} value={editForm[key]} onChange={(e) => { setEditError(''); setEditForm({ ...editForm, [key]: e.target.value }) }} /></label>)}
        <label className="block text-xs text-ink/60 sm:col-span-2">Customer note<textarea rows={3} className={`${inputClass} mt-1`} value={editForm.note} onChange={(e) => { setEditError(''); setEditForm({ ...editForm, note: e.target.value }) }} /></label>
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-2 text-xs font-semibold uppercase tracking-widest text-ink/60">Delivery</legend>
        <label className="block text-xs text-ink/60">Delivery area<input className={`${inputClass} mt-1`} value={editForm.locationLabel} onChange={(e) => { setEditError(''); setEditForm({ ...editForm, locationLabel: e.target.value }) }} /></label>
        <label className="block text-xs text-ink/60">Delivery date<input type="date" className={`${inputClass} mt-1 block min-h-[44px] min-w-0 appearance-none`} value={editForm.deliveryDate} onChange={(e) => { setEditError(''); setEditForm({ ...editForm, deliveryDate: e.target.value }) }} /></label>
        <label className="block text-xs text-ink/60 sm:col-span-2">Steadfast tracking link<input type="url" placeholder="Paste the tracking link from Steadfast SMS" className={`${inputClass} mt-1`} value={editForm.trackingUrl} onChange={(e) => { setEditError(''); setEditForm({ ...editForm, trackingUrl: e.target.value }) }} /><span className="mt-1 block text-[11px] text-ink/50">Customers can open this link directly from My Orders.</span></label>
      </fieldset>
      <fieldset className="space-y-3">
        <legend className="sr-only">Items and Prices</legend>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-widest text-ink/60">Items &amp; Prices (৳)</span>
          {!addingItem && (
            <button
              type="button"
              onClick={() => setAddingItem(true)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-brand/25 bg-brand/10 px-3 text-xs font-semibold text-brand transition hover:bg-brand/15"
            >
              <Plus size={14} /> Add product
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          {editForm.editItems.map((row) => {
            const rowQty = Math.max(1, Math.floor(Number(row.qty) || 1))
            const rowPrice = Math.max(0, Number(row.price) || 0)
            const canRemove = editForm.editItems.length > 1
            return (
              <div key={row.editKey} className={`rounded-xl border p-3 ${row.isNew ? 'border-emerald-200 bg-emerald-50/40' : 'border-sand bg-white'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-ink">{row.item.name}</span>
                      {row.isNew && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">Added</span>}
                    </div>
                    {row.item.optionLabel && <p className="mt-0.5 break-words text-xs text-ink/55">{row.item.optionLabel}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-sm font-semibold tabular-nums text-ink">{formatPrice(rowQty * rowPrice)}</span>
                    <button
                      type="button"
                      disabled={!canRemove}
                      title={canRemove ? `Remove ${row.item.name}` : 'An order must keep at least one item'}
                      aria-label={`Remove ${row.item.name}`}
                      onClick={() => removeEditItem(row.editKey)}
                      className="grid size-8 place-items-center rounded-lg border border-sand bg-white text-ink/60 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:max-w-xs">
                  <label className="block text-[11px] font-medium text-ink/60">
                    Quantity
                    <input
                      aria-label={`${row.item.name} quantity`}
                      type="number"
                      min="1"
                      step="1"
                      className={`${inputClass} mt-1`}
                      value={row.qty}
                      onChange={(e) => updateEditItem(row.editKey, 'qty', e.target.value)}
                    />
                  </label>
                  <label className="block text-[11px] font-medium text-ink/60">
                    Unit price (৳)
                    <input
                      aria-label={`${row.item.name} unit price`}
                      type="number"
                      min="0"
                      step="1"
                      className={`${inputClass} mt-1`}
                      value={row.price}
                      onChange={(e) => updateEditItem(row.editKey, 'price', e.target.value)}
                    />
                  </label>
                </div>
              </div>
            )
          })}
        </div>

        {addingItem && <OrderItemAddPanel onAdd={appendEditItem} onCancel={() => setAddingItem(false)} />}

        <div className="grid gap-3 pt-1 sm:grid-cols-2">
          <label className="block text-xs text-ink/60">Delivery charge<input type="number" min="0" step="1" className={`${inputClass} mt-1`} value={editForm.deliveryCharge} onChange={(e) => setEditForm({ ...editForm, deliveryCharge: e.target.value })} /></label>
          <label className="block text-xs text-ink/60">Rush delivery charge<input type="number" min="0" step="1" className={`${inputClass} mt-1`} value={editForm.rushCharge} onChange={(e) => setEditForm({ ...editForm, rushCharge: e.target.value })} /></label>
        </div>
        <label className="block text-xs text-ink/60">
          Advance paid (৳)
          <input type="number" min="0" max={liveEditTotals.total || undefined} step="1" className={`${inputClass} mt-1`} value={editForm.advancePaid} onChange={(e) => setEditForm({ ...editForm, advancePaid: e.target.value })} />
          <span className="mt-1 block text-[11px] text-ink/50">This amount will be deducted from the cash on delivery amount.</span>
        </label>

        <div className="rounded-xl border border-sand bg-cream/70 p-3.5 text-xs">
          <div className="flex justify-between gap-3 py-1 text-ink/70">
            <span>Items subtotal ({editForm.editItems.length} {editForm.editItems.length === 1 ? 'item' : 'items'})</span>
            <span className="font-medium tabular-nums text-ink">{formatPrice(liveEditTotals.itemsSubtotal)}</span>
          </div>
          <div className="flex justify-between gap-3 py-1 text-ink/70">
            <span>Delivery + Rush</span>
            <span className="font-medium tabular-nums text-ink">{formatPrice(liveEditTotals.deliveryCharge + liveEditTotals.rushCharge)}</span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-3 border-t border-dashed border-sand pt-2 text-sm font-semibold text-ink">
            <span className="flex flex-wrap items-center gap-1.5">
              New order total
              {liveEditTotals.diff !== 0 && (
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${liveEditTotals.diff > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                  {liveEditTotals.diff > 0 ? `+${formatPrice(liveEditTotals.diff)}` : `-${formatPrice(Math.abs(liveEditTotals.diff))}`}
                </span>
              )}
            </span>
            <span className="tabular-nums">{formatPrice(liveEditTotals.total)}</span>
          </div>
          <div className="mt-1 flex justify-between gap-3 py-0.5 text-ink/70">
            <span>Advance paid</span>
            <span className="font-medium tabular-nums text-emerald-700">{formatPrice(liveEditTotals.advancePaid)}</span>
          </div>
          <div className="flex justify-between gap-3 py-0.5 font-semibold text-ink">
            <span>Due on delivery</span>
            <span className="tabular-nums">{formatPrice(liveEditTotals.due)}</span>
          </div>
        </div>
      </fieldset>
      {addingItem && <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">You have an open product draft above — click <strong>Add to order</strong> to include it before saving.</p>}
      {editError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{editError}</p>}
      <div className="flex justify-end gap-2 border-t border-sand pt-4"><button type="button" onClick={closeEditor} className="min-h-11 rounded-xl border border-sand px-4 text-sm">Cancel</button><button type="submit" className="min-h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-white">Save changes</button></div>
    </form></div>}
    {addressPrompt && (
      <div role="dialog" aria-modal="true" aria-labelledby="missing-address-title" className="fixed inset-0 z-[85] grid place-items-center bg-black/55 p-4">
        <form
          noValidate
          onSubmit={(event) => { event.preventDefault(); void saveManualAddress({ continueToDispatch: true }) }}
          className="max-h-[90dvh] w-full max-w-lg space-y-4 overflow-y-auto overscroll-contain rounded-2xl border border-sand bg-[#fdfcf9] p-5 shadow-xl sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-800">
                <MapPin size={19} />
              </span>
              <div>
                <h2 id="missing-address-title" className="font-serif text-2xl leading-tight">Delivery address required</h2>
                <p className="mt-1 text-xs leading-relaxed text-ink/65">
                  This manual order ({order.id}) does not have a delivery address yet. Add the customer's full address before dispatching to Steadfast.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={addressPrompt.saving}
              onClick={() => setAddressPrompt(null)}
              className="rounded-lg px-2.5 py-1 text-sm hover:bg-cream disabled:opacity-50"
            >
              Close
            </button>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-medium text-ink/75">
              Delivery address <span className="text-brand">*</span>
              <textarea
                autoFocus
                rows={3}
                placeholder="House, road, area, thana..."
                className={`${inputClass} mt-1 ${addressPrompt.error ? '!border-red-400 focus:!border-red-500' : ''}`}
                value={addressPrompt.address}
                onChange={(event) => {
                  const value = event.target.value
                  setAddressPrompt((current) => current && ({ ...current, address: value, error: '' }))
                }}
              />
            </label>
            <label className="block text-xs font-medium text-ink/75">
              City / district (optional)
              <input
                type="text"
                placeholder="e.g. Dhaka, Chattogram, Cumilla"
                className={`${inputClass} mt-1`}
                value={addressPrompt.city}
                onChange={(event) => {
                  const value = event.target.value
                  setAddressPrompt((current) => current && ({ ...current, city: value, error: '' }))
                }}
              />
            </label>
          </div>

          {addressPrompt.error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {addressPrompt.error}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2 border-t border-sand pt-4">
            <button
              type="button"
              disabled={addressPrompt.saving}
              onClick={() => setAddressPrompt(null)}
              className="min-h-11 rounded-xl border border-sand px-4 text-sm font-medium hover:bg-cream disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={addressPrompt.saving}
              onClick={() => void saveManualAddress({ continueToDispatch: false })}
              className="min-h-11 rounded-xl border border-brand/30 bg-white px-4 text-sm font-semibold text-brand hover:bg-cream disabled:opacity-50"
            >
              {addressPrompt.saving ? 'Saving…' : 'Save address'}
            </button>
            <button
              type="submit"
              disabled={addressPrompt.saving}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              {addressPrompt.saving ? <LoaderCircle size={15} className="animate-spin" /> : null}
              {addressPrompt.saving ? 'Saving…' : 'Save & continue to dispatch'}
            </button>
          </div>
        </form>
      </div>
    )}
    {dispatchForm && <div role="dialog" aria-modal="true" aria-labelledby="steadfast-title" className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4"><form onSubmit={submitDispatch} className="max-h-[90dvh] w-full max-w-xl space-y-4 overflow-y-auto overscroll-contain rounded-2xl border border-sand bg-[#fdfcf9] p-5 shadow-xl sm:p-6">
      <div className="flex items-center justify-between"><div><h2 id="steadfast-title" className="font-serif text-2xl">Steadfast dispatch</h2><p className="text-xs text-ink/55">Order {order.id} · Review courier details</p></div><button type="button" disabled={dispatching} onClick={() => { setDispatchForm(null); setDispatchError('') }} className="rounded-lg px-3 py-1 text-sm hover:bg-cream">Close</button></div>
      <p className="rounded-xl bg-cream p-3 text-sm">Advance paid: <strong>{formatPrice(order.advancePaid || 0)}</strong> · Due on delivery: <strong>{formatPrice(Math.max(0, (Number(order.total) || 0) - (Number(order.advancePaid) || 0)))}</strong></p>
      <FraudCheckCard phone={dispatchForm.recipient_phone} />
      <div className="grid gap-3 sm:grid-cols-2">
        {[['recipient_name','Recipient name','text'],['recipient_phone','Recipient phone','tel'],['alternative_phone','Alternative phone (optional)','tel'],['cod_amount','Cash on delivery amount (৳)','number']].map(([key,label,type]) => <label key={key} className="block text-xs text-ink/60">{label}<input required={key !== 'alternative_phone'} min={type === 'number' ? '0' : undefined} step={type === 'number' ? '1' : undefined} className={`${inputClass} mt-1`} type={type} value={dispatchForm[key]} onChange={(e) => { setDispatchError(''); setDispatchForm({ ...dispatchForm, [key]: e.target.value }) }} /></label>)}
        <label className="block text-xs text-ink/60 sm:col-span-2">Delivery address<textarea required rows={3} className={`${inputClass} mt-1 ${dispatchError ? '!border-red-400 focus:!border-red-500' : ''}`} value={dispatchForm.recipient_address} onChange={(e) => { setDispatchError(''); setDispatchForm({ ...dispatchForm, recipient_address: e.target.value }) }} /></label>
        <label className="block text-xs text-ink/60 sm:col-span-2">Courier rider note (optional)<textarea rows={2} placeholder="Leave blank if there is no rider note" className={`${inputClass} mt-1`} value={dispatchForm.note} onChange={(e) => { setDispatchError(''); setDispatchForm({ ...dispatchForm, note: e.target.value }) }} /></label>
      </div>
      {dispatchError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">{dispatchError}</p>}
      <p className="rounded-xl bg-cream p-3 text-xs leading-relaxed text-ink/60">This will create a real Steadfast consignment and mark the order as Shipped after the courier confirms it.</p>
      <div className="flex justify-end gap-2 border-t border-sand pt-4"><button type="button" disabled={dispatching} onClick={() => { setDispatchForm(null); setDispatchError('') }} className="min-h-11 rounded-xl border border-sand px-4 text-sm">Cancel</button><button type="submit" disabled={dispatching} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50">{dispatching ? 'Dispatching…' : 'Confirm & dispatch'}</button></div>
    </form></div>}
    {notice.text && (
      <div
        key={`${notice.type}-${notice.text}`}
        role={notice.type === 'error' ? 'alert' : 'status'}
        className={`animate-snackbar-in fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-[90] flex max-w-[min(24rem,calc(100vw-2rem))] items-center gap-2.5 rounded-xl px-4 py-3 text-xs font-medium shadow-[0_12px_32px_rgba(0,0,0,0.22)] ${
          notice.type === 'error'
            ? 'bg-[#8F3A31] text-white'
            : notice.type === 'warn'
              ? 'bg-[#7A4E0B] text-white'
              : 'bg-[#2A2824] text-[#FDFCF9]'
        }`}
      >
        {notice.type === 'error' || notice.type === 'warn'
          ? <ShieldAlert size={15} className={`shrink-0 ${notice.type === 'warn' ? 'text-amber-200' : 'text-red-200'}`} />
          : <Check size={15} className="shrink-0 text-emerald-400" />}
        <span className="min-w-0 flex-1 leading-snug">{notice.text}</span>
        <button
          type="button"
          aria-label="Dismiss snackbar"
          onClick={() => setNotice({ type: '', text: '' })}
          className="grid size-6 shrink-0 place-items-center rounded-md text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          <X size={14} />
        </button>
      </div>
    )}
  </div>
}
