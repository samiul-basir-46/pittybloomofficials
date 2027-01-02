import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, RefreshCw, ShieldAlert, ShieldCheck, ShieldQuestion } from 'lucide-react'
import { checkSteadfastFraud, evaluateFraudRisk, normalizeBangladeshPhone } from '../steadfastApi'

const FRAUD_STYLES = {
  safe: { box: 'border-emerald-200 bg-emerald-50/75', badge: 'bg-emerald-600 text-white', text: 'text-emerald-900', Icon: ShieldCheck },
  caution: { box: 'border-amber-200 bg-amber-50/80', badge: 'bg-amber-600 text-white', text: 'text-amber-950', Icon: ShieldAlert },
  unsafe: { box: 'border-red-200 bg-red-50/85', badge: 'bg-red-600 text-white', text: 'text-red-900', Icon: ShieldAlert },
  new: { box: 'border-sand bg-cream', badge: 'bg-ink/70 text-white', text: 'text-ink', Icon: ShieldQuestion },
}

export default function FraudCheckCard({ phone }) {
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

  return (
    <div aria-live="polite" className={`rounded-xl border p-3.5 transition-colors ${state.status === 'error' ? 'border-amber-200 bg-amber-50/70' : theme.box}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {state.status === 'loading'
            ? <LoaderCircle size={16} className="shrink-0 animate-spin text-brand" />
            : <StatusIcon size={16} className={`shrink-0 ${state.status === 'error' ? 'text-amber-700' : theme.text}`} />}
          <span className="text-xs font-semibold uppercase tracking-[.08em] text-ink/70">Fraud check · {normalized}</span>
          {risk && <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${theme.badge}`}>{risk.label}</span>}
        </div>
        <button
          type="button"
          disabled={state.status === 'loading'}
          onClick={() => setRefreshTick((n) => n + 1)}
          className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-black/10 bg-white/80 px-2.5 text-xs font-medium text-ink hover:bg-white disabled:opacity-50"
        >
          <RefreshCw size={12} className={state.status === 'loading' ? 'animate-spin' : ''} />Re-check
        </button>
      </div>

      {state.status === 'loading' && !risk && <p className="mt-2 text-xs text-ink/60">Checking customer delivery history on Steadfast…</p>}
      {state.status === 'error' && <p className="mt-2 text-xs text-amber-900">{state.error}</p>}

      {risk && (
        <>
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
          {(risk.fraudCategories.length > 0 || risk.reasons.length > 0) && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {risk.fraudCategories.map((category) => <span key={category} className="rounded-md bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-800">{category}</span>)}
              {risk.reasons.map((reason) => <span key={reason} className="rounded-md bg-white/85 px-2 py-0.5 text-[11px] text-ink/75">{reason}</span>)}
            </div>
          )}
        </>
      )}
    </div>
  )
}
