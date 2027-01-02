import { useEffect, useMemo, useRef, useState } from 'react'
import { Ban, Check, CheckCircle2, Globe, PackageCheck, PackageX, Save, ShoppingBag } from 'lucide-react'
import useAsync from '../shared/hooks/useAsync'
import {
  getFrameProducts,
  getGiftCards,
  getMagazines,
  getManualOrderCatalog,
  getMiniMagazines,
  getPolaroidProducts,
  getProductStock,
  getProducts,
  getSongBooks,
  getWishCards,
  productStockApi,
} from '../shared/services/contentService'
import { DEFAULT_STOCK_OUT_NOTE, STOCK_PRODUCTS, normalizeProductStock, stockKeyForProductId } from '../shared/utils/productStock'
import { catalogThumbUrl } from '../shared/utils/imageUrl'
import { inputClass } from './classes'

const MEDIA_API = import.meta.env.VITE_MEDIA_API_URL?.replace(/\/$/, '')

export default function ProductStockPage() {
  const { data, loading, error: loadError, reload } = useAsync(async () => {
    const [stock, magazines, frames, polaroids, products, miniMagazines, songBooks, giftCards, wishCards, manualCatalog] = await Promise.all([
      getProductStock(),
      getMagazines().catch(() => []),
      getFrameProducts().catch(() => []),
      getPolaroidProducts().catch(() => []),
      getProducts().catch(() => []),
      getMiniMagazines().catch(() => []),
      getSongBooks().catch(() => []),
      getGiftCards().catch(() => []),
      getWishCards().catch(() => []),
      getManualOrderCatalog().catch(() => ({})),
    ])
    return {
      stock: normalizeProductStock(stock),
      magazines,
      frames,
      polaroids,
      products,
      miniMagazines,
      songBooks,
      giftCards,
      wishCards,
      manualCatalog,
    }
  })

  const [stock, setStock] = useState({})
  const [notes, setNotes] = useState({})
  const [filter, setFilter] = useState('all')
  const [busyKey, setBusyKey] = useState('')
  const [toast, setToast] = useState(null)
  const toastTimer = useRef(null)

  useEffect(() => {
    if (!data) return
    setStock(data.stock)
    setNotes(Object.fromEntries(Object.entries(data.stock).map(([key, entry]) => [key, entry.note || ''])))
  }, [data])

  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const showToast = (message, tone = 'ok') => {
    setToast({ message, tone })
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 3200)
  }

  const rows = useMemo(() => {
    if (!data) return []
    const productById = new Map((data.products ?? []).map((item) => [item.id, item]))
    const manualCardImage = (id) => {
      const updated = data.manualCatalog?.[id]?.imageUpdatedAt
      return MEDIA_API && updated ? `${MEDIA_API}/manual-order-cards/${encodeURIComponent(id)}?v=${updated}` : ''
    }
    const imageForKey = {
      magazines: data.magazines?.[0]?.image || manualCardImage('magazines'),
      frames: data.frames?.[0]?.image || productById.get('frame')?.image || manualCardImage('frames'),
      polaroids: data.polaroids?.[0]?.image || productById.get('polaroids')?.image || '/images/polaroid.png',
      photoStrip: productById.get('photo-strip')?.image || '/images/film-strip.png',
      miniMagazines: data.miniMagazines?.[0]?.image || '',
      songBooks: data.songBooks?.[0]?.image || '',
      giftCards: data.giftCards?.[0]?.image || '',
      wishCards: data.wishCards?.[0]?.image || '',
      sticker: productById.get('sticker')?.image || '/images/sticker.png',
    }

    const base = STOCK_PRODUCTS.map((item) => ({
      ...item,
      image: imageForKey[item.key] || '',
      isStockOut: Boolean(stock[item.key]?.stockOut),
      savedNote: stock[item.key]?.note || '',
      updatedAt: stock[item.key]?.updatedAt || '',
    }))

    const knownKeys = new Set(base.map((item) => item.key))
    const extras = (data.products ?? [])
      .map((product) => ({ product, key: stockKeyForProductId(product.id) }))
      .filter(({ key }) => key && !knownKeys.has(key))
      .map(({ product, key }) => ({
        key,
        label: product.name || product.title || key,
        route: `/products/${product.id}`,
        manualCardId: `addon-${product.id}`,
        image: product.image || '',
        isStockOut: Boolean(stock[key]?.stockOut),
        savedNote: stock[key]?.note || '',
        updatedAt: stock[key]?.updatedAt || '',
      }))

    return [...base, ...extras]
  }, [data, stock])

  const stockOutCount = rows.filter((row) => row.isStockOut).length
  const inStockCount = rows.length - stockOutCount
  const visibleRows = rows.filter((row) => (
    filter === 'out' ? row.isStockOut : filter === 'in' ? !row.isStockOut : true
  ))

  const persistStock = async (nextStock, key, successMessage) => {
    setBusyKey(key)
    try {
      const saved = await productStockApi.save(nextStock)
      setStock(saved)
      window.dispatchEvent(new CustomEvent('pb:stock-updated', { detail: saved }))
      showToast(successMessage, 'ok')
    } catch (cause) {
      showToast(cause?.message || 'Could not update stock status. Try again.', 'error')
    } finally {
      setBusyKey('')
    }
  }

  const toggleStockOut = async (row) => {
    if (busyKey) return
    const nextStockOut = !row.isStockOut
    const next = {
      ...stock,
      [row.key]: {
        stockOut: nextStockOut,
        note: String(notes[row.key] ?? row.savedNote ?? '').trim(),
        updatedAt: new Date().toISOString(),
      },
    }
    await persistStock(
      next,
      row.key,
      nextStockOut
        ? `${row.label} marked Stock Out on website & guest order.`
        : `${row.label} is back In Stock on website & guest order.`,
    )
  }

  const saveNote = async (row) => {
    if (busyKey) return
    const trimmed = String(notes[row.key] ?? '').trim()
    const next = {
      ...stock,
      [row.key]: {
        stockOut: Boolean(row.isStockOut),
        note: trimmed,
        updatedAt: new Date().toISOString(),
      },
    }
    await persistStock(next, row.key, `Updated out-of-stock note for ${row.label}.`)
  }

  if (loading) {
    return <div className="py-12 text-center text-sm text-ink/60">Loading product stock settings…</div>
  }
  if (loadError) {
    return (
      <div className="py-12 text-center text-sm text-ink/65">
        Could not load product stock status.
        <button type="button" onClick={reload} className="ml-2 font-semibold text-brand underline">Retry</button>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-brand">Inventory control</p>
          <h1 className="mt-1 font-serif text-3xl">Product Stock</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-ink/65">
            Mark any product as <strong>Stock Out</strong> here to instantly stop orders on both the <strong>main website</strong> and the <strong>guest order form</strong>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800">
            <PackageCheck size={14} /> {inStockCount} In Stock
          </span>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${stockOutCount > 0 ? 'border-red-200 bg-red-50 text-red-700' : 'border-sand bg-white text-ink/60'}`}>
            <PackageX size={14} /> {stockOutCount} Stock Out
          </span>
        </div>
      </div>

      <div role="tablist" aria-label="Filter products by stock status" className="flex flex-wrap gap-2">
        {[
          ['all', `All (${rows.length})`],
          ['in', `In Stock (${inStockCount})`],
          ['out', `Stock Out (${stockOutCount})`],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={filter === id}
            onClick={() => setFilter(id)}
            className={`min-h-9 rounded-full px-4 text-xs font-semibold transition sm:text-sm ${
              filter === id
                ? 'bg-brand text-white shadow-sm'
                : 'border border-sand bg-white text-ink/70 hover:bg-sand/50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {visibleRows.length === 0 ? (
        <div className="rounded-2xl border border-sand bg-white p-10 text-center text-sm text-ink/60">
          {filter === 'out' ? 'All products are currently in stock.' : 'No products match this filter.'}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleRows.map((row) => {
            const saving = busyKey === row.key
            const noteDirty = String(notes[row.key] ?? '').trim() !== row.savedNote
            return (
              <section
                key={row.key}
                className={`rounded-2xl border bg-white p-4 shadow-sm transition-colors sm:p-5 ${
                  row.isStockOut ? 'border-red-200 bg-red-50/25' : 'border-sand'
                }`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-xl border border-sand bg-cream sm:size-16">
                      {row.image ? (
                        <img
                          src={catalogThumbUrl(row.image)}
                          alt={row.label}
                          className={`size-full object-cover ${row.isStockOut ? 'grayscale opacity-75' : ''}`}
                        />
                      ) : (
                        <div className="grid size-full place-items-center text-brand/40">
                          <ShoppingBag size={22} />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-serif text-xl font-semibold text-ink">{row.label}</h2>
                        {row.isStockOut ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                            <Ban size={11} /> Stock Out
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                            <CheckCircle2 size={11} /> In Stock
                          </span>
                        )}
                      </div>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-ink/55">
                        <span className="inline-flex items-center gap-1"><Globe size={12} /> Main Website</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1"><ShoppingBag size={12} /> Guest Order</span>
                        {row.isStockOut && <span className="font-medium text-red-700">· Ordering paused</span>}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-sand/70 pt-3 sm:justify-end sm:border-t-0 sm:pt-0">
                    <span className="text-xs font-medium text-ink/60 sm:hidden">
                      {row.isStockOut ? 'Currently blocked from ordering' : 'Available for ordering'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={row.isStockOut}
                      aria-label={`Mark ${row.label} as Stock Out`}
                      disabled={Boolean(busyKey)}
                      onClick={() => toggleStockOut(row)}
                      className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-xs font-semibold transition disabled:opacity-50 sm:text-sm ${
                        row.isStockOut
                          ? 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-700'
                          : 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                      }`}
                    >
                      {saving ? 'Updating…' : row.isStockOut ? (
                        <>
                          <Check size={15} /> Back in Stock
                        </>
                      ) : (
                        <>
                          <Ban size={15} /> Mark Stock Out
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {row.isStockOut && (
                  <div className="mt-4 flex flex-col gap-2 border-t border-red-200/70 pt-3.5 sm:flex-row sm:items-end">
                    <label className="block flex-1 text-xs font-medium text-ink/75">
                      Customer message (optional)
                      <input
                        type="text"
                        maxLength={200}
                        value={notes[row.key] ?? ''}
                        onChange={(event) => setNotes((current) => ({ ...current, [row.key]: event.target.value }))}
                        placeholder={DEFAULT_STOCK_OUT_NOTE}
                        className={`${inputClass} mt-1 text-sm`}
                      />
                    </label>
                    <button
                      type="button"
                      disabled={Boolean(busyKey) || !noteDirty}
                      onClick={() => saveNote(row)}
                      className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-brand/25 bg-white px-4 text-xs font-semibold text-brand transition hover:bg-cream disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
                    >
                      <Save size={14} /> Save message
                    </button>
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`animate-snackbar-in fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-[85] flex max-w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-xl ${
            toast.tone === 'error' ? 'bg-red-700' : 'bg-brand'
          }`}
        >
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  )
}
