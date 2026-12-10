import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, CheckCircle2, Clock3, Eye, LoaderCircle, MessageCircle, Search, Settings, ShieldCheck, X, XCircle } from 'lucide-react'
import { advancePaymentsApi, loadPaymentScreenshotUrl } from '../shared/services/advancePaymentService'
import { useAdminAuth } from './AdminAuthContext'
import { useSettings } from '../shared/context/SettingsContext'
import { formatPrice } from '../shared/utils/format'
import { whatsappNumber } from '../shared/utils/social'
import { BANK_METHOD_NAME, PAYMENT_STATUS, PAYMENT_STATUS_META, resolveAdvancePaymentSettings } from '../shared/utils/advancePayment'
import { inputClass } from './classes'

const STATUS_TABS = [
  { id: PAYMENT_STATUS.PENDING, label: 'Pending Verification' },
  { id: PAYMENT_STATUS.VERIFIED, label: 'Verified Payments' },
  { id: PAYMENT_STATUS.REJECTED, label: 'Rejected Payments' },
  { id: 'all', label: 'All' },
]

const DATE_FILTERS = [
  { id: 'all', label: 'All dates' },
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 days' },
  { id: '30d', label: 'Last 30 days' },
]

const REJECTION_PRESETS = [
  'Transaction ID (TrxID) was not found in our account.',
  'Paid amount does not match the submitted amount.',
  'Payment screenshot is unclear or cropped. Please upload a full screenshot.',
]

const formatDateTime = (iso) => {
  if (!iso) return '—'
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? String(iso) : date.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const matchesDateFilter = (iso, filter) => {
  if (filter === 'all') return true
  const time = new Date(iso).getTime()
  if (Number.isNaN(time)) return false
  const now = new Date()
  if (filter === 'today') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
    return time >= start
  }
  const days = filter === '7d' ? 7 : 30
  return Date.now() - time <= days * 86400000
}

