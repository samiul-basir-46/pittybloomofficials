import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AlertCircle, ArrowLeft, ArrowRight, Building2, Check, CheckCircle2, Clock3, Copy, ImagePlus, LoaderCircle, Search, ShieldCheck, Smartphone, Trash2, Wallet } from 'lucide-react'
import Container from '../../shared/ui/Container'
import { ordersApi } from '../../shared/services/contentService'
import { advancePaymentsApi } from '../../shared/services/advancePaymentService'
import { useAuth } from '../../shared/context/AuthContext'
import { useSettings } from '../../shared/context/SettingsContext'
import InvoiceButton from '../../shared/invoice/InvoiceButton'
import { formatPrice } from '../../shared/utils/format'
import { detectOrderImageType, validUpload } from '../../shared/utils/manualOrderRules'
import {
  BANK_METHOD_NAME,
  clearPendingPayment,
  PAYMENT_STATUS,
  paymentSummaryFor,
  readPendingPayment,
  readRecentPaymentOrderIds,
  resolveAdvancePaymentSettings,
  savePendingPayment,
  validatePaymentSubmission,
} from '../../shared/utils/advancePayment'
import { inputClass } from '../../admin/classes'
import { copyText } from '../../admin/clipboard'

const methodAccent = (name = '') => {
  if (/bkash/i.test(name)) return 'border-[#E2136E]/25 bg-[#FDF2F7]'
  if (/nagad/i.test(name)) return 'border-[#F26522]/25 bg-[#FFF6F1]'
  if (/rocket/i.test(name)) return 'border-[#8C3494]/25 bg-[#FBF2FC]'
  return 'border-sand bg-cream/70'
}

