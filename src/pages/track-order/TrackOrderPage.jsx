import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { LoaderCircle, PackageSearch, Search, X } from 'lucide-react'
import { ordersApi } from '../../shared/services/contentService'
import { useSettings } from '../../shared/context/SettingsContext'
import { whatsappNumber } from '../../shared/utils/social'
import OrderTrackingView, { TrackingCard } from '../../shared/ui/OrderTrackingView'

const RECENT_KEY = 'pb:recent-tracked-orders'
const normalizeOrderId = (value) => String(value || '').trim().replace(/^#+/, '').toUpperCase()

const loadRecentIds = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]')
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string' && id.trim()).slice(0, 5) : []
  } catch {
    return []
  }
}

const saveRecentId = (id) => {
  const next = [id, ...loadRecentIds().filter((item) => item !== id)].slice(0, 5)
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  } catch { /* ignore storage errors */ }
  return next
}

export default function TrackOrderPage() {
  const { orderId: routeOrderId } = useParams()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { settings: site } = useSettings()

  const activeId = normalizeOrderId(routeOrderId || params.get('id') || params.get('order') || '')
  const [input, setInput] = useState(activeId)
  const [recentIds, setRecentIds] = useState(loadRecentIds)
  const [state, setState] = useState({ status: activeId ? 'loading' : 'idle', order: null, error: '' })

  useEffect(() => {
    setInput(activeId)
  }, [activeId])

  useEffect(() => {
    if (!activeId) {
      setState({ status: 'idle', order: null, error: '' })
      return undefined
    }
    let active = true
    setState({ status: 'loading', order: null, error: '' })
    const unsubscribe = ordersApi.watchPublicById?.(
      activeId,
      (found) => {
        if (!active) return
        if (found) {
          setRecentIds(saveRecentId(found.id || activeId))
          setState({ status: 'found', order: found, error: '' })
        } else {
          setState({ status: 'not-found', order: null, error: '' })
        }
      },
      () => {
        if (active) setState({ status: 'error', order: null, error: 'We could not load your order right now. Please try again in a moment.' })
      },
    )
    return () => { active = false; unsubscribe?.() }
  }, [activeId])

  const openOrderId = (clean, { replace = false } = {}) => {
    if (routeOrderId) {
      navigate(`/track-order?id=${encodeURIComponent(clean)}`, { replace })
    } else {
      const nextParams = new URLSearchParams(params)
      nextParams.set('id', clean)
      nextParams.delete('order')
      setParams(nextParams)
    }
  }

  const submit = (event) => {
    event.preventDefault()
    const clean = normalizeOrderId(input)
    if (!clean) return
    openOrderId(clean, { replace: true })
  }

  const pickId = (id) => {
    setInput(id)
    openOrderId(id)
  }

  const clearSearch = () => {
    setInput('')
    if (routeOrderId) navigate('/track-order')
    else setParams({})
  }

  const supportNumber = whatsappNumber(site?.whatsapp)
  const supportUrl = supportNumber ? `https://wa.me/${supportNumber}` : `mailto:${site?.email || ''}`

  return (
    <div className="min-h-[calc(100dvh-120px)] bg-[#F7F5F0] py-8 text-[#2A2824] sm:py-12">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <TrackingCard className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[.14em] text-[#532F30]">Order tracking</p>
          <h1 className="mt-1 font-serif text-3xl font-medium tracking-[-.01em] sm:text-4xl">Track your order</h1>
          <p className="mt-2 text-sm leading-6 text-[#6B665C]">
            Enter the Order ID from your confirmation screen or invoice (for example <strong className="font-medium text-[#2A2824]">PB-261210-G01</strong>) to view live progress, delivery details, and your invoice — no sign-in required.
          </p>

          <form onSubmit={submit} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6B665C]" />
              <input
                type="text"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Enter your Order ID (e.g. PB-261210-G01)"
                aria-label="Order ID"
                autoComplete="off"
                className="min-h-12 w-full rounded-xl border border-[#D9D4C7] bg-white pl-10 pr-10 text-base font-medium uppercase tracking-wide text-[#2A2824] outline-none placeholder:normal-case placeholder:tracking-normal placeholder:font-normal placeholder:text-[#6B665C]/70 focus:border-[#532F30] focus:ring-2 focus:ring-[#532F30]/15 sm:text-sm"
              />
              {input && (
                <button type="button" aria-label="Clear order ID" onClick={clearSearch} className="absolute right-2.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-[#6B665C] hover:bg-[#F4F1EA]">
                  <X size={15} />
                </button>
              )}
            </div>
            <button type="submit" disabled={!normalizeOrderId(input)} className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#532F30] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#432526] disabled:cursor-not-allowed disabled:opacity-50">
              Track order
            </button>
          </form>

          {recentIds.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#6B665C]">Recent:</span>
              {recentIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => pickId(id)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${id === activeId ? 'border-[#532F30] bg-[#532F30] text-white' : 'border-[#D9D4C7] bg-white text-[#2A2824] hover:border-[#532F30] hover:text-[#532F30]'}`}
                >
                  #{id}
                </button>
              ))}
            </div>
          )}
        </TrackingCard>

        {state.status === 'loading' && (
          <TrackingCard className="grid min-h-48 place-items-center text-center">
            <div>
              <LoaderCircle size={26} className="mx-auto animate-spin text-[#532F30]" />
              <p className="mt-3 text-sm text-[#6B665C]">Looking up order #{activeId}…</p>
            </div>
          </TrackingCard>
        )}

        {state.status === 'error' && (
          <TrackingCard className="border-[#F1D5D0] bg-[#FCF1EF]">
            <p role="alert" className="text-sm font-medium text-[#8F3A31]">{state.error}</p>
          </TrackingCard>
        )}

        {state.status === 'not-found' && (
          <TrackingCard className="py-10 text-center">
            <PackageSearch size={30} className="mx-auto text-[#9A8870]" />
            <h2 className="mt-3 font-serif text-2xl">Order not found</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6B665C]">
              We couldn’t find an order matching <strong className="text-[#2A2824]">#{activeId}</strong>. Double-check the Order ID on your invoice or confirmation screen, or reach out on WhatsApp if you need help.
            </p>
            <a href={supportUrl} target="_blank" rel="noreferrer" className="mt-5 inline-flex min-h-11 items-center rounded-xl border border-[#D9D4C7] bg-white px-5 text-sm font-medium text-[#532F30] hover:bg-[#F7F5F0]">
              Chat on WhatsApp
            </a>
          </TrackingCard>
        )}

        {state.status === 'found' && state.order && (
          <OrderTrackingView order={state.order} helpUrl={supportUrl} breadcrumbLabel="Track order" />
        )}

        {state.status === 'idle' && (
          <p className="text-center text-xs text-[#6B665C]">
            Ordered while signed in with Google? You can also view all your orders in <Link to="/account" className="font-medium text-[#532F30] underline">My account</Link>.
          </p>
        )}
      </div>
    </div>
  )
}
