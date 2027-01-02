import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronDown, Clock3, Copy, ExternalLink, RefreshCw, Truck } from 'lucide-react'
import { courierStatusMeta, safeSteadfastTrackingUrl } from '../../shared/utils/steadfastTracking'
import { clearUnauthorizedWebhookLogs, fetchSteadfastWebhookLogs } from '../steadfastApi'
import { copyText } from '../clipboard'
import { when } from '../orderUi'
import { DetailCard } from './OrderItemCard'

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

function summarizeWebhookLog(log = {}) {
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

export function CourierShipmentCard({ order, refreshingStatus, onRefreshStatus, onNotify }) {
  const [copiedTrackingCode, setCopiedTrackingCode] = useState(false)
  useEffect(() => {
    if (!copiedTrackingCode) return undefined
    const timer = window.setTimeout(() => setCopiedTrackingCode(false), 2000)
    return () => window.clearTimeout(timer)
  }, [copiedTrackingCode])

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
                onNotify(ok ? { type: 'ok', text: 'Tracking code copied.' } : { type: 'error', text: 'Could not copy tracking code.' })
              }}
              className={`grid size-9 shrink-0 place-items-center rounded-xl border transition ${
                copiedTrackingCode ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-sand bg-cream text-brand hover:bg-sand/60'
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
          onClick={onRefreshStatus}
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
}

export function WebhookHistoryCard({ order, onNotify }) {
  const [webhookLogs, setWebhookLogs] = useState(null)
  const [logScope, setLogScope] = useState('order')
  const [logsLoading, setLogsLoading] = useState(false)
  const [logsError, setLogsError] = useState('')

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
      onNotify({ type: 'ok', text: deleted ? `Cleared ${deleted} old unauthorized log${deleted === 1 ? '' : 's'}.` : 'No unauthorized logs to clear.' })
    } catch (error) {
      setLogsError(error instanceof Error ? error.message : 'Could not clear unauthorized logs.')
    } finally {
      setLogsLoading(false)
    }
  }

  return (
    <DetailCard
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
    </DetailCard>
  )
}