function PaymentOrderLookup({ user }) {
  const navigate = useNavigate()
  const [orderInput, setOrderInput] = useState('')
  const [lookupError, setLookupError] = useState('')
  const pending = readPendingPayment()
  const recentIds = readRecentPaymentOrderIds()

  const goToOrder = (raw) => {
    const clean = String(raw || '').trim().replace(/^#+/, '').toUpperCase()
    if (!clean) {
      setLookupError('Enter your Order ID to continue.')
      return
    }
    setLookupError('')
    navigate(`/advance-payment/${encodeURIComponent(clean)}`)
  }

  const handleLookupSubmit = (event) => {
    event.preventDefault()
    goToOrder(orderInput)
  }

  return (
    <div className="min-h-[calc(100vh-120px)] bg-cream/60 py-10 sm:py-16">
      <Container>
        <div className="mx-auto max-w-xl rounded-3xl border border-sand bg-white p-6 shadow-sm sm:p-10">
          <div className="inline-flex size-12 items-center justify-center rounded-2xl bg-brand/10 text-brand">
            <Wallet size={24} />
          </div>
          <p className="mt-4 text-xs font-semibold uppercase tracking-[.14em] text-brand">Payment proof</p>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl">Submit Payment Proof</h1>
          <p className="mt-2 text-sm leading-6 text-ink/65">
            Already paid via bKash, Nagad, or Bank? Enter your Order ID below to upload your Transaction ID and payment screenshot.
          </p>

          {pending && (
            <div className="mt-5 rounded-2xl border border-brand/25 bg-[#FFF7F3] p-4">
              <p className="text-xs font-semibold uppercase tracking-[.08em] text-brand">Continue your payment</p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink">Order #{pending.orderId}</p>
                  {pending.requiredAdvance > 0 && (
                    <p className="text-xs text-ink/60">30% advance: {formatPrice(pending.requiredAdvance)}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => goToOrder(pending.orderId)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-white transition hover:opacity-90 sm:text-sm"
                >
                  Continue <ArrowRight size={14} />
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleLookupSubmit} className="mt-6 space-y-3">
            <label className="block text-sm font-medium text-ink">
              Order ID
              <div className="relative mt-1.5">
                <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/45" />
                <input
                  type="text"
                  value={orderInput}
                  onChange={(event) => { setOrderInput(event.target.value); setLookupError('') }}
                  placeholder="Enter your Order ID (e.g. PB-261211-G01)"
                  aria-label="Order ID"
                  autoCapitalize="characters"
                  className={`${inputClass} pl-10 font-mono uppercase`}
                />
              </div>
            </label>
            {lookupError && <p role="alert" className="text-xs text-red-700">{lookupError}</p>}
            <button
              type="submit"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:opacity-90"
            >
              Continue to submit proof <ArrowRight size={16} />
            </button>
          </form>

          {recentIds.length > 0 && (
            <div className="mt-6 border-t border-sand pt-5">
              <p className="text-xs font-semibold uppercase tracking-[.08em] text-ink/50">Recent orders on this device</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {recentIds.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => goToOrder(id)}
                    className="inline-flex min-h-9 items-center rounded-xl border border-sand bg-cream px-3 font-mono text-xs font-semibold text-brand transition hover:border-brand hover:bg-white"
                  >
                    #{id}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-sand pt-4 text-xs text-ink/60">
            <span>Need to check your order status?</span>
            <Link to={user ? '/account' : '/track-order'} className="font-semibold text-brand underline">
              {user ? 'Open My Orders' : 'Track your order'}
            </Link>
          </div>
        </div>
      </Container>
    </div>
  )
}

export default function AdvancePaymentPage() {
  const { orderId: rawOrderId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { user } = useAuth() ?? {}
  const { settings } = useSettings() ?? {}
  const paymentConfig = resolveAdvancePaymentSettings(settings)
  const mobileMethods = paymentConfig.enabledMethods
  const bankAccounts = paymentConfig.enabledBankAccounts
  const bankActive = paymentConfig.bankPaymentActive

  const allMethodOptions = [
    ...mobileMethods.map((item) => ({ id: item.id, name: item.name, kind: 'mobile' })),
    ...(bankActive ? [{ id: 'bank-payment', name: BANK_METHOD_NAME, kind: 'bank' }] : []),
  ]
  const allowedMethodNames = allMethodOptions.map((item) => item.name)
  const allowedMethodsKey = allowedMethodNames.join('|')
  const bankIdsKey = bankAccounts.map((b) => b.id).join('|')

  const orderId = String(rawOrderId || '').trim().replace(/^#+/, '').toUpperCase()
  const savedPending = orderId ? readPendingPayment() : null
  const matchingPending = savedPending?.orderId === orderId ? savedPending : null
  const initialOrder = location.state?.order?.id?.toUpperCase() === orderId ? location.state.order : null

  const [orderState, setOrderState] = useState({ status: !orderId ? 'lookup' : initialOrder ? 'found' : 'loading', order: initialOrder, error: '' })
  const [paymentType, setPaymentType] = useState(() => matchingPending?.paymentType || 'advance')
  const [method, setMethod] = useState(() => matchingPending?.method || allMethodOptions[0]?.name || 'bKash')
  const [selectedBankId, setSelectedBankId] = useState(() => matchingPending?.selectedBankId || bankAccounts[0]?.id || '')
  const [trxId, setTrxId] = useState('')
  const [screenshotFile, setScreenshotFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [copiedKey, setCopiedKey] = useState('')
  const [fieldError, setFieldError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submittedPayment, setSubmittedPayment] = useState(null)
  const submittingRef = useRef(false)
  const mountedRef = useRef(true)
  const copyTimerRef = useRef(null)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      clearTimeout(copyTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!orderId) {
      setOrderState({ status: 'lookup', order: null, error: '' })
      return undefined
    }
    const saved = readPendingPayment()
    if (saved?.orderId === orderId) {
      if (saved.paymentType) setPaymentType(saved.paymentType)
      if (saved.method) setMethod(saved.method)
      if (saved.selectedBankId) setSelectedBankId(saved.selectedBankId)
    }
    let active = true
    setOrderState((prev) => (prev.order?.id?.toUpperCase() === orderId ? prev : { status: 'loading', order: null, error: '' }))
    const unsubscribe = ordersApi.watchPublicById?.(
      orderId,
      (found) => {
        if (!active) return
        if (found) setOrderState({ status: 'found', order: found, error: '' })
        else setOrderState((prev) => (prev.order?.id?.toUpperCase() === orderId ? prev : { status: 'not-found', order: null, error: '' }))
      },
      () => {
        if (!active) return
        setOrderState((prev) => (prev.order?.id?.toUpperCase() === orderId ? prev : { status: 'error', order: null, error: 'Could not load order details. Please try again.' }))
      },
    )
    return () => { active = false; unsubscribe?.() }
  }, [orderId])

  const order = orderState.order
  const summary = order ? paymentSummaryFor(order) : null
  const hasAdvanceOption = Boolean(summary && summary.outstandingAdvance > 0)
  const activePaymentType = hasAdvanceOption ? paymentType : 'full'
  const payableAmount = summary
    ? (activePaymentType === 'full' ? summary.remainingDue : summary.outstandingAdvance)
    : 0
  const dueAfterPayment = summary ? Math.max(0, summary.remainingDue - payableAmount) : 0

  const isGoogleCustomer = Boolean(user && (!order?.ownerUid || order.ownerUid === user.uid))
  const returnPath = order
    ? (isGoogleCustomer ? `/account?order=${encodeURIComponent(order.id)}` : `/track-order?id=${encodeURIComponent(order.id)}`)
    : (user ? '/account' : '/track-order')
  const returnLabel = isGoogleCustomer ? 'View in My Orders' : 'Track Order Status'

  useEffect(() => {
    if (allowedMethodNames.length && !allowedMethodNames.includes(method)) {
      setMethod(allowedMethodNames[0])
    }
  }, [allowedMethodsKey, method])

  useEffect(() => {
    if (bankAccounts.length && !bankAccounts.some((b) => b.id === selectedBankId)) {
      setSelectedBankId(bankAccounts[0].id)
    }
  }, [bankIdsKey, selectedBankId])

  useEffect(() => {
    if (!screenshotFile) { setPreviewUrl(''); return undefined }
    const url = URL.createObjectURL(screenshotFile)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [screenshotFile])

  useEffect(() => {
    if (!order || !summary) return
    const alreadyPending = Boolean(submittedPayment) || order.latestPayment?.status === PAYMENT_STATUS.PENDING
    const done = order.status === 'Cancelled' || summary.remainingDue <= 0 || alreadyPending
    if (done) {
      clearPendingPayment(order.id)
      return
    }
    savePendingPayment({
      orderId: order.id,
      requiredAdvance: summary.requiredAdvance,
      total: summary.total,
      paymentType: activePaymentType,
      method,
      selectedBankId,
    })
  }, [order?.id, order?.status, order?.latestPayment?.status, summary?.remainingDue, summary?.requiredAdvance, summary?.total, submittedPayment, activePaymentType, method, selectedBankId])

  const handlePayLater = async () => {
    if (submittingRef.current) return
    submittingRef.current = true
    try {
      if (order) {
        await advancePaymentsApi.markPayLater(order.id)
        clearPendingPayment(order.id)
      }
    } catch { /* ignore */ }
    finally { submittingRef.current = false }
    if (mountedRef.current) navigate(returnPath)
  }

  const copyValue = async (key, value) => {
    const ok = await copyText(value)
    if (!ok || !mountedRef.current) return
    setCopiedKey(key)
    clearTimeout(copyTimerRef.current)
    copyTimerRef.current = setTimeout(() => {
      if (mountedRef.current) setCopiedKey((curr) => (curr === key ? '' : curr))
    }, 1800)
  }

  const pickScreenshot = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setFieldError('')
    const detected = await detectOrderImageType(file)
    if (!validUpload(file, 100 * 1024 * 1024, detected) || !detected) {
      setFieldError('Choose a valid image file (JPG, PNG, WebP, or HEIC).')
      return
    }
    setScreenshotFile(file)
  }

  const isBankSelected = method === BANK_METHOD_NAME
  const selectedMobile = mobileMethods.find((m) => m.name === method) ?? mobileMethods[0]
  const selectedBank = bankAccounts.find((b) => b.id === selectedBankId) ?? bankAccounts[0] ?? null

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!order || submittingRef.current) return
    setFieldError('')

    const validationError = validatePaymentSubmission({
      order,
      method,
      paymentType: activePaymentType,
      trxId,
      amount: payableAmount,
      hasScreenshot: Boolean(screenshotFile),
      allowedMethods: allowedMethodNames,
    })
    if (validationError) {
      setFieldError(validationError)
      return
    }

    submittingRef.current = true
    setSubmitting(true)
    try {
      const payment = await advancePaymentsApi.submit({
        orderId: order.id,
        method,
        paymentType: activePaymentType,
        trxId,
        amount: payableAmount,
        bankDetails: isBankSelected ? selectedBank : null,
        screenshotFile,
      })
      if (!mountedRef.current) return
      clearPendingPayment(order.id)
      setSubmittedPayment(payment)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      if (mountedRef.current) {
        setFieldError(error instanceof Error ? error.message : 'Could not submit your payment. Please try again.')
      }
    } finally {
      submittingRef.current = false
      if (mountedRef.current) setSubmitting(false)
    }
  }

  if (!orderId || orderState.status === 'lookup') {
    return <PaymentOrderLookup user={user} />
  }

  if (orderState.status === 'loading') {
    return (
      <Container className="py-20 text-center">
        <LoaderCircle size={28} className="mx-auto animate-spin text-brand" />
        <p className="mt-3 text-sm text-ink/60">Loading order #{orderId}…</p>
      </Container>
    )
  }

  if (orderState.status === 'not-found' || orderState.status === 'error' || !order) {
    return (
      <Container className="py-16">
        <div className="mx-auto max-w-lg rounded-3xl border border-sand bg-white p-8 text-center shadow-sm">
          <AlertCircle size={36} className="mx-auto text-brand" />
          <h1 className="mt-4 font-serif text-3xl">{orderState.status === 'error' ? 'Could not load order' : 'Order not found'}</h1>
          <p className="mt-2 text-sm text-ink/65">
            {orderState.error || `We could not find order #${orderId || '—'}.`}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to="/advance-payment" className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white">Try another Order ID</Link>
            <Link to="/track-order" className="inline-flex min-h-11 items-center rounded-xl border border-sand px-5 text-sm font-medium text-brand">Track order</Link>
          </div>
        </div>
      </Container>
    )
  }

  const latest = order.latestPayment
  const isAlreadyPending = !submittedPayment && latest?.status === PAYMENT_STATUS.PENDING
  const isPaidInFull = summary.remainingDue <= 0
  const isRejected = !submittedPayment && latest?.status === PAYMENT_STATUS.REJECTED

  if (submittedPayment) {
    return (
      <Container className="py-10 sm:py-16">
        <div role="status" className="mx-auto max-w-xl rounded-3xl border border-sand bg-white p-6 text-center shadow-lg sm:p-10">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-amber-50 text-amber-700">
            <Clock3 size={34} />
          </span>
          <span className="mt-4 inline-flex items-center rounded-full bg-[#F7E9C8] px-3 py-1 text-xs font-semibold text-[#7A5610]">
            Pending Verification
          </span>
          <h1 className="mt-3 font-serif text-3xl sm:text-4xl">Payment submitted</h1>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-ink/75">{paymentConfig.confirmationMessage}</p>

          <dl className="mt-6 space-y-2 rounded-2xl bg-cream p-5 text-left text-sm">
            <div className="flex justify-between gap-4 border-b border-sand pb-2.5"><dt className="text-ink/60">Order ID</dt><dd className="font-semibold">#{order.id}</dd></div>
            <div className="flex justify-between gap-4 border-b border-sand pb-2.5"><dt className="text-ink/60">Payment option</dt><dd className="font-medium">{submittedPayment.paymentType === 'full' ? 'Full Payment' : '30% Advance Payment'}</dd></div>
            <div className="flex justify-between gap-4 border-b border-sand pb-2.5"><dt className="text-ink/60">Amount submitted</dt><dd className="font-semibold text-brand">{formatPrice(submittedPayment.submittedAmount)}</dd></div>
            <div className="flex justify-between gap-4 border-b border-sand pb-2.5"><dt className="text-ink/60">Method</dt><dd className="font-medium">{submittedPayment.method}{submittedPayment.bankDetails?.bankName ? ` · ${submittedPayment.bankDetails.bankName}` : ''}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-ink/60">Transaction ID</dt><dd className="font-mono font-semibold">{submittedPayment.trxId}</dd></div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link to={returnPath} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:opacity-90">
              {returnLabel}
            </Link>
            <InvoiceButton order={order} className="justify-center" />
          </div>
        </div>
      </Container>
    )
  }

  return (
    <div className="min-h-[calc(100vh-120px)] bg-cream py-6 sm:py-10">
      <Container>
        <div className="mx-auto max-w-4xl">
          <Link to={returnPath} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline">
            <ArrowLeft size={16} /> {isGoogleCustomer ? `Back to My Orders` : `Back to order #${order.id}`}
          </Link>

          <header className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-[.16em] text-brand">Order #{order.id}</p>
            <h1 className="mt-1 font-serif text-3xl sm:text-4xl">Complete Your Payment</h1>
            <p className="mt-1 text-sm text-ink/60">Choose an amount and payment method below.</p>
          </header>

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_310px]">
            <div className="space-y-5">
              {isPaidInFull ? (
                <section className="rounded-2xl border border-emerald-200 bg-emerald-50/75 p-6 text-center">
                  <ShieldCheck size={36} className="mx-auto text-emerald-700" />
                  <h2 className="mt-3 font-serif text-2xl text-emerald-950">Paid in full</h2>
                  <p className="mt-1.5 text-sm text-emerald-900">
                    Order <strong>#{order.id}</strong> is verified and fully paid ({formatPrice(summary.verifiedAdvance)}).
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    <Link to={returnPath} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white">{returnLabel}</Link>
                    <InvoiceButton order={order} />
                  </div>
                </section>
              ) : isAlreadyPending ? (
                <section className="rounded-2xl border border-amber-200 bg-amber-50/80 p-6">
                  <div className="flex items-start gap-3">
                    <Clock3 size={22} className="mt-0.5 shrink-0 text-amber-700" />
                    <div>
                      <h2 className="font-serif text-2xl text-amber-950">Payment pending verification</h2>
                      <p className="mt-1 text-sm text-amber-900">
                        {formatPrice(latest.submittedAmount)} via <strong>{latest.method}</strong> (TrxID: <strong className="font-mono">{latest.trxId}</strong>) is under review.
                      </p>
                      <div className="mt-4">
                        <Link to={returnPath} className="inline-flex min-h-11 items-center rounded-xl bg-brand px-5 text-sm font-semibold text-white">
                          {returnLabel}
                        </Link>
                      </div>
                    </div>
                  </div>
                </section>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                  {isRejected && (
                    <section role="alert" className="rounded-2xl border border-red-200 bg-red-50/90 p-4">
                      <div className="flex items-start gap-3">
                        <AlertCircle size={19} className="mt-0.5 shrink-0 text-red-700" />
                        <div className="text-sm text-red-900">
                          <p className="font-semibold">Previous payment was rejected</p>
                          {latest.rejectionReason && <p className="mt-0.5 text-xs text-red-800">{latest.rejectionReason}</p>}
                        </div>
                      </div>
                    </section>
                  )}

                  {/* Step 1: Payment Option Selection Cards */}
                  <section className="rounded-2xl border border-sand bg-white p-5 shadow-sm sm:p-6">
                    <h2 className="text-xs font-semibold uppercase tracking-[.12em] text-ink/55">1. Select Payment Option</h2>
                    <div className={`mt-3.5 grid gap-3 ${hasAdvanceOption ? 'sm:grid-cols-2' : ''}`}>
                      {hasAdvanceOption && (
                        <button
                          type="button"
                          aria-pressed={activePaymentType === 'advance'}
                          onClick={() => setPaymentType('advance')}
                          className={`group relative flex flex-col justify-between rounded-2xl border p-4 text-left transition sm:p-5 ${
                            activePaymentType === 'advance'
                              ? 'border-brand bg-[#FFFAF8] shadow-sm ring-2 ring-brand/15'
                              : 'border-sand bg-white hover:border-brand/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-ink">30% Advance</span>
                            <span className={`grid size-5 place-items-center rounded-full ${activePaymentType === 'advance' ? 'bg-brand text-white' : 'border border-sand'}`}>
                              {activePaymentType === 'advance' && <Check size={12} strokeWidth={3} />}
                            </span>
                          </div>
                          <div className="mt-3 font-serif text-3xl font-semibold text-brand">{formatPrice(summary.outstandingAdvance)}</div>
                          <p className="mt-1.5 text-xs text-ink/60">
                            {formatPrice(Math.max(0, summary.remainingDue - summary.outstandingAdvance))} due on delivery
                          </p>
                        </button>
                      )}

                      <button
                        type="button"
                        aria-pressed={activePaymentType === 'full'}
                        onClick={() => setPaymentType('full')}
                        className={`group relative flex flex-col justify-between rounded-2xl border p-4 text-left transition sm:p-5 ${
                          activePaymentType === 'full'
                            ? 'border-brand bg-[#FFFAF8] shadow-sm ring-2 ring-brand/15'
                            : 'border-sand bg-white hover:border-brand/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-ink">Full Payment</span>
                          <span className={`grid size-5 place-items-center rounded-full ${activePaymentType === 'full' ? 'bg-brand text-white' : 'border border-sand'}`}>
                            {activePaymentType === 'full' && <Check size={12} strokeWidth={3} />}
                          </span>
                        </div>
                        <div className="mt-3 font-serif text-3xl font-semibold text-brand">{formatPrice(summary.remainingDue)}</div>
                        <p className="mt-1.5 text-xs text-ink/60">
                          {formatPrice(0)} due on delivery
                        </p>
                      </button>
                    </div>
                  </section>

                  {/* Step 2: Payment Method Selection + Account / Bank Details */}
                  <section className="rounded-2xl border border-sand bg-white p-5 shadow-sm sm:p-6">
                    <h2 className="text-xs font-semibold uppercase tracking-[.12em] text-ink/55">2. Choose Payment Method</h2>
                    <div className="mt-3.5 flex flex-wrap gap-2.5">
                      {allMethodOptions.map((option) => {
                        const selected = method === option.name
                        return (
                          <button
                            key={option.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setMethod(option.name)}
                            className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 text-sm font-semibold transition ${
                              selected
                                ? 'border-brand bg-brand text-white shadow-sm'
                                : 'border-sand bg-white text-ink hover:border-brand/40 hover:bg-cream'
                            }`}
                          >
                            {option.kind === 'bank' ? <Building2 size={16} /> : <Smartphone size={16} />}
                            <span>{option.name}</span>
                          </button>
                        )
                      })}
                    </div>

                    {isBankSelected ? (
                      <div className="mt-4 space-y-3">
                        <p className="text-xs text-ink/60">Transfer <strong>{formatPrice(payableAmount)}</strong> to any bank account below:</p>
                        <div className={`grid gap-3 ${bankAccounts.length > 1 ? 'sm:grid-cols-2' : ''}`}>
                          {bankAccounts.map((bank) => {
                            const activeBank = selectedBank?.id === bank.id
                            return (
                              <div
                                key={bank.id}
                                onClick={() => setSelectedBankId(bank.id)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedBankId(bank.id) } }}
                                className={`cursor-pointer rounded-xl border p-4 transition ${
                                  activeBank ? 'border-brand bg-[#FFFAF8] ring-2 ring-brand/10' : 'border-sand bg-cream/50 hover:border-brand/35'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="flex items-center gap-1.5 text-sm font-bold text-ink">
                                    <Building2 size={15} className="text-brand" /> {bank.bankName}
                                  </span>
                                  {bankAccounts.length > 1 && activeBank && <CheckCircle2 size={16} className="shrink-0 text-brand" />}
                                </div>
                                <dl className="mt-3 space-y-1.5 text-xs">
                                  <div className="flex justify-between gap-2">
                                    <dt className="text-ink/55">Account Name</dt>
                                    <dd className="text-right font-semibold text-ink">{bank.accountName}</dd>
                                  </div>
                                  <div className="flex items-center justify-between gap-2">
                                    <dt className="text-ink/55">Account No.</dt>
                                    <dd className="flex items-center gap-1.5">
                                      <span className="font-mono text-sm font-bold text-ink">{bank.accountNumber}</span>
                                      <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); copyValue(`bank-${bank.id}`, bank.accountNumber) }}
                                        className="inline-flex min-h-7 items-center gap-1 rounded-md border border-black/10 bg-white px-2 text-[11px] font-medium text-ink hover:bg-cream"
                                      >
                                        {copiedKey === `bank-${bank.id}` ? <><Check size={12} className="text-emerald-700" /> Copied</> : <><Copy size={12} /> Copy</>}
                                      </button>
                                    </dd>
                                  </div>
                                  <div className="flex justify-between gap-2">
                                    <dt className="text-ink/55">Branch</dt>
                                    <dd className="text-right font-medium text-ink">{bank.branchName}</dd>
                                  </div>
                                </dl>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    ) : selectedMobile ? (
                      <div className={`mt-4 rounded-xl border p-4 ${methodAccent(selectedMobile.name)}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-bold text-ink">{selectedMobile.name}</span>
                          <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-medium text-ink/70">
                            {selectedMobile.accountType || 'Personal (Send Money)'}
                          </span>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-lg font-bold tracking-wide text-ink">{selectedMobile.number}</span>
                          <button
                            type="button"
                            onClick={() => copyValue(selectedMobile.id, selectedMobile.number)}
                            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-black/10 bg-white px-3 text-xs font-medium text-ink hover:bg-cream"
                          >
                            {copiedKey === selectedMobile.id ? <><Check size={13} className="text-emerald-700" /> Copied</> : <><Copy size={13} /> Copy</>}
                          </button>
                        </div>
                        <p className="mt-2 text-xs text-ink/65">
                          Send <strong>{formatPrice(payableAmount)}</strong> with Order ID <strong>{order.id}</strong> as reference.
                        </p>
                      </div>
                    ) : null}
                  </section>

                  {/* Step 3: Payment Proof Submission */}
                  <section className="space-y-4 rounded-2xl border border-sand bg-white p-5 shadow-sm sm:p-6">
                    <h2 className="text-xs font-semibold uppercase tracking-[.12em] text-ink/55">3. Submit Proof</h2>

                    <label className="block">
                      <span className="mb-1.5 block text-sm font-medium text-ink">
                        {isBankSelected ? 'Transaction / Reference ID' : 'Transaction ID (TrxID)'} <span className="text-brand">*</span>
                      </span>
                      <input
                        type="text"
                        required
                        autoComplete="off"
                        placeholder={isBankSelected ? 'e.g. TXN20261210' : 'e.g. BHG7K92LMN'}
                        value={trxId}
                        onChange={(e) => setTrxId(e.target.value)}
                        className={`${inputClass} font-mono uppercase placeholder:font-sans placeholder:normal-case`}
                      />
                    </label>

                    <div>
                      <span className="mb-1.5 block text-sm font-medium text-ink">Payment screenshot <span className="text-brand">*</span></span>
                      {previewUrl ? (
                        <div className="relative inline-block overflow-hidden rounded-2xl border border-sand bg-cream p-2">
                          <img
                            src={previewUrl}
                            alt="Payment screenshot preview"
                            onError={(event) => {
                              event.currentTarget.hidden = true
                              if (event.currentTarget.nextElementSibling) event.currentTarget.nextElementSibling.hidden = false
                            }}
                            className="max-h-52 w-auto rounded-xl object-contain"
                          />
                          <div hidden className="flex min-h-24 min-w-44 flex-col items-center justify-center rounded-xl bg-white/80 px-4 py-3 text-center text-xs text-ink/70">
                            <span className="font-semibold text-brand">Screenshot attached</span>
                            <span className="mt-1 max-w-[200px] truncate">{screenshotFile?.name || 'Ready to upload'}</span>
                          </div>
                          <button
                            type="button"
                            aria-label="Remove screenshot"
                            onClick={() => setScreenshotFile(null)}
                            className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-white/95 text-red-700 shadow hover:bg-red-50"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      ) : (
                        <label className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand/30 bg-[#FFFAF8] p-4 text-center transition hover:bg-cream">
                          <ImagePlus size={24} className="text-brand" />
                          <span className="mt-1.5 text-sm font-semibold text-brand">Upload screenshot</span>
                          <span className="mt-0.5 text-xs text-ink/55">JPG, PNG, WebP, or HEIC</span>
                          <input type="file" accept="image/*,.heic,.heif" className="sr-only" onChange={pickScreenshot} />
                        </label>
                      )}
                    </div>

                    {fieldError && (
                      <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {fieldError}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-sand pt-4">
                      {paymentConfig.allowPayLater && (
                        <button type="button" disabled={submitting} onClick={handlePayLater} className="inline-flex min-h-11 items-center rounded-xl border border-sand px-4 text-sm font-medium text-ink hover:bg-cream disabled:opacity-60">
                          Pay later
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60 sm:flex-none"
                      >
                        {submitting && <LoaderCircle size={16} className="animate-spin" />}
                        {submitting ? 'Submitting…' : `Submit ${formatPrice(payableAmount)}`}
                      </button>
                    </div>
                  </section>
                </form>
              )}
            </div>

            <aside className="rounded-2xl border border-sand bg-white p-5 shadow-sm lg:sticky lg:top-6">
              <h2 className="text-xs font-semibold uppercase tracking-[.1em] text-ink/55">Summary</h2>
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-3 border-b border-dashed border-sand pb-2.5">
                  <dt className="text-ink/60">Order ID</dt>
                  <dd className="font-semibold">#{order.id}</dd>
                </div>
                <div className="flex justify-between gap-3 border-b border-dashed border-sand pb-2.5">
                  <dt className="text-ink/60">Order total</dt>
                  <dd className="font-semibold">{formatPrice(summary.total)}</dd>
                </div>
                {summary.verifiedAdvance > 0 && (
                  <div className="flex justify-between gap-3 border-b border-dashed border-sand pb-2.5">
                    <dt className="text-ink/60">Verified paid</dt>
                    <dd className="font-semibold text-emerald-700">{formatPrice(summary.verifiedAdvance)}</dd>
                  </div>
                )}
                {!isPaidInFull && !isAlreadyPending && (
                  <>
                    <div className="flex justify-between gap-3 border-b border-dashed border-sand pb-2.5">
                      <dt className="text-ink/60">Selected</dt>
                      <dd className="font-medium text-ink">{activePaymentType === 'full' ? 'Full Payment' : '30% Advance'}</dd>
                    </div>
                    <div className="flex justify-between gap-3 border-b border-dashed border-sand pb-2.5">
                      <dt className="font-medium text-ink">Pay now</dt>
                      <dd className="font-serif text-xl font-semibold text-brand">{formatPrice(payableAmount)}</dd>
                    </div>
                    <div className="flex justify-between gap-3 pt-0.5 text-sm font-semibold">
                      <dt>Due on delivery</dt>
                      <dd>{formatPrice(dueAfterPayment)}</dd>
                    </div>
                  </>
                )}
              </dl>
              <p className="mt-4 rounded-xl bg-cream p-3 text-xs leading-5 text-ink/60">
                Verified within 24 hours. Your order updates automatically once approved.
              </p>
            </aside>
          </div>
        </div>
      </Container>
    </div>
  )
}
