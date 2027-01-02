import { useMemo, useState } from 'react'
import { Plus, X } from 'lucide-react'
import useAsync from '../shared/hooks/useAsync'
import {
  getFrameProducts,
  getGiftCards,
  getMiniMagazines,
  getOccasions,
  getPolaroidProducts,
  getProducts,
  getSongBooks,
  getWishCards,
  sizesApi,
} from '../shared/services/contentService'
import { SIZES } from '../pages/magazine-detail/data'
import { photoStripPricing, polaroidPricing, validPacks } from '../pages/polaroids/packs'
import { parseOptions } from '../shared/utils/options'
import { borderColorsForFrameSize, findFrameBorderColor, parseFrameBorderColors } from '../shared/utils/frameSizeMapping'
import { formatPrice } from '../shared/utils/format'
import { inputClass } from './classes'

const PRODUCT_TYPES = [
  { id: 'frame', label: 'Frame', line: { kind: 'frame', id: 'frame' } },
  { id: 'photo-strip', label: 'Photo Strip', line: { kind: 'product', id: 'photo-strip' } },
  { id: 'polaroids', label: 'Polaroids', line: { kind: 'polaroids', id: 'polaroids' } },
  { id: 'magazine', label: 'Magazine', line: { kind: 'magazine', id: 'custom-magazine' } },
  { id: 'song-book', label: 'Song Book', line: { kind: 'song-book', id: 'song-book' } },
  { id: 'mini-magazine', label: 'Mini Pocket Magazine', line: { kind: 'mini-magazine', id: 'mini-magazine' } },
  { id: 'gift-card', label: 'Gift Card', line: { kind: 'gift-card', id: 'gift-card' } },
  { id: 'wish-card', label: 'Wish Card', line: { kind: 'wish-card', id: 'wish-card' } },
  { id: 'sticker', label: 'Sticker', line: { kind: 'product', id: 'sticker' } },
  { id: 'other', label: 'Other', line: { kind: 'product', id: 'other' } },
]

const OFFER_TYPES = ['polaroids', 'photo-strip']
const WRAPPING_FEE = 30

const initialDraft = (type = 'frame') => ({
  type,
  name: '',
  optionId: '',
  customFrameSize: '',
  frameBorderColorId: '',
  productId: '',
  format: 'A4',
  pages: '8',
  customPages: '',
  occasionId: '',
  wrapping: false,
  cardSize: 'a4',
  songPages: '12',
  details: '',
  qty: type === 'polaroids' ? '9' : '1',
  price: '',
})