function StatusBadge({ status }) {
  const meta = PAYMENT_STATUS_META[status] || PAYMENT_STATUS_META.pending_verification
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${meta.pill}`}>{meta.label}</span>
}

export default function AdvancePaymentsPage() {
  const { user } = useAdminAuth()
  const { settings } = useSettings()
  const [params, setParams] = useSearchParams()
  const [payments, setPayments] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [notice, setNotice] = useState({ type: '', text: '', whatsappUrl: '' })
  const [detailPayment, setDetailPayment] = useState(null)
  const [detailImageUrl, setDetailImageUrl] = useState('')
  const [previewUrl, setPreviewUrl] = useState('')
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')

  const statusTab = params.get('status') || PAYMENT_STATUS.PENDING
  const methodFilter = params.get('method') || 'all'
  const dateFilter = params.get('date') || 'all'
  const query = params.get('q') || ''

  const setParam = (key, value, fallback) => {
    const next = new URLSearchParams(params)
    if (!value || value === fallback) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  useEffect(() => {
    setLoading(true)
    setLoadError('')
    return advancePaymentsApi.watchAll(
      (list) => { setPayments(list); setLoading(false) },
      () => { setLoadError('Could not load advance payment submissions. Please refresh the page.'); setLoading(false) },
    )
  }, [])

  const detailShotKey = detailPayment?.screenshot?.storageKey || detailPayment?.screenshot?.dataUrl || ''
  useEffect(() => {
    let active = true
    setDetailImageUrl('')
    if (!detailPayment?.screenshot) return undefined
    loadPaymentScreenshotUrl(detailPayment.screenshot)
      .then((url) => { if (active) setDetailImageUrl(url || '') })
      .catch(() => { if (active) setDetailImageUrl('') })
    return () => { active = false }
  }, [detailPayment?.id, detailShotKey])

  const counts = useMemo(() => {
    const pending = payments.filter((p) => p.status === PAYMENT_STATUS.PENDING)
    const verified = payments.filter((p) => p.status === PAYMENT_STATUS.VERIFIED)
    const rejected = payments.filter((p) => p.status === PAYMENT_STATUS.REJECTED)
    return {
      pendingCount: pending.length,
      pendingSum: pending.reduce((sum, p) => sum + (Number(p.submittedAmount) || 0), 0),
      verifiedCount: verified.length,
      verifiedSum: verified.reduce((sum, p) => sum + (Number(p.appliedAmount || p.submittedAmount) || 0), 0),
      rejectedCount: rejected.length,
    }
  }, [payments])

  const methodOptions = useMemo(() => {
    const cfg = resolveAdvancePaymentSettings(settings)
    const configured = [
      ...cfg.methods.map((m) => m.name),
      ...(cfg.bankPaymentEnabled || cfg.bankAccounts.length ? [BANK_METHOD_NAME] : []),
    ]
    const fromRecords = payments.map((p) => p.method).filter(Boolean)
    return [...new Set([...configured, ...fromRecords])]
  }, [settings, payments])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase().replace(/^#+/, '')
    return payments.filter((payment) => {
      if (statusTab !== 'all' && payment.status !== statusTab) return false
      if (methodFilter !== 'all' && payment.method !== methodFilter) return false
      if (!matchesDateFilter(payment.submittedAt, dateFilter)) return false
      if (needle) {
        const hay = [
          payment.orderId,
          payment.id,
          payment.trxId,
          payment.method,
          payment.customerType,
          payment.customerEmail,
          payment.customer?.name,
          payment.customer?.email,
          payment.customer?.phone,
          payment.customer?.instagram,
        ].filter(Boolean).join(' ').toLowerCase()
        if (!hay.includes(needle)) return false
      }
      return true
    })
  }, [payments, statusTab, methodFilter, dateFilter, query])

  const whatsappLinkFor = (payment, text) => {
    const num = whatsappNumber(payment.customer?.whatsapp || payment.customer?.phone || '')
    return num ? `https://wa.me/${num}?text=${encodeURIComponent(text)}` : ''
  }

  const busyRef = useRef(false)
  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  const handleVerify = async (payment) => {
    if (busyRef.current) return
    if (!window.confirm(`Verify ${formatPrice(payment.submittedAmount)} (${payment.method} · ${payment.trxId}) for order #${payment.orderId}?\n\nThis will automatically add ${formatPrice(payment.submittedAmount)} to the order's verified advance payment.`)) return
    busyRef.current = true
    setBusyId(payment.id)
    setNotice({ type: '', text: '', whatsappUrl: '' })
    try {
      const result = await advancePaymentsApi.verify({ paymentId: payment.id, adminEmail: user?.email || '' })
      if (!mountedRef.current) return
      const waText = result.notification?.message || `Your advance payment of ${formatPrice(payment.submittedAmount)} for order #${payment.orderId} has been verified.`
      setNotice({
        type: 'ok',
        text: `Verified ${formatPrice(payment.submittedAmount)} for order #${payment.orderId}. Order advance updated to ${formatPrice(result.order.advancePaid)} and remaining due to ${formatPrice(result.order.remainingDue)}.`,
        whatsappUrl: whatsappLinkFor(payment, waText),
      })
      if (detailPayment?.id === payment.id) setDetailPayment(result.payment)
    } catch (error) {
      if (mountedRef.current) {
        setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Could not verify payment.', whatsappUrl: '' })
      }
    } finally {
      busyRef.current = false
      if (mountedRef.current) setBusyId('')
    }
  }

  const submitReject = async (event) => {
    event.preventDefault()
    if (!rejectTarget || busyRef.current) return
    busyRef.current = true
    setBusyId(rejectTarget.id)
    setNotice({ type: '', text: '', whatsappUrl: '' })
    try {
      const result = await advancePaymentsApi.reject({
        paymentId: rejectTarget.id,
        reason: rejectReason,
        adminEmail: user?.email || '',
      })
      if (!mountedRef.current) return
      const waText = result.notification?.message || `Your payment submission for order #${rejectTarget.orderId} was rejected.`
      setNotice({
        type: 'warn',
        text: `Rejected payment ${rejectTarget.trxId} for order #${rejectTarget.orderId}. Original order advance remained unchanged.`,
        whatsappUrl: whatsappLinkFor(rejectTarget, waText),
      })
      if (detailPayment?.id === rejectTarget.id) setDetailPayment(result.payment)
      setRejectTarget(null)
      setRejectReason('')
    } catch (error) {
      if (mountedRef.current) {
        setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Could not reject payment.', whatsappUrl: '' })
      }
    } finally {
      busyRef.current = false
      if (mountedRef.current) setBusyId('')
    }
  }

  const tabCount = (id) => (id === PAYMENT_STATUS.PENDING ? counts.pendingCount : id === PAYMENT_STATUS.VERIFIED ? counts.verifiedCount : id === PAYMENT_STATUS.REJECTED ? counts.rejectedCount : payments.length)

  return (
    <div className="-m-4 min-h-screen bg-[#F7F5F0] p-4 text-[#2A2824] sm:-m-8 sm:p-8 lg:-mx-6 lg:-my-8 lg:px-6 lg:py-8">
      <div className="mx-auto max-w-[1240px] pb-8">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-[32px] font-medium leading-tight tracking-[-.01em] sm:text-[34px]">Advance Payments</h1>
            <p className="mt-1 text-sm text-[#6B665C]">Review customer advance payment submissions. Verifying automatically updates the linked order.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/admin/advance-payment-settings" className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-[#2F3A33] bg-white px-4 text-sm font-semibold text-[#2F3A33] hover:bg-[#F1ECE0]">
              <Settings size={15} /> Payment settings
            </Link>
            <Link to="/admin/orders" className="inline-flex min-h-10 items-center rounded-[10px] border border-[#D9D4C7] bg-white px-4 text-sm font-medium text-[#2A2824] hover:bg-[#F1EEE6]">
              View main orders
            </Link>
          </div>
        </header>

        <section className="mb-6 grid gap-3 sm:grid-cols-3 sm:gap-4" aria-label="Advance payment summary">
          <div className="rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9] p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#7A5610]"><Clock3 size={15} /> Pending Verification</div>
            <div className="mt-1 font-serif text-3xl font-medium">{counts.pendingCount}</div>
            <div className="mt-0.5 text-xs text-[#6B665C]">{formatPrice(counts.pendingSum)} awaiting review</div>
          </div>
          <div className="rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9] p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#265828]"><ShieldCheck size={15} /> Verified Payments</div>
            <div className="mt-1 font-serif text-3xl font-medium">{counts.verifiedCount}</div>
            <div className="mt-0.5 text-xs text-[#6B665C]">{formatPrice(counts.verifiedSum)} synced to orders</div>
          </div>
          <div className="rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9] p-4 sm:p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#962D22]"><XCircle size={15} /> Rejected Payments</div>
            <div className="mt-1 font-serif text-3xl font-medium">{counts.rejectedCount}</div>
            <div className="mt-0.5 text-xs text-[#6B665C]">No amount added to orders</div>
          </div>
        </section>

        {notice.text && (
          <div
            role={notice.type === 'error' ? 'alert' : 'status'}
            className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${notice.type === 'error' ? 'border-red-200 bg-red-50 text-red-800' : notice.type === 'warn' ? 'border-amber-200 bg-amber-50 text-amber-950' : 'border-emerald-200 bg-emerald-50 text-emerald-950'}`}
          >
            <span>{notice.text}</span>
            {notice.whatsappUrl && (
              <a
                href={notice.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#265828] px-3 text-xs font-semibold text-white hover:opacity-90"
              >
                <MessageCircle size={14} /> Send WhatsApp notice
              </a>
            )}
          </div>
        )}

        <nav className="mb-3 flex items-center gap-2 overflow-x-auto pb-1" aria-label="Payment status tabs">
          {STATUS_TABS.map((tab) => {
            const active = statusTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setParam('status', tab.id, PAYMENT_STATUS.PENDING)}
                className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition ${active ? 'border-[#2F3A33] bg-[#2F3A33] text-white' : 'border-[#D9D4C7] bg-[#FDFCF9] text-[#2A2824] hover:bg-[#F1EEE6]'}`}
              >
                <span>{tab.label}</span>
                <span className="text-xs opacity-75">{tabCount(tab.id)}</span>
              </button>
            )
          })}
        </nav>

        <section className="overflow-hidden rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9]">
          <div className="grid gap-2.5 border-b border-[#EEEAE0] bg-[#FBFAF7] p-3 sm:grid-cols-[minmax(0,1fr)_150px_150px] sm:p-4">
            <label className="relative block">
              <span className="sr-only">Search by Order ID, TrxID, or customer</span>
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#817B70]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setParam('q', e.target.value, '')}
                placeholder="Search Order ID, TrxID, customer…"
                className={`${inputClass} pl-9`}
              />
            </label>
            <select
              aria-label="Filter by payment method"
              value={methodFilter}
              onChange={(e) => setParam('method', e.target.value, 'all')}
              className={inputClass}
            >
              <option value="all">All methods</option>
              {methodOptions.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <select
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => setParam('date', e.target.value, 'all')}
              className={inputClass}
            >
              {DATE_FILTERS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </select>
          </div>

          {loadError ? (
            <p role="alert" className="m-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{loadError}</p>
          ) : loading ? (
            <p className="py-14 text-center text-sm text-[#6B665C]">Loading advance payments…</p>
          ) : !filtered.length ? (
            <div className="py-16 text-center text-sm text-[#6B665C]">
              No payment submissions match these filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-sm">
                <thead>
                  <tr className="bg-[#F7F4ED] text-left text-xs font-semibold uppercase tracking-[.06em] text-[#6B665C]">
                    <th className="px-5 py-3">Order ID</th>
                    <th className="px-5 py-3">Amount</th>
                    <th className="px-5 py-3">TrxID</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((payment) => {
                    const isPending = payment.status === PAYMENT_STATUS.PENDING
                    const busy = busyId === payment.id
                    return (
                      <tr key={payment.id} className="border-t border-[#EEEAE0] hover:bg-[#FAF8F3]">
                        <td className="px-5 py-3.5 align-middle whitespace-nowrap">
                          <Link to={`/admin/orders/${encodeURIComponent(payment.orderId)}`} className="font-semibold text-[#2F3A33] hover:underline">
                            #{payment.orderId}
                          </Link>
                        </td>
                        <td className="px-5 py-3.5 align-middle whitespace-nowrap font-semibold text-[#532F30]">
                          {formatPrice(Number(payment.submittedAmount) || 0)}
                        </td>
                        <td className="px-5 py-3.5 align-middle whitespace-nowrap font-mono text-xs font-semibold text-[#2A2824]">
                          {payment.trxId}
                        </td>
                        <td className="px-5 py-3.5 align-middle">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            {!isPending && <StatusBadge status={payment.status} />}
                            <button
                              type="button"
                              onClick={() => setDetailPayment(payment)}
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#D9D4C7] bg-white px-3 text-xs font-medium text-[#2A2824] hover:bg-[#F1EEE6]"
                            >
                              <Eye size={13} /> Details
                            </button>
                            {isPending && (
                              <>
                                <button
                                  type="button"
                                  disabled={Boolean(busyId)}
                                  onClick={() => handleVerify(payment)}
                                  className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-[#265828] px-3 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                                >
                                  {busy ? <LoaderCircle size={13} className="animate-spin" /> : <Check size={13} />} Verify
                                </button>
                                <button
                                  type="button"
                                  disabled={Boolean(busyId)}
                                  onClick={() => { setRejectTarget(payment); setRejectReason('') }}
                                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                                >
                                  <X size={13} /> Reject
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* Payment Details Modal */}
      {detailPayment && (
        <div role="dialog" aria-modal="true" aria-label="Payment details" className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-3 sm:p-6" onClick={() => setDetailPayment(null)}>
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-sand bg-[#FDFCF9] p-5 shadow-2xl sm:p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 border-b border-sand pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-serif text-2xl">Payment {detailPayment.id}</h2>
                  <StatusBadge status={detailPayment.status} />
                </div>
                <p className="mt-1 text-xs text-ink/60">
                  Linked Order:{' '}
                  <Link to={`/admin/orders/${encodeURIComponent(detailPayment.orderId)}`} className="font-semibold text-brand underline">
                    #{detailPayment.orderId}
                  </Link>
                </p>
              </div>
              <button type="button" aria-label="Close details" onClick={() => setDetailPayment(null)} className="grid size-9 place-items-center rounded-lg hover:bg-cream"><X size={18} /></button>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <dl className="space-y-2 rounded-xl bg-cream p-4 text-sm">
                <div className="flex justify-between gap-2"><dt className="text-ink/60">Payment option</dt><dd className="font-semibold">{detailPayment.paymentType === 'full' ? 'Full Payment' : '30% Advance'}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-ink/60">Submitted amount</dt><dd className="font-semibold text-brand">{formatPrice(Number(detailPayment.submittedAmount) || 0)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-ink/60">Required 30% advance</dt><dd className="font-medium">{formatPrice(Number(detailPayment.requiredAdvance) || 0)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-ink/60">Order total</dt><dd className="font-medium">{formatPrice(Number(detailPayment.orderTotal) || 0)}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-ink/60">Method</dt><dd className="font-semibold">{detailPayment.method}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-ink/60">TrxID</dt><dd className="font-mono font-semibold">{detailPayment.trxId}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-ink/60">Submitted</dt><dd>{formatDateTime(detailPayment.submittedAt)}</dd></div>
              </dl>

              <dl className="space-y-2 rounded-xl bg-cream p-4 text-sm">
                <div className="flex justify-between gap-2"><dt className="text-ink/60">Customer</dt><dd className="font-medium">{detailPayment.customer?.name || '—'}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-ink/60">Account type</dt><dd className="font-medium">{detailPayment.customerType === 'google' ? 'Google Login' : 'Guest'}</dd></div>
                {(detailPayment.customerEmail || detailPayment.customer?.email) && <div className="flex justify-between gap-2"><dt className="text-ink/60">Email</dt><dd className="truncate">{detailPayment.customerEmail || detailPayment.customer?.email}</dd></div>}
                <div className="flex justify-between gap-2"><dt className="text-ink/60">Phone</dt><dd>{detailPayment.customer?.phone || '—'}</dd></div>
                <div className="flex justify-between gap-2"><dt className="text-ink/60">Instagram</dt><dd>{detailPayment.customer?.instagram || '—'}</dd></div>
                {detailPayment.reviewedBy && <div className="flex justify-between gap-2"><dt className="text-ink/60">Reviewed by</dt><dd className="truncate">{detailPayment.reviewedBy}</dd></div>}
                {detailPayment.reviewedAt && <div className="flex justify-between gap-2"><dt className="text-ink/60">Reviewed at</dt><dd>{formatDateTime(detailPayment.reviewedAt)}</dd></div>}
              </dl>
            </div>

            {detailPayment.bankDetails?.bankName && (
              <div className="mt-4 rounded-xl border border-sand bg-cream p-4 text-xs">
                <p className="font-semibold uppercase tracking-[.08em] text-ink/60">Selected Bank Account</p>
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  <div><span className="text-ink/55">Bank:</span> <strong className="text-ink">{detailPayment.bankDetails.bankName}</strong></div>
                  <div><span className="text-ink/55">Account Name:</span> <strong className="text-ink">{detailPayment.bankDetails.accountName}</strong></div>
                  <div><span className="text-ink/55">Account No:</span> <strong className="font-mono text-ink">{detailPayment.bankDetails.accountNumber}</strong></div>
                  <div><span className="text-ink/55">Branch:</span> <strong className="text-ink">{detailPayment.bankDetails.branchName}</strong></div>
                </div>
              </div>
            )}

            {detailPayment.rejectionReason && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-900">
                <strong>Rejection reason:</strong> {detailPayment.rejectionReason}
              </div>
            )}

            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[.08em] text-ink/55">Payment screenshot</p>
              {detailImageUrl ? (
                <button type="button" onClick={() => setPreviewUrl(detailImageUrl)} className="block w-full overflow-hidden rounded-xl border border-sand bg-white p-2">
                  <img src={detailImageUrl} alt="Payment proof screenshot" className="mx-auto max-h-72 w-auto rounded-lg object-contain" />
                </button>
              ) : (
                <p className="rounded-xl border border-sand bg-cream p-4 text-center text-xs text-ink/55">Screenshot preview unavailable.</p>
              )}
            </div>

            {Array.isArray(detailPayment.history) && detailPayment.history.length > 0 && (
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold uppercase tracking-[.08em] text-ink/55">Verification history</p>
                <ul className="space-y-1.5 text-xs">
                  {detailPayment.history.map((entry, idx) => (
                    <li key={`${entry.at}-${idx}`} className="rounded-lg bg-cream px-3 py-2 text-ink/75">
                      <strong className="capitalize text-ink">{entry.action}</strong> by <span className="font-medium">{entry.by}</span> · {formatDateTime(entry.at)}
                      {entry.amount ? ` · ${formatPrice(entry.amount)}` : ''}
                      {entry.reason ? ` · Reason: ${entry.reason}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {detailPayment.status === PAYMENT_STATUS.PENDING && (
              <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-sand pt-4">
                <button
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={() => { setRejectTarget(detailPayment); setRejectReason('') }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 hover:bg-red-100"
                >
                  <XCircle size={16} /> Reject Payment
                </button>
                <button
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={() => handleVerify(detailPayment)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#265828] px-5 text-sm font-semibold text-white hover:opacity-90"
                >
                  <CheckCircle2 size={16} /> Verify Payment
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div role="dialog" aria-modal="true" aria-label="Reject payment" className="fixed inset-0 z-[90] grid place-items-center bg-black/55 p-4" onClick={() => setRejectTarget(null)}>
          <form onSubmit={submitReject} className="w-full max-w-md space-y-4 rounded-2xl border border-sand bg-[#FDFCF9] p-5 shadow-2xl sm:p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-serif text-2xl text-red-900">Reject Payment</h2>
                <p className="mt-0.5 text-xs text-ink/60">Order #{rejectTarget.orderId} · {rejectTarget.method} · {rejectTarget.trxId}</p>
              </div>
              <button type="button" aria-label="Close" onClick={() => setRejectTarget(null)} className="grid size-8 place-items-center rounded-lg hover:bg-cream"><X size={16} /></button>
            </div>
            <p className="rounded-xl bg-red-50 p-3 text-xs leading-5 text-red-800">
              Rejecting keeps the order’s verified advance payment unchanged and shows the reason to the customer so they can resubmit corrected details.
            </p>
            <div className="flex flex-wrap gap-1.5">
              {REJECTION_PRESETS.map((preset) => (
                <button key={preset} type="button" onClick={() => setRejectReason(preset)} className="rounded-lg border border-sand bg-white px-2.5 py-1 text-left text-[11px] text-ink/75 hover:border-brand hover:text-brand">
                  {preset}
                </button>
              ))}
            </div>
            <label className="block text-sm font-medium">
              Rejection reason <span className="text-brand">*</span>
              <textarea
                required
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Explain why this payment could not be verified…"
                className={`${inputClass} mt-1.5`}
              />
            </label>
            <div className="flex justify-end gap-2 border-t border-sand pt-3">
              <button type="button" onClick={() => setRejectTarget(null)} className="min-h-10 rounded-xl border border-sand px-4 text-sm">Cancel</button>
              <button type="submit" disabled={Boolean(busyId) || !rejectReason.trim()} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50">
                {busyId === rejectTarget.id && <LoaderCircle size={14} className="animate-spin" />} Confirm Reject
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Fullscreen Screenshot Lightbox */}
      {previewUrl && (
        <div role="dialog" aria-modal="true" aria-label="Payment screenshot preview" className="fixed inset-0 z-[95] grid place-items-center bg-black/80 p-4" onClick={() => setPreviewUrl('')}>
          <div className="relative max-h-[92vh] max-w-3xl" onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label="Close preview" onClick={() => setPreviewUrl('')} className="absolute -right-2 -top-11 inline-flex min-h-9 items-center gap-1 rounded-lg bg-white px-3 text-xs font-semibold text-ink shadow">
              <X size={15} /> Close
            </button>
            <img src={previewUrl} alt="Full payment screenshot" className="max-h-[85vh] w-auto rounded-2xl bg-white object-contain shadow-2xl" />
          </div>
        </div>
      )}
    </div>
  )
}