export default function OrderItemAddPanel({ onAdd, onCancel }) {
  const products = useAsync(getProducts).data ?? []
  const frameCatalogProducts = useAsync(getFrameProducts).data ?? []
  const polaroidProducts = useAsync(getPolaroidProducts).data ?? []
  const sizesQuery = useAsync(sizesApi.list)
  const occasions = useAsync(getOccasions).data ?? []
  const miniMagazines = useAsync(getMiniMagazines).data ?? []
  const songBooks = useAsync(getSongBooks).data ?? []
  const giftCards = useAsync(getGiftCards).data ?? []
  const wishCards = useAsync(getWishCards).data ?? []

  const magazineSizes = useMemo(
    () => (sizesQuery.data?.length ? sizesQuery.data : SIZES),
    [sizesQuery.data],
  )
  const frameProduct = products.find((p) => p.id === 'frame')
  const frameOptions = useMemo(() => {
    const parsed = parseOptions(frameProduct?.options)
    if (parsed.length) return parsed
    return frameCatalogProducts
      .filter((f) => Number(f.price) > 0)
      .map((f) => ({ id: f.id, label: f.title || f.size || 'Frame', price: Number(f.price) }))
  }, [frameProduct?.options, frameCatalogProducts])
  const allFrameBorderColors = useMemo(
    () => parseFrameBorderColors(frameCatalogProducts.filter((f) => f.status !== 'Inactive').flatMap((f) => (Array.isArray(f.borderColors) ? f.borderColors : []))),
    [frameCatalogProducts],
  )
  const photoStripProduct = products.find((p) => p.id === 'photo-strip')
  const stickerProduct = products.find((p) => p.id === 'sticker')
  const stickerOptions = useMemo(() => parseOptions(stickerProduct?.options), [stickerProduct?.options])

  const [draft, setDraft] = useState(() => initialDraft('frame'))
  const [formError, setFormError] = useState('')

  const sizesForFormat = (format) => magazineSizes
    .filter((size) => String(size.format || '').toUpperCase() === format && Number(size.pages) > 0)
    .sort((a, b) => Number(a.pages) - Number(b.pages))

  const defaultPagesForFormat = (format) => {
    const options = sizesForFormat(format)
    const preferred = format === 'A4'
      ? options.find((s) => Number(s.pages) === 8 && Number(s.price) > 0)
      : options.find((s) => Number(s.pages) === 4 && Number(s.price) > 0)
    const firstPriced = options.find((s) => Number(s.price) > 0)
    return String(preferred?.pages ?? firstPriced?.pages ?? options[0]?.pages ?? (format === 'A5' ? 4 : 8))
  }

  const update = (field, value) => {
    setFormError('')
    setDraft((current) => {
      if (field === 'type') {
        const fresh = initialDraft(value)
        if (value === 'polaroids') {
          fresh.qty = String(Math.max(1, Number(polaroidProducts[0]?.minQuantity) || 9))
        }
        if (value === 'magazine') {
          fresh.pages = defaultPagesForFormat('A4')
        }
        return fresh
      }
      const next = { ...current, [field]: value }
      if (field === 'format') {
        const format = value === 'A5' ? 'A5' : 'A4'
        next.format = format
        if (next.pages !== 'custom') {
          const formatOptions = sizesForFormat(format)
          const hasPriced = formatOptions.some((size) => Number(size.price) > 0)
          const keeps = formatOptions.some((size) => String(size.pages) === String(next.pages) && (!hasPriced || Number(size.price) > 0))
          if (!keeps) next.pages = defaultPagesForFormat(format)
        }
      }
      if (field === 'pages' && value !== 'custom') next.customPages = ''
      if (field === 'optionId' && current.type === 'frame') {
        const nextColors = value === 'custom'
          ? allFrameBorderColors
          : borderColorsForFrameSize(frameCatalogProducts, value, frameOptions)
        if (!findFrameBorderColor(nextColors, next.frameBorderColorId)) next.frameBorderColorId = ''
      }
      return next
    })
  }

  const resolvedPages = draft.pages === 'custom' ? Number(draft.customPages) : Number(draft.pages)
  const validPages = Number.isInteger(resolvedPages) && resolvedPages > 0 ? resolvedPages : 0
  const format = draft.format === 'A5' ? 'A5' : 'A4'
  const formatOptions = draft.type === 'magazine' ? sizesForFormat(format) : []
  const qty = Math.max(1, Math.floor(Number(draft.qty) || 1))
  const hasCustomPrice = draft.price !== '' && Number(draft.price) >= 0

  // Resolve automatic website price & catalog metadata for every product type.
  const pricingInfo = useMemo(() => {
    if (draft.type === 'frame') {
      const selectedOption = draft.optionId === 'custom' ? null : (frameOptions.find((o) => o.id === draft.optionId) ?? frameOptions[0] ?? null)
      const websiteUnit = Number(selectedOption?.price) || 0
      const unitPrice = hasCustomPrice ? Number(draft.price) : websiteUnit
      return { websiteUnit, unitPrice, total: unitPrice * qty, auto: !hasCustomPrice && websiteUnit > 0, option: selectedOption }
    }
    if (draft.type === 'photo-strip') {
      const unit = Number(photoStripProduct?.unitPrice) || 0
      const product = unit > 0
        ? { id: 'photo-strip', name: photoStripProduct?.name || 'Photo Strip', unitPrice: unit, minQuantity: 0, packs: validPacks(photoStripProduct) }
        : null
      if (product && !hasCustomPrice) {
        const calc = photoStripPricing(product, qty)
        return { websiteUnit: unit, unitPrice: calc.total, total: calc.total, auto: true, product, calc }
      }
      const customTotal = (Number(draft.price) || 0) * qty
      return { websiteUnit: unit, unitPrice: customTotal, total: customTotal, auto: false, product, calc: null }
    }
    if (draft.type === 'polaroids') {
      const item = polaroidProducts.find((row) => row.id === draft.productId) ?? polaroidProducts[0] ?? null
      const product = item
        ? { id: item.id, name: item.title || item.name || 'Polaroids', unitPrice: Number(item.unitPrice) || 0, minQuantity: Number(item.minQuantity) || 0, packs: validPacks(item) }
        : null
      if (product && product.unitPrice > 0 && !hasCustomPrice) {
        const calc = polaroidPricing(product, qty)
        return { websiteUnit: product.unitPrice, unitPrice: calc.total, total: calc.total, auto: true, product, calc }
      }
      const customTotal = (Number(draft.price) || 0) * qty
      return { websiteUnit: product?.unitPrice || 0, unitPrice: customTotal, total: customTotal, auto: false, product, calc: null }
    }
    if (draft.type === 'magazine') {
      const size = draft.pages === 'custom' ? null : formatOptions.find((s) => Number(s.pages) === validPages) ?? null
      const base = Number(size?.price) || 0
      const websiteUnit = base > 0 ? base + (draft.wrapping ? WRAPPING_FEE : 0) : 0
      const unitPrice = hasCustomPrice ? Number(draft.price) : websiteUnit
      return { websiteUnit, websiteBase: base, unitPrice, total: unitPrice * qty, auto: !hasCustomPrice && websiteUnit > 0, size }
    }
    if (draft.type === 'song-book') {
      const book = songBooks[0] ?? null
      const websiteUnit = draft.songPages === '16' ? (Number(book?.price16) || Number(book?.price12) || 0) : (Number(book?.price12) || 0)
      const unitPrice = hasCustomPrice ? Number(draft.price) : websiteUnit
      return { websiteUnit, unitPrice, total: unitPrice * qty, auto: !hasCustomPrice && websiteUnit > 0, book }
    }
    if (draft.type === 'mini-magazine') {
      const mini = miniMagazines[0] ?? null
      const websiteUnit = Number(mini?.price) || 0
      const unitPrice = hasCustomPrice ? Number(draft.price) : websiteUnit
      return { websiteUnit, unitPrice, total: unitPrice * qty, auto: !hasCustomPrice && websiteUnit > 0, mini }
    }
    if (draft.type === 'gift-card' || draft.type === 'wish-card') {
      const card = (draft.type === 'gift-card' ? giftCards : wishCards)[0] ?? null
      const websiteUnit = draft.cardSize === 'a3' ? (Number(card?.priceA3) || 0) : (Number(card?.priceA4) || 0)
      const unitPrice = hasCustomPrice ? Number(draft.price) : websiteUnit
      return { websiteUnit, unitPrice, total: unitPrice * qty, auto: !hasCustomPrice && websiteUnit > 0, card }
    }
    if (draft.type === 'sticker') {
      const selectedOption = stickerOptions.find((o) => o.id === draft.optionId) ?? stickerOptions[0] ?? null
      const websiteUnit = Number(selectedOption?.price ?? stickerProduct?.unitPrice) || 0
      const unitPrice = hasCustomPrice ? Number(draft.price) : websiteUnit
      return { websiteUnit, unitPrice, total: unitPrice * qty, auto: !hasCustomPrice && websiteUnit > 0, option: selectedOption }
    }
    const unitPrice = Number(draft.price) || 0
    return { websiteUnit: 0, unitPrice, total: unitPrice * qty, auto: false }
  }, [
    draft,
    qty,
    hasCustomPrice,
    frameOptions,
    photoStripProduct,
    polaroidProducts,
    formatOptions,
    validPages,
    songBooks,
    miniMagazines,
    giftCards,
    wishCards,
    stickerOptions,
    stickerProduct,
  ])

  const frameBorderColors = useMemo(() => {
    if (draft.type !== 'frame') return []
    if (draft.optionId === 'custom' || !frameOptions.length) return allFrameBorderColors
    const optionId = pricingInfo.option?.id || ''
    return borderColorsForFrameSize(frameCatalogProducts, optionId, frameOptions)
  }, [draft.type, draft.optionId, frameOptions, pricingInfo.option?.id, frameCatalogProducts, allFrameBorderColors])

  const handleAdd = () => {
    setFormError('')
    if (draft.type === 'magazine' && validPages <= 0) {
      setFormError('Select or enter the number of pages for this Magazine.')
      return
    }
    if (!(pricingInfo.total > 0)) {
      setFormError('Enter a valid price greater than ৳0.')
      return
    }

    const typeMeta = PRODUCT_TYPES.find((row) => row.id === draft.type) ?? PRODUCT_TYPES.at(-1)
    const note = draft.details.trim()
    let item

    if (draft.type === 'magazine') {
      const occasion = occasions.find((entry) => entry.id === draft.occasionId)
      const occasionValue = occasion ? `${occasion.emoji ? `${occasion.emoji} ` : ''}${occasion.label}` : ''
      const details = [
        ...(occasionValue ? [{ label: 'Occasion', value: occasionValue }] : []),
        ...(draft.wrapping ? [{ label: 'Wrapping', value: 'Yes' }] : []),
      ]
      item = {
        ...typeMeta.line,
        optionId: pricingInfo.size?.id || `${format}-${validPages}`.toLowerCase(),
        name: draft.name.trim() || (occasion ? `${occasion.label} Magazine` : 'Magazine'),
        optionLabel: `${format} · ${validPages} Pages`,
        meta: { format, pages: validPages, ...(draft.wrapping ? { wrapping: true } : {}) },
        ...(details.length ? { details } : {}),
        ...(note ? { note } : {}),
        qty,
        price: pricingInfo.unitPrice,
      }
    } else if (OFFER_TYPES.includes(draft.type)) {
      const unitLabel = draft.type === 'photo-strip' ? 'strip' : 'piece'
      const rate = pricingInfo.auto
        ? (pricingInfo.calc?.breakdown || (pricingInfo.calc?.applied ? `offer: ${pricingInfo.calc.applied.pieces}+ ${unitLabel}s` : `৳${pricingInfo.product.unitPrice} each`))
        : `৳${Number(draft.price) || 0} each (custom price)`
      const optionLabel = [`${qty} ${unitLabel}${qty === 1 ? '' : 's'} · ${rate}`, note].filter(Boolean).join(' · ')
      item = {
        ...typeMeta.line,
        ...(draft.type === 'polaroids' && pricingInfo.product ? { productId: pricingInfo.product.id } : {}),
        name: draft.name.trim() || pricingInfo.product?.name || typeMeta.label,
        optionLabel,
        pieces: qty,
        qty: 1,
        price: pricingInfo.total,
      }
    } else if (draft.type === 'frame') {
      const frameSize = draft.optionId === 'custom' || !frameOptions.length
        ? draft.customFrameSize.trim()
        : (pricingInfo.option?.label || '').trim()
      if (!frameSize) {
        setFormError('Select or enter a frame size.')
        return
      }
      const borderColor = findFrameBorderColor(frameBorderColors, draft.frameBorderColorId)
      const optionLabel = [frameSize, borderColor ? `${borderColor.name} border` : '', note].filter(Boolean).join(' · ')
      item = {
        ...typeMeta.line,
        optionId: pricingInfo.option?.id || frameSize,
        name: draft.name.trim() || frameProduct?.name || 'Frame',
        optionLabel,
        meta: {
          ...(pricingInfo.option?.id ? { frameSizeId: pricingInfo.option.id } : {}),
          frameSize,
          ...(borderColor ? { borderColor: borderColor.name, borderColorId: borderColor.id, borderColorHex: borderColor.hex } : {}),
        },
        details: [
          { label: 'Frame size', value: frameSize },
          ...(borderColor ? [{ label: 'Border color', value: borderColor.name }] : []),
        ],
        ...(note ? { note } : {}),
        qty,
        price: pricingInfo.unitPrice,
      }
    } else if (draft.type === 'song-book') {
      const pages = draft.songPages === '16' ? 16 : 12
      item = {
        ...typeMeta.line,
        name: draft.name.trim() || pricingInfo.book?.title || 'Song Book',
        optionLabel: [`${pages} Pages`, note].filter(Boolean).join(' · '),
        meta: { pages },
        qty,
        price: pricingInfo.unitPrice,
      }
    } else if (draft.type === 'gift-card' || draft.type === 'wish-card') {
      const sizeLabel = draft.cardSize === 'a3' ? 'A3' : 'A4'
      item = {
        ...typeMeta.line,
        optionId: `${draft.type}-${draft.cardSize}`,
        name: draft.name.trim() || pricingInfo.card?.title || typeMeta.label,
        optionLabel: [sizeLabel, note].filter(Boolean).join(' · '),
        meta: { size: draft.cardSize },
        qty,
        price: pricingInfo.unitPrice,
      }
    } else {
      const optionLabel = [pricingInfo.option?.label, note].filter(Boolean).join(' · ')
      item = {
        ...typeMeta.line,
        name: draft.name.trim() || (draft.type === 'mini-magazine' ? pricingInfo.mini?.title : '') || typeMeta.label,
        optionLabel,
        qty,
        price: pricingInfo.unitPrice,
      }
    }

    onAdd(item)
  }

  const isOffer = OFFER_TYPES.includes(draft.type)

  return (
    <div
      className="rounded-xl border border-brand/25 bg-[#FFFAF8] p-4 shadow-xs"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
          e.preventDefault()
          handleAdd()
        }
      }}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.08em] text-brand">Add product to order</p>
          <p className="text-[11px] text-ink/55">Website prices & combo offers apply automatically unless you set a custom price.</p>
        </div>
        <button type="button" aria-label="Close add product panel" onClick={onCancel} className="grid size-8 shrink-0 place-items-center rounded-lg text-ink/60 hover:bg-sand/70">
          <X size={16} />
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-medium text-ink/75">
          Product type
          <select aria-label="New product type" className={`${inputClass} mt-1`} value={draft.type} onChange={(e) => update('type', e.target.value)}>
            {PRODUCT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>

        <label className="block text-xs font-medium text-ink/75">
          Product name (optional)
          <input className={`${inputClass} mt-1`} value={draft.name} onChange={(e) => update('name', e.target.value)} placeholder="Auto-filled if left blank" />
        </label>

        {draft.type === 'frame' && (
          <>
            <label className="block text-xs font-medium text-ink/75 sm:col-span-2">
              Frame size *
              <select
                aria-label="Frame size"
                className={`${inputClass} mt-1`}
                value={draft.optionId === 'custom' || !frameOptions.length ? 'custom' : (pricingInfo.option?.id || '')}
                onChange={(e) => update('optionId', e.target.value)}
              >
                {frameOptions.map((opt) => <option key={opt.id} value={opt.id}>{opt.label} · {formatPrice(opt.price)}</option>)}
                <option value="custom">Custom size…</option>
              </select>
            </label>
            {(draft.optionId === 'custom' || !frameOptions.length) && (
              <label className="block text-xs font-medium text-ink/75 sm:col-span-2">
                Custom frame size *
                <input
                  className={`${inputClass} mt-1`}
                  value={draft.customFrameSize}
                  onChange={(e) => update('customFrameSize', e.target.value)}
                  placeholder="e.g. 8×10 inch"
                />
              </label>
            )}
            {frameBorderColors.length > 0 && (
              <label className="block text-xs font-medium text-ink/75 sm:col-span-2">
                Border color (optional)
                <select
                  aria-label="Frame border color"
                  className={`${inputClass} mt-1`}
                  value={draft.frameBorderColorId}
                  onChange={(e) => update('frameBorderColorId', e.target.value)}
                >
                  <option value="">Not specified</option>
                  {frameBorderColors.map((color) => <option key={color.id} value={color.id}>{color.name}</option>)}
                </select>
              </label>
            )}
          </>
        )}

        {draft.type === 'sticker' && stickerOptions.length > 0 && (
          <label className="block text-xs font-medium text-ink/75 sm:col-span-2">
            Sticker option
            <select aria-label="Sticker option" className={`${inputClass} mt-1`} value={pricingInfo.option?.id || ''} onChange={(e) => update('optionId', e.target.value)}>
              {stickerOptions.map((opt) => <option key={opt.id} value={opt.id}>{opt.label} · {formatPrice(opt.price)}</option>)}
            </select>
          </label>
        )}

        {draft.type === 'polaroids' && polaroidProducts.length > 1 && (
          <label className="block text-xs font-medium text-ink/75 sm:col-span-2">
            Polaroid type
            <select className={`${inputClass} mt-1`} value={pricingInfo.product?.id || ''} onChange={(e) => update('productId', e.target.value)}>
              {polaroidProducts.map((p) => <option key={p.id} value={p.id}>{p.title || p.name} · ৳{p.unitPrice} each</option>)}
            </select>
          </label>
        )}

        {draft.type === 'magazine' && (
          <>
            <div>
              <span className="block text-xs font-medium text-ink/75">Magazine size *</span>
              <div className="mt-1 grid grid-cols-2 gap-2">
                {['A4', 'A5'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={format === opt}
                    onClick={() => update('format', opt)}
                    className={`min-h-[40px] rounded-lg border px-3 text-sm font-semibold transition ${format === opt ? 'border-brand bg-brand text-white' : 'border-sand bg-white text-ink hover:bg-cream'}`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
            <label className="block text-xs font-medium text-ink/75">
              Pages *
              <select aria-label="New magazine pages" className={`${inputClass} mt-1`} value={draft.pages} onChange={(e) => update('pages', e.target.value)}>
                {formatOptions.map((size) => (
                  <option key={size.id} value={String(size.pages)}>
                    {size.pages} Pages{Number(size.price) > 0 ? ` · ${formatPrice(size.price)}` : ''}
                  </option>
                ))}
                <option value="custom">Custom pages…</option>
              </select>
            </label>
            {draft.pages === 'custom' && (
              <label className="block text-xs font-medium text-ink/75">
                Custom page count *
                <input type="number" min="2" step="1" className={`${inputClass} mt-1`} value={draft.customPages} onChange={(e) => update('customPages', e.target.value)} placeholder="e.g. 16" />
              </label>
            )}
            <label className="block text-xs font-medium text-ink/75">
              Occasion (optional)
              <select aria-label="New magazine occasion" className={`${inputClass} mt-1`} value={draft.occasionId} onChange={(e) => update('occasionId', e.target.value)}>
                <option value="">Personal / Not specified</option>
                {occasions.map((o) => <option key={o.id} value={o.id}>{o.emoji ? `${o.emoji} ` : ''}{o.label}</option>)}
              </select>
            </label>
            <div className="flex items-end">
              <label className="flex min-h-[40px] w-full cursor-pointer items-center gap-2 rounded-lg border border-sand bg-white px-3 text-xs font-medium">
                <input type="checkbox" checked={draft.wrapping} onChange={(e) => update('wrapping', e.target.checked)} className="size-4 accent-brand" />
                Gift wrapping (+৳{WRAPPING_FEE})
              </label>
            </div>
          </>
        )}

        {draft.type === 'song-book' && (
          <div className="sm:col-span-2">
            <span className="block text-xs font-medium text-ink/75">Song Book pages</span>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {['12', '16'].map((p) => (
                <button key={p} type="button" onClick={() => update('songPages', p)} className={`min-h-[40px] rounded-lg border px-3 text-sm font-semibold ${draft.songPages === p ? 'border-brand bg-brand text-white' : 'border-sand bg-white text-ink'}`}>
                  {p} Pages
                </button>
              ))}
            </div>
          </div>
        )}

        {(draft.type === 'gift-card' || draft.type === 'wish-card') && (
          <div className="sm:col-span-2">
            <span className="block text-xs font-medium text-ink/75">Card size</span>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {[['a4', 'A4'], ['a3', 'A3']].map(([id, label]) => (
                <button key={id} type="button" onClick={() => update('cardSize', id)} className={`min-h-[40px] rounded-lg border px-3 text-sm font-semibold ${draft.cardSize === id ? 'border-brand bg-brand text-white' : 'border-sand bg-white text-ink'}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        <label className="block text-xs font-medium text-ink/75">
          {draft.type === 'photo-strip' ? 'Strips' : draft.type === 'polaroids' ? 'Pieces' : 'Quantity'}
          <input aria-label="New product quantity" type="number" min="1" step="1" className={`${inputClass} mt-1`} value={draft.qty} onChange={(e) => update('qty', e.target.value)} />
        </label>

        <label className="block text-xs font-medium text-ink/75">
          {pricingInfo.websiteUnit > 0 ? 'Custom price each (৳)' : 'Price each (৳) *'}
          <input
            aria-label="New product price"
            type="number"
            min="0"
            step="1"
            className={`${inputClass} mt-1`}
            value={draft.price}
            placeholder={pricingInfo.websiteUnit > 0 ? String(pricingInfo.websiteUnit) : '0'}
            onChange={(e) => update('price', e.target.value)}
          />
          {pricingInfo.websiteUnit > 0 && (
            <span className="mt-1 block text-[11px] font-normal text-ink/50">
              Leave blank for website price ({formatPrice(pricingInfo.websiteUnit)}{isOffer ? ' / pc + combo' : ''}).
            </span>
          )}
        </label>

        <label className="block text-xs font-medium text-ink/75 sm:col-span-2">
          Details / note (optional)
          <input className={`${inputClass} mt-1`} value={draft.details} onChange={(e) => update('details', e.target.value)} placeholder="e.g. Classic design, warm border, added on WhatsApp" />
        </label>
      </div>

      {isOffer && pricingInfo.product?.packs?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {pricingInfo.product.packs.map((pack) => (
            <button
              key={pack.id}
              type="button"
              onClick={() => update('qty', String(pack.pieces))}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${qty === pack.pieces ? 'border-brand bg-brand text-white' : 'border-brand/25 bg-white text-brand hover:bg-cream'}`}
            >
              {pack.pieces} {draft.type === 'photo-strip' ? 'strips' : 'pcs'} · {formatPrice(pack.price)}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3 py-2.5 text-xs border border-sand">
        <div className="min-w-0 text-ink/75">
          <span className="font-semibold text-ink">{formatPrice(pricingInfo.total)}</span>
          {pricingInfo.calc?.breakdown && <span className="ml-1.5 text-green-700">({pricingInfo.calc.breakdown})</span>}
          {!pricingInfo.calc?.breakdown && pricingInfo.calc?.applied && <span className="ml-1.5 text-green-700">({pricingInfo.calc.applied.pieces}+ offer)</span>}
          {draft.type === 'magazine' && validPages > 0 && <span className="ml-1.5 text-ink/60">· {format} · {validPages}p</span>}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onCancel} className="min-h-9 rounded-lg border border-sand bg-white px-3 text-xs font-medium text-ink hover:bg-cream">Cancel</button>
          <button type="button" onClick={handleAdd} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-xs font-semibold text-white hover:opacity-90">
            <Plus size={14} /> Add to order
          </button>
        </div>
      </div>

      {formError && <p role="alert" className="mt-2 text-xs text-red-700">{formError}</p>}
    </div>
  )
}
