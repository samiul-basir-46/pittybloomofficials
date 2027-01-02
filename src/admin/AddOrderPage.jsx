import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, ImagePlus, LoaderCircle, Plus, Trash2 } from 'lucide-react'
import useAsync from '../shared/hooks/useAsync'
import {
  getFrameProducts,
  getOccasions,
  getOrderSettings,
  getPolaroidProducts,
  getProducts,
  ordersApi,
  sizesApi,
} from '../shared/services/contentService'
import { SIZES } from '../pages/magazine-detail/data'
import { photoStripPricing, polaroidPricing, validPacks } from '../pages/polaroids/packs'
import { uploadCatalogImage } from '../shared/services/catalogImageStore'
import { compressImage } from '../shared/utils/compressImage'
import { deliveryFee, validBangladeshPhone, validWhatsAppPhone } from '../shared/utils/manualOrderRules'
import { findReturningCustomerInOrders, normalizePhoneKey } from '../shared/utils/customerAutofill'
import { parseOptions } from '../shared/utils/options'
import { borderColorsForFrameSize, findFrameBorderColor, parseFrameBorderColors } from '../shared/utils/frameSizeMapping'
import { formatPrice } from '../shared/utils/format'
import { formatFrameSummaryPart } from './orderSummary'
import { inputClass } from './classes'

// Orders that arrive by message (WhatsApp, Messenger, Instagram, phone) are typed in here by the team.
// `kind` / `id` decide which category tab, urgency rule and icon the order gets, same as website orders.
const PRODUCT_TYPES = [
  { id: 'magazine', label: 'Magazine', line: { kind: 'magazine', id: 'custom-magazine' } },
  { id: 'song-book', label: 'Song Book', line: { kind: 'song-book', id: 'song-book' } },
  { id: 'frame', label: 'Frame', line: { kind: 'frame', id: 'frame' } },
  { id: 'polaroids', label: 'Polaroids', line: { kind: 'polaroids', id: 'polaroids' } },
  { id: 'photo-strip', label: 'Photo Strip', line: { kind: 'product', id: 'photo-strip' } },
  { id: 'mini-magazine', label: 'Mini Pocket Magazine', line: { kind: 'mini-magazine', id: 'mini-magazine' } },
  { id: 'gift-card', label: 'Gift Card', line: { kind: 'gift-card', id: 'gift-card' } },
  { id: 'wish-card', label: 'Wish Card', line: { kind: 'wish-card', id: 'wish-card' } },
  { id: 'sticker', label: 'Sticker', line: { kind: 'product', id: 'sticker' } },
  { id: 'other', label: 'Other', line: { kind: 'product', id: 'other' } },
]
const CHANNELS = ['WhatsApp', 'Messenger', 'Instagram', 'Phone call', 'Other']
// Product types priced like the website: per-piece rate with quantity offers (e.g. 30+ or 50+ pieces).
const OFFER_TYPES = ['polaroids', 'photo-strip']
const MAGAZINE_FORMATS = ['A4', 'A5']
const WRAPPING_FEE = 30

const newLine = () => ({
  key: Math.random().toString(36).slice(2),
  type: 'magazine',
  productId: '',
  frameSizeId: '',
  customFrameSize: '',
  frameBorderColorId: '',
  format: 'A4',
  pages: '8',
  customPages: '',
  occasionId: '',
  wrapping: false,
  name: '',
  details: '',
  qty: '1',
  price: '',
})
const labelArea = (area) => (area === 'inside' ? 'Inside Dhaka' : 'Outside Dhaka')
const Field = ({ label, required, children, hint }) => (
  <label className="block text-sm font-medium">
    {label}
    {required && <span className="text-brand"> *</span>}
    <div className="mt-1">{children}</div>
    {hint && <span className="mt-1 block text-xs font-normal text-ink/50">{hint}</span>}
  </label>
)

const resolvedMagazinePages = (line) => {
  const raw = line.pages === 'custom' ? Number(line.customPages) : Number(line.pages)
  return Number.isInteger(raw) && raw > 0 ? raw : 0
}

export default function AddOrderPage() {
  const navigate = useNavigate()
  const settings = useAsync(getOrderSettings).data ?? {}
  const polaroidProducts = useAsync(getPolaroidProducts).data ?? []
  const catalog = useAsync(getProducts).data ?? []
  const frameCatalogProducts = useAsync(getFrameProducts).data ?? []
  const sizesQuery = useAsync(sizesApi.list)
  const occasions = useAsync(getOccasions).data ?? []
  const existingOrders = useAsync(() => (ordersApi.list ? ordersApi.list().catch(() => []) : Promise.resolve([]))).data ?? []
  const magazineSizes = useMemo(
    () => (sizesQuery.data?.length ? sizesQuery.data : SIZES),
    [sizesQuery.data],
  )
  const frameProduct = catalog.find((row) => row.id === 'frame')
  const frameOptions = useMemo(() => {
    const parsed = parseOptions(frameProduct?.options)
    if (parsed.length) return parsed
    return frameCatalogProducts
      .filter((frame) => Number(frame.price) > 0)
      .map((frame) => ({ id: frame.id, label: frame.title || frame.size || 'Frame', price: Number(frame.price), tag: frame.tag || '' }))
  }, [frameProduct?.options, frameCatalogProducts])
  const allFrameBorderColors = useMemo(
    () => parseFrameBorderColors(frameCatalogProducts.filter((frame) => frame.status !== 'Inactive').flatMap((frame) => (Array.isArray(frame.borderColors) ? frame.borderColors : []))),
    [frameCatalogProducts],
  )
  const borderColorsForLine = (line) => {
    if (line.type !== 'frame') return []
    const option = matchedFrameOption(line)
    if (!option || line.frameSizeId === 'custom') return allFrameBorderColors
    const matched = borderColorsForFrameSize(frameCatalogProducts, option.id, frameOptions)
    return matched.length ? matched : []
  }

  const [channel, setChannel] = useState('WhatsApp')
  const [customer, setCustomer] = useState({ name: '', phone: '', whatsapp: '', instagram: '', address: '', city: '', area: 'inside', date: '', note: '' })
  const [autofillNotice, setAutofillNotice] = useState(null)
  const lastAutofilledKeyRef = useRef('')
  const [lines, setLines] = useState([newLine()])
  const [charge, setCharge] = useState('')
  const [shots, setShots] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [errorField, setErrorField] = useState('')
  const busyRef = useRef(false)
  const mountedRef = useRef(true)
  const fieldRefs = useRef({})
  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  const clearError = () => {
    setError((current) => (current ? '' : current))
    setErrorField((current) => (current ? '' : current))
  }

  const failValidation = (message, field = '') => {
    setError(message)
    setErrorField(field)
    if (field) {
      const target = fieldRefs.current[field]
      if (target) {
        target.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
        target.focus?.({ preventScroll: true })
      }
    }
  }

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

  const matchedMagazineSize = (line) => {
    if (line.type !== 'magazine' || line.pages === 'custom') return null
    const format = line.format === 'A5' ? 'A5' : 'A4'
    const pages = resolvedMagazinePages(line)
    if (!pages) return null
    return sizesForFormat(format).find((size) => Number(size.pages) === pages) ?? null
  }

  const matchedFrameOption = (line) => {
    if (line.type !== 'frame' || line.frameSizeId === 'custom') return null
    if (!frameOptions.length) return null
    return frameOptions.find((option) => option.id === line.frameSizeId) ?? frameOptions[0] ?? null
  }

  const resolvedFrameSize = (line) => {
    if (line.type !== 'frame') return ''
    if (line.frameSizeId === 'custom' || !frameOptions.length) return line.customFrameSize.trim()
    return matchedFrameOption(line)?.label?.trim() || ''
  }

  const matchedCustomer = useMemo(() => {
    const byDelivery = findReturningCustomerInOrders(existingOrders, customer.phone)
    if (byDelivery) return { match: byDelivery, key: normalizePhoneKey(customer.phone) }
    const byWa = findReturningCustomerInOrders(existingOrders, customer.whatsapp)
    if (byWa) return { match: byWa, key: normalizePhoneKey(customer.whatsapp) }
    return null
  }, [existingOrders, customer.phone, customer.whatsapp])

  const applyCustomerMatch = (match, { overwrite = false } = {}) => {
    if (!match) return
    const savedWa = match.whatsapp && normalizePhoneKey(match.whatsapp) !== normalizePhoneKey(match.deliveryPhone)
      ? match.whatsapp
      : ''
    setCustomer((current) => ({
      ...current,
      name: overwrite ? (match.name || current.name) : (current.name || match.name || ''),
      phone: overwrite ? (match.deliveryPhone || current.phone) : (current.phone || match.deliveryPhone || ''),
      whatsapp: overwrite ? savedWa : (current.whatsapp || savedWa),
      instagram: overwrite ? (match.instagram || '') : (current.instagram || match.instagram || ''),
      address: overwrite ? (match.address || current.address) : (current.address || match.address || ''),
      city: overwrite ? (match.city || '') : (current.city || match.city || ''),
      area: match.area ? (overwrite || !current.address.trim() ? match.area : current.area) : current.area,
    }))
    setAutofillNotice(match)
    clearError()
  }

  useEffect(() => {
    if (!matchedCustomer) {
      if (!customer.phone.trim() && !customer.whatsapp.trim()) {
        lastAutofilledKeyRef.current = ''
        setAutofillNotice(null)
      }
      return
    }
    if (lastAutofilledKeyRef.current === matchedCustomer.key) return
    lastAutofilledKeyRef.current = matchedCustomer.key
    applyCustomerMatch(matchedCustomer.match, { overwrite: false })
  }, [matchedCustomer])

  const clearAutofilledDelivery = () => {
    setCustomer((current) => ({
      ...current,
      name: '',
      instagram: '',
      address: '',
      city: '',
      area: 'inside',
    }))
    setAutofillNotice(null)
    clearError()
  }

  const setC = (key) => (event) => {
    const value = event.target.value
    clearError()
    setCustomer((current) => ({ ...current, [key]: value }))
  }
  const setLine = (key, field, value) => {
    clearError()
    setLines((list) => list.map((line) => {
    if (line.key !== key) return line
    const next = { ...line, [field]: value }
    // Start Polaroids at the minimum order so the website price shows straight away.
    if (field === 'type' && value === 'polaroids' && Number(line.qty) <= 1) {
      next.qty = String(Math.max(1, Number(polaroidProducts[0]?.minQuantity) || 9))
    }
    if (field === 'type' && value === 'frame') {
      if (!next.frameSizeId) {
        next.frameSizeId = frameOptions[0]?.id || 'custom'
      }
    }
    if (field === 'frameSizeId' && value !== 'custom') {
      next.customFrameSize = ''
    }
    if (field === 'frameSizeId') {
      const nextColors = value === 'custom'
        ? allFrameBorderColors
        : borderColorsForFrameSize(frameCatalogProducts, value, frameOptions)
      if (!findFrameBorderColor(nextColors, next.frameBorderColorId)) next.frameBorderColorId = ''
    }
    if (field === 'type' && value === 'magazine') {
      const format = next.format === 'A5' ? 'A5' : 'A4'
      next.format = format
      if (!next.pages) next.pages = defaultPagesForFormat(format)
    }
    if (field === 'format') {
      const format = value === 'A5' ? 'A5' : 'A4'
      next.format = format
      if (next.pages !== 'custom') {
        const formatOptions = sizesForFormat(format)
        const hasPriced = formatOptions.some((size) => Number(size.price) > 0)
        const keepsCurrent = formatOptions.some((size) => (
          String(size.pages) === String(next.pages) && (!hasPriced || Number(size.price) > 0)
        ))
        if (!keepsCurrent) next.pages = defaultPagesForFormat(format)
      }
    }
    if (field === 'pages' && value !== 'custom') {
      next.customPages = ''
    }
    return next
  }))
  }

  // The catalog product (with its unit price and offer packs) behind an offer-priced line.
  const offerProduct = (line) => {
    if (line.type === 'polaroids') {
      const item = polaroidProducts.find((row) => row.id === line.productId) ?? polaroidProducts[0]
      return item ? { id: item.id, name: item.title || item.name || 'Polaroids', unitPrice: Number(item.unitPrice) || 0, minQuantity: Number(item.minQuantity) || 0, packs: validPacks(item) } : null
    }
    if (line.type === 'photo-strip') {
      const item = catalog.find((row) => row.id === 'photo-strip')
      return item && Number(item.unitPrice) > 0 ? { id: item.id, name: item.name || 'Photo Strip', unitPrice: Number(item.unitPrice), minQuantity: 0, packs: validPacks(item) } : null
    }
    return null
  }

  // Line price: website price (offer packs or Magazine size table) unless the team typed a custom price.
  const linePrice = (line) => {
    const qty = Math.max(1, Math.floor(Number(line.qty) || 1))
    const custom = line.price !== '' && Number(line.price) >= 0

    if (line.type === 'magazine') {
      const size = matchedMagazineSize(line)
      const websiteBase = Number(size?.price) || 0
      const websiteUnit = websiteBase > 0 ? websiteBase + (line.wrapping ? WRAPPING_FEE : 0) : 0
      if (websiteUnit > 0 && !custom) {
        return { qty, size, websiteBase, websiteUnit, unitPrice: websiteUnit, auto: true, total: websiteUnit * qty }
      }
      const unitPrice = Number(line.price) || 0
      return { qty, size, websiteBase, websiteUnit, unitPrice, auto: false, total: unitPrice * qty }
    }

    if (line.type === 'frame') {
      const option = matchedFrameOption(line)
      const websiteUnit = Number(option?.price) || 0
      if (websiteUnit > 0 && !custom) {
        return { qty, option, websiteUnit, unitPrice: websiteUnit, auto: true, total: websiteUnit * qty }
      }
      const unitPrice = Number(line.price) || 0
      return { qty, option, websiteUnit, unitPrice, auto: false, total: unitPrice * qty }
    }

    const product = OFFER_TYPES.includes(line.type) ? offerProduct(line) : null
    if (product && !custom) {
      const pricing = line.type === 'photo-strip' ? photoStripPricing(product, qty) : polaroidPricing(product, qty)
      return { qty, product, pricing, unitPrice: pricing.total, auto: true, total: pricing.total }
    }
    const unitPrice = Number(line.price) || 0
    return { qty, product, pricing: null, unitPrice, auto: false, total: unitPrice * qty }
  }

  const subtotal = lines.reduce((sum, line) => sum + linePrice(line).total, 0)
  const defaultCharge = deliveryFee(customer.area, settings)
  const deliveryCharge = charge === '' ? Number(defaultCharge) || 0 : Math.max(0, Number(charge) || 0)
  const total = subtotal + deliveryCharge

  const addShots = async (event) => {
    const picked = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (picked.length) clearError()
    for (const file of picked) {
      const key = Math.random().toString(36).slice(2)
      setShots((list) => [...list, { key, name: file.name, dataUrl: '', pending: true }])
      try {
        const dataUrl = await compressImage(file, 2000, 0.9)
        if (!mountedRef.current) return
        setShots((list) => list.map((shot) => shot.key === key ? { ...shot, dataUrl, pending: false } : shot))
      } catch {
        if (!mountedRef.current) return
        setShots((list) => list.filter((shot) => shot.key !== key))
        setError(`Could not read ${file.name}.`)
      }
    }
  }

  const save = async () => {
    if (busyRef.current) return
    clearError()
    if (!customer.name.trim()) return failValidation('Enter the customer name.', 'name')
    const deliveryPhone = customer.phone.trim()
    const whatsappInput = customer.whatsapp.trim()
    if (!validBangladeshPhone(deliveryPhone)) return failValidation('Enter a valid order / delivery phone number (01XXXXXXXXX).', 'phone')
    if (whatsappInput && !validWhatsAppPhone(whatsappInput)) return failValidation('Enter a valid WhatsApp number (any country) or leave it blank if same.', 'whatsapp')
    const filled = lines.filter((line) => line.type === 'magazine' || line.type === 'frame' || line.name.trim() || line.details.trim() || line.price || OFFER_TYPES.includes(line.type))
    if (!filled.length) return failValidation('Add at least one product.')
    if (filled.some((line) => line.type === 'magazine' && resolvedMagazinePages(line) <= 0)) {
      return failValidation('Select or enter the number of pages for every Magazine.')
    }
    if (filled.some((line) => line.type === 'frame' && !resolvedFrameSize(line))) {
      return failValidation('Select or enter a frame size for every Frame.')
    }
    if (filled.some((line) => !(linePrice(line).total > 0))) return failValidation('Enter a price for every product.')
    if (shots.some((shot) => shot.pending)) return failValidation('Wait for the screenshots to finish loading.')
    busyRef.current = true
    setBusy(true)
    try {
      const screenshots = []
      for (const shot of shots) screenshots.push(await uploadCatalogImage(shot.dataUrl))
      const items = filled.map((line) => {
        const type = PRODUCT_TYPES.find((row) => row.id === line.type) ?? PRODUCT_TYPES.at(-1)
        const priced = linePrice(line)
        const qty = priced.qty
        if (line.type === 'magazine') {
          const format = line.format === 'A5' ? 'A5' : 'A4'
          const pages = resolvedMagazinePages(line)
          const occasion = occasions.find((entry) => entry.id === line.occasionId)
          const occasionValue = occasion ? `${occasion.emoji ? `${occasion.emoji} ` : ''}${occasion.label}` : ''
          const details = [
            ...(occasionValue ? [{ label: 'Occasion', value: occasionValue }] : []),
            ...(line.wrapping ? [{ label: 'Wrapping', value: 'Yes' }] : []),
          ]
          const note = line.details.trim()
          const defaultName = occasion ? `${occasion.label} Magazine` : 'Magazine'
          return {
            ...type.line,
            optionId: priced.size?.id || `${format}-${pages}`.toLowerCase(),
            name: line.name.trim() || defaultName,
            optionLabel: `${format} · ${pages} Pages`,
            meta: { format, pages, ...(line.wrapping ? { wrapping: true } : {}) },
            ...(details.length ? { details } : {}),
            ...(note ? { note } : {}),
            qty,
            price: priced.unitPrice,
          }
        }
        if (line.type === 'frame') {
          const frameSize = resolvedFrameSize(line)
          const borderColor = findFrameBorderColor(borderColorsForLine(line), line.frameBorderColorId)
          const note = line.details.trim()
          return {
            ...type.line,
            optionId: priced.option?.id || frameSize,
            name: line.name.trim() || frameProduct?.name || 'Frame',
            optionLabel: [frameSize, borderColor ? `${borderColor.name} border` : '', note].filter(Boolean).join(' · '),
            meta: {
              ...(priced.option?.id ? { frameSizeId: priced.option.id } : {}),
              frameSize,
              ...(borderColor ? { borderColor: borderColor.name, borderColorId: borderColor.id, borderColorHex: borderColor.hex } : {}),
            },
            details: [
              { label: 'Frame size', value: frameSize },
              ...(borderColor ? [{ label: 'Border color', value: borderColor.name }] : []),
            ],
            ...(note ? { note } : {}),
            qty,
            price: priced.unitPrice,
          }
        }
        if (OFFER_TYPES.includes(line.type)) {
          // Same shape as website orders: the whole pack is one line (qty 1, price = total), pieces in the label.
          const rate = priced.auto
            ? (priced.pricing.breakdown || (priced.pricing.applied ? `offer: ${priced.pricing.applied.pieces}+ pieces` : `৳${priced.product.unitPrice} each`))
            : `৳${Number(line.price) || 0} each (custom price)`
          const label = [`${qty} piece${qty === 1 ? '' : 's'} · ${rate}`, line.details.trim()].filter(Boolean).join(' · ')
          return { ...type.line, ...(line.type === 'polaroids' && priced.product ? { productId: priced.product.id } : {}), name: line.name.trim() || priced.product?.name || type.label, optionLabel: label, pieces: qty, qty: 1, price: priced.total }
        }
        return { ...type.line, name: line.name.trim() || type.label, optionLabel: line.details.trim(), qty, price: Number(line.price) }
      })
      const isMagazine = (item) => item.kind === 'magazine'
      const magazineTotal = items.filter(isMagazine).reduce((sum, item) => sum + item.price * item.qty, 0)
      const otherTotal = items.filter((item) => !isMagazine(item)).reduce((sum, item) => sum + item.price * item.qty, 0)
      const whatsapp = whatsappInput || deliveryPhone
      const area = customer.area
      const date = customer.date
      const streetAddress = customer.address.trim()
      const city = customer.city.trim()
      const fullAddress = streetAddress ? [streetAddress, city].filter(Boolean).join(', ') : ''
      const order = {
        createdAt: new Date().toISOString(), status: 'New', source: `Admin entry · ${channel}`, orderType: 'admin-entry',
        customer: {
          name: customer.name.trim(), phone: whatsapp, whatsapp, instagram: customer.instagram.trim() ? `@${customer.instagram.trim().replace(/^@+/, '')}` : '',
          address: fullAddress, recipient: customer.name.trim(), deliveryPhone,
          deliveryAddress: streetAddress, ordererName: customer.name.trim(), ...(customer.note.trim() ? { note: customer.note.trim() } : {}),
        },
        items, magazineTotal, addonTotal: 0, otherTotal,
        delivery: [labelArea(area), date && new Date(`${date}T12:00:00+06:00`).toLocaleDateString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'long', year: 'numeric' })].filter(Boolean).join(' · '),
        deliveryInfo: { location: area, locationLabel: labelArea(area), city, date, phone: deliveryPhone, recipient: customer.name.trim(), address: streetAddress, standardCharge: deliveryCharge, rushCharge: 0 },
        deliveryCharge, rushCharge: 0, total: subtotal + deliveryCharge,
        ...(screenshots.length ? { screenshots } : {}),
      }
      const saved = await ordersApi.createManual(order)
      navigate(`/admin/orders/${saved.id}`)
    } catch (caught) {
      busyRef.current = false
      if (mountedRef.current) {
        setError(caught?.message || 'Could not save the order. Try again.')
        setBusy(false)
      }
    }
  }

  return <div className="pb-24">
    <Link to="/admin/orders" className="mb-4 inline-flex items-center gap-2 text-sm text-ink/65 hover:text-brand"><ArrowLeft size={16} /> Orders</Link>
    <h1 className="font-serif text-3xl">Add order</h1>
    <p className="mt-1 text-sm text-ink/60">For orders that came by message. Enter what the customer sent and attach a screenshot of the chat.</p>

    <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-5">
        <section className="rounded-2xl border border-sand bg-white p-5">
          <h2 className="mb-4 font-semibold">Customer & delivery</h2>
          {autofillNotice && (
            <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs text-emerald-900">
              <div className="flex min-w-0 items-center gap-2">
                <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
                <span className="min-w-0">
                  <strong>Returning customer</strong> ({autofillNotice.orderCount} past {autofillNotice.orderCount === 1 ? 'order' : 'orders'}) — delivery info auto-filled
                  {autofillNotice.address ? ` (${[autofillNotice.address, autofillNotice.city].filter(Boolean).join(', ')})` : ''}.
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => applyCustomerMatch(autofillNotice, { overwrite: true })}
                  className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1 font-semibold text-emerald-800 hover:bg-emerald-100/60"
                >
                  Fill all saved
                </button>
                <button
                  type="button"
                  onClick={clearAutofilledDelivery}
                  className="rounded-lg px-2 py-1 font-medium text-emerald-800/75 hover:bg-emerald-100/60 hover:text-emerald-950"
                >
                  Clear
                </button>
              </div>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Order / Delivery phone" required hint="Enter phone first — repeat customer info fills automatically.">
              <input
                ref={(el) => { fieldRefs.current.phone = el }}
                type="tel"
                name="delivery_phone"
                autoComplete="off"
                inputMode="tel"
                aria-invalid={errorField === 'phone' || undefined}
                className={`${inputClass} ${errorField === 'phone' ? '!border-red-400 focus:!border-red-500' : ''}`}
                value={customer.phone}
                onChange={setC('phone')}
                placeholder="01XXXXXXXXX"
              />
            </Field>
            <Field label="WhatsApp number (optional)" hint="Any country's WhatsApp number (leave empty if same as order phone).">
              <input
                ref={(el) => { fieldRefs.current.whatsapp = el }}
                type="tel"
                name="whatsapp_phone"
                autoComplete="off"
                inputMode="tel"
                aria-invalid={errorField === 'whatsapp' || undefined}
                className={`${inputClass} ${errorField === 'whatsapp' ? '!border-red-400 focus:!border-red-500' : ''}`}
                value={customer.whatsapp}
                onChange={setC('whatsapp')}
                placeholder="01XXXXXXXXX or +33 7..."
              />
            </Field>
            <Field label="Customer name" required>
              <input
                ref={(el) => { fieldRefs.current.name = el }}
                type="text"
                name="customer_name"
                autoComplete="off"
                aria-invalid={errorField === 'name' || undefined}
                className={`${inputClass} ${errorField === 'name' ? '!border-red-400 focus:!border-red-500' : ''}`}
                value={customer.name}
                onChange={setC('name')}
              />
            </Field>
            <Field label="Order came from"><select className={inputClass} value={channel} onChange={(event) => { clearError(); setChannel(event.target.value) }}>{CHANNELS.map((name) => <option key={name}>{name}</option>)}</select></Field>
            <Field label="Instagram (optional)"><input autoComplete="off" className={inputClass} value={customer.instagram} onChange={setC('instagram')} placeholder="username" /></Field>
            <Field label="Needed by (optional)" hint="Used for urgent / overdue marking."><input type="date" className={`${inputClass} block min-h-[44px] min-w-0 appearance-none`} value={customer.date} onChange={setC('date')} /></Field>
            <div className="sm:col-span-2"><Field label="Delivery address (optional)" hint="Leave empty if address is not available yet — required before Steadfast dispatch."><textarea rows="2" name="delivery_address" autoComplete="off" className={inputClass} value={customer.address} onChange={setC('address')} placeholder="Leave blank if customer will send address later" /></Field></div>
            <Field label="City / district (optional)"><input autoComplete="off" className={inputClass} value={customer.city} onChange={setC('city')} /></Field>
            <Field label="Delivery area" required><select className={inputClass} value={customer.area} onChange={setC('area')}><option value="inside">Inside Dhaka</option><option value="outside">Outside Dhaka</option></select></Field>
            <div className="sm:col-span-2"><Field label="Note (optional)"><textarea rows="2" className={inputClass} value={customer.note} onChange={setC('note')} /></Field></div>
          </div>
        </section>

        <section className="rounded-2xl border border-sand bg-white p-5">
          <h2 className="mb-4 font-semibold">Products</h2>
          <div className="space-y-4">{lines.map((line, index) => {
            const priced = linePrice(line)
            const isOffer = OFFER_TYPES.includes(line.type)
            const isMagazine = line.type === 'magazine'
            const isFrame = line.type === 'frame'
            const format = line.format === 'A5' ? 'A5' : 'A4'
            const formatOptions = isMagazine ? sizesForFormat(format) : []
            const pages = isMagazine ? resolvedMagazinePages(line) : 0
            const selectedOccasion = isMagazine ? occasions.find((entry) => entry.id === line.occasionId) : null
            const selectedFrameSize = isFrame ? resolvedFrameSize(line) : ''
            const lineBorderColors = isFrame ? borderColorsForLine(line) : []
            const selectedFrameBorderColor = isFrame ? findFrameBorderColor(lineBorderColors, line.frameBorderColorId) : null
            const frameSelectValue = isFrame
              ? (line.frameSizeId === 'custom' || !frameOptions.length ? 'custom' : (priced.option?.id || frameOptions[0]?.id || 'custom'))
              : ''

            return <div key={line.key} className="rounded-xl border border-sand bg-[#FFFEFC] p-4">
              <div className="mb-3 flex items-center justify-between"><p className="text-sm font-semibold">Product #{index + 1}</p>{lines.length > 1 && <button type="button" aria-label="Remove product" onClick={() => { clearError(); setLines((list) => list.filter((row) => row.key !== line.key)) }} className="grid size-8 place-items-center rounded-full text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>}</div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Product type"><select className={inputClass} value={line.type} onChange={(event) => setLine(line.key, 'type', event.target.value)}>{PRODUCT_TYPES.map((type) => <option key={type.id} value={type.id}>{type.label}</option>)}</select></Field>
                <Field label="Product name (optional)"><input className={inputClass} value={line.name} onChange={(event) => setLine(line.key, 'name', event.target.value)} placeholder={isMagazine ? 'e.g. Birthday Magazine (auto if empty)' : 'e.g. Custom item name'} /></Field>

                {isMagazine && <>
                  <div>
                    <span className="block text-sm font-medium">Magazine size <span className="text-brand">*</span></span>
                    <div className="mt-1 grid grid-cols-2 gap-2" role="group" aria-label={`Magazine size for product ${index + 1}`}>
                      {MAGAZINE_FORMATS.map((optionFormat) => {
                        const active = format === optionFormat
                        return <button
                          key={optionFormat}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setLine(line.key, 'format', optionFormat)}
                          className={`min-h-[42px] rounded-lg border px-3 py-2 text-sm font-semibold transition ${active ? 'border-brand bg-brand text-white shadow-xs' : 'border-sand bg-white text-ink hover:border-brand/40 hover:bg-cream'}`}
                        >
                          {optionFormat} <span className={`ml-1 text-xs font-normal ${active ? 'text-white/80' : 'text-ink/55'}`}>{optionFormat === 'A4' ? 'Standard' : 'Compact'}</span>
                        </button>
                      })}
                    </div>
                  </div>

                  <Field label="Pages" required>
                    <select
                      aria-label={`Pages for product ${index + 1}`}
                      className={inputClass}
                      value={line.pages}
                      onChange={(event) => setLine(line.key, 'pages', event.target.value)}
                    >
                      {formatOptions.map((size) => (
                        <option key={size.id} value={String(size.pages)}>
                          {size.pages} Pages{Number(size.price) > 0 ? ` · ${formatPrice(size.price)}` : ''}{size.tag ? ` · ${size.tag}` : ''}
                        </option>
                      ))}
                      <option value="custom">Custom pages…</option>
                    </select>
                  </Field>

                  {line.pages === 'custom' && (
                    <Field label="Custom page count" required>
                      <input
                        type="number"
                        min="2"
                        step="1"
                        placeholder="e.g. 16"
                        className={inputClass}
                        value={line.customPages}
                        onChange={(event) => setLine(line.key, 'customPages', event.target.value)}
                      />
                    </Field>
                  )}

                  <Field label="Occasion / Category (optional)">
                    <select
                      aria-label={`Occasion for product ${index + 1}`}
                      className={inputClass}
                      value={line.occasionId}
                      onChange={(event) => setLine(line.key, 'occasionId', event.target.value)}
                    >
                      <option value="">Personal / Not specified</option>
                      {occasions.map((occasion) => (
                        <option key={occasion.id} value={occasion.id}>
                          {occasion.emoji ? `${occasion.emoji} ` : ''}{occasion.label}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <div className="flex items-end">
                    <label className="flex min-h-[42px] w-full cursor-pointer items-center gap-2.5 rounded-lg border border-sand bg-white px-3 py-2 text-sm font-medium transition hover:bg-cream">
                      <input
                        type="checkbox"
                        checked={Boolean(line.wrapping)}
                        onChange={(event) => setLine(line.key, 'wrapping', event.target.checked)}
                        className="size-4 accent-brand"
                      />
                      <span>Gift wrapping <span className="text-xs font-normal text-ink/55">(+৳{WRAPPING_FEE})</span></span>
                    </label>
                  </div>
                </>}

                {isFrame && <>
                  <Field label="Frame size" required>
                    <select
                      aria-label={`Frame size for product ${index + 1}`}
                      className={inputClass}
                      value={frameSelectValue}
                      onChange={(event) => setLine(line.key, 'frameSizeId', event.target.value)}
                    >
                      {frameOptions.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.label}{Number(option.price) > 0 ? ` · ${formatPrice(option.price)}` : ''}{option.tag ? ` · ${option.tag}` : ''}
                        </option>
                      ))}
                      <option value="custom">Custom size…</option>
                    </select>
                  </Field>

                  {frameSelectValue === 'custom' && (
                    <Field label="Custom frame size" required>
                      <input
                        type="text"
                        placeholder="e.g. 8×10 inch"
                        className={inputClass}
                        value={line.customFrameSize}
                        onChange={(event) => setLine(line.key, 'customFrameSize', event.target.value)}
                      />
                    </Field>
                  )}

                  {lineBorderColors.length > 0 && (
                    <Field label="Border color (optional)">
                      <select
                        aria-label={`Border color for product ${index + 1}`}
                        className={inputClass}
                        value={line.frameBorderColorId}
                        onChange={(event) => setLine(line.key, 'frameBorderColorId', event.target.value)}
                      >
                        <option value="">Not specified</option>
                        {lineBorderColors.map((color) => (
                          <option key={color.id} value={color.id}>{color.name}</option>
                        ))}
                      </select>
                    </Field>
                  )}
                </>}

                <div className="sm:col-span-2"><Field label={isMagazine ? 'Personalization / notes (names, theme, design…)' : isFrame ? 'Design / personalization notes (optional)' : 'Details (size, names, design…)'}><textarea rows="2" className={inputClass} value={line.details} onChange={(event) => setLine(line.key, 'details', event.target.value)} /></Field></div>
                {line.type === 'polaroids' && polaroidProducts.length > 1 && <div className="sm:col-span-2"><Field label="Polaroid type"><select className={inputClass} value={priced.product?.id || ''} onChange={(event) => setLine(line.key, 'productId', event.target.value)}>{polaroidProducts.map((item) => <option key={item.id} value={item.id}>{item.title || item.name} · ৳{item.unitPrice} each</option>)}</select></Field></div>}
                <Field label={isOffer ? 'Pieces' : 'Quantity'}><input type="number" min="1" className={inputClass} value={line.qty} onChange={(event) => setLine(line.key, 'qty', event.target.value)} /></Field>
                {(isMagazine || isFrame) && priced.websiteUnit > 0
                  ? <Field label="Custom price each (৳)" hint={`Leave empty to use website price (${formatPrice(priced.websiteUnit)}).`}><input type="number" min="0" className={inputClass} value={line.price} placeholder={String(priced.websiteUnit)} onChange={(event) => setLine(line.key, 'price', event.target.value)} /></Field>
                  : isOffer && priced.product
                    ? <Field label="Custom price each (৳)" hint="Leave empty to use the website price and offers."><input type="number" min="0" className={inputClass} value={line.price} placeholder={String(priced.product.unitPrice)} onChange={(event) => setLine(line.key, 'price', event.target.value)} /></Field>
                    : <Field label="Price each (৳)" required><input type="number" min="0" className={inputClass} value={line.price} onChange={(event) => setLine(line.key, 'price', event.target.value)} /></Field>}
              </div>

              {isFrame && <div className="mt-3 rounded-xl bg-cream p-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span>
                    <strong>{line.name.trim() || frameProduct?.name || 'Frame'}</strong>
                    {' · '}<strong>{selectedFrameSize || 'Select size'}</strong>
                    {selectedFrameBorderColor && (
                      <>
                        {' · '}
                        <span className="inline-flex items-center gap-1 align-middle">
                          <span aria-hidden="true" className="inline-block size-3 rounded-full border border-black/15" style={{ backgroundColor: selectedFrameBorderColor.hex }} />
                          <strong>{selectedFrameBorderColor.name}</strong>
                        </span>
                      </>
                    )}
                    {' · '}{priced.qty} {priced.qty === 1 ? 'pc' : 'pcs'}
                  </span>
                  <strong className="text-brand">{formatPrice(priced.total)}</strong>
                </div>
                <p className="mt-1 text-xs text-ink/60">
                  Summary preview:{' '}
                  <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px] text-ink">
                    {formatFrameSummaryPart(selectedFrameSize, priced.qty, line.name.trim() || frameProduct?.name || 'Frame', selectedFrameBorderColor?.name || '')}
                  </code>
                  {priced.auto
                    ? ` · website price (${formatPrice(priced.websiteUnit)} each)`
                    : priced.unitPrice > 0
                      ? ` · custom price (${formatPrice(priced.unitPrice)} each)`
                      : ' · enter a price above'}
                </p>
                {frameOptions.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">
                  {frameOptions.map((option) => {
                    const active = frameSelectValue === option.id
                    return <button
                      key={option.id}
                      type="button"
                      onClick={() => setLine(line.key, 'frameSizeId', option.id)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${active ? 'border-brand bg-brand text-white' : 'border-brand/25 bg-white text-brand hover:bg-[#FFFAF8]'}`}
                    >
                      {option.label}{Number(option.price) > 0 ? ` · ${formatPrice(option.price)}` : ''}
                    </button>
                  })}
                </div>}
              </div>}

              {isMagazine && <div className="mt-3 rounded-xl bg-cream p-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span>
                    <strong>{format}</strong> · <strong>{pages ? `${pages} Pages` : 'Select pages'}</strong>
                    {selectedOccasion ? ` · ${selectedOccasion.label}` : ''}
                    {line.wrapping ? ' · Wrapping' : ''}
                    {' · '}{priced.qty} {priced.qty === 1 ? 'pc' : 'pcs'}
                  </span>
                  <strong className="text-brand">{formatPrice(priced.total)}</strong>
                </div>
                <p className="mt-1 text-xs text-ink/60">
                  Summary preview:{' '}
                  <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px] text-ink">
                    {format}({priced.qty}pcs{pages ? `, ${pages}p` : ''}){line.wrapping ? ' [WRAPPING]' : ''}
                  </code>
                  {priced.auto
                    ? ` · website price (${formatPrice(priced.websiteBase)}${line.wrapping ? ` + ৳${WRAPPING_FEE} wrapping` : ''})`
                    : priced.unitPrice > 0
                      ? ` · custom price (${formatPrice(priced.unitPrice)} each)`
                      : ' · enter a price above'}
                </p>
                {formatOptions.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">
                  {formatOptions.slice(0, 8).map((size) => {
                    const active = line.pages !== 'custom' && String(line.pages) === String(size.pages)
                    return <button
                      key={size.id}
                      type="button"
                      onClick={() => setLine(line.key, 'pages', String(size.pages))}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${active ? 'border-brand bg-brand text-white' : 'border-brand/25 bg-white text-brand hover:bg-[#FFFAF8]'}`}
                    >
                      {size.pages}p{Number(size.price) > 0 ? ` · ${formatPrice(size.price)}` : ''}
                    </button>
                  })}
                </div>}
              </div>}

              {isOffer && priced.product && <div className="mt-3 rounded-xl bg-cream p-3 text-sm">
                {priced.auto ? <>
                  <div className="flex flex-wrap items-baseline justify-between gap-2"><span>{priced.qty} pieces · website price</span><strong className="text-brand">{formatPrice(priced.total)}</strong></div>
                  {priced.pricing.applied
                    ? <p className="mt-1 text-xs text-green-700">Offer applied: {priced.pricing.breakdown || `${priced.pricing.applied.pieces}+ pieces`}{priced.pricing.saving > 0 ? ` · saves ${formatPrice(priced.pricing.saving)} (regular ${formatPrice(priced.pricing.regular)})` : ''}</p>
                    : <p className="mt-1 text-xs text-ink/60">৳{priced.product.unitPrice} each · no offer at this quantity</p>}
                </> : <div className="flex flex-wrap items-baseline justify-between gap-2"><span>Custom price · {priced.qty} × ৳{Number(line.price) || 0}</span><strong className="text-brand">{formatPrice(priced.total)}</strong></div>}
                {priced.product.packs.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{priced.product.packs.map((pack) => <button key={pack.id} type="button" onClick={() => setLine(line.key, 'qty', String(pack.pieces))} className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${priced.pricing?.applied?.id === pack.id ? 'border-brand bg-brand text-white' : 'border-brand/25 bg-white text-brand hover:bg-[#FFFAF8]'}`}>{pack.pieces} pcs · {formatPrice(pack.price)}{pack.tag ? ` · ${pack.tag}` : ''}</button>)}</div>}
                {priced.product.minQuantity > 0 && priced.qty < priced.product.minQuantity && <p className="mt-2 text-xs text-amber-700">Website minimum is {priced.product.minQuantity} pieces.</p>}
              </div>}
            </div>
          })}</div>
          <button type="button" onClick={() => { clearError(); setLines((list) => [...list, newLine()]) }} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand/25 px-4 text-sm font-semibold text-brand hover:bg-cream"><Plus size={16} /> Add another product</button>
        </section>

        <section className="rounded-2xl border border-sand bg-white p-5">
          <h2 className="font-semibold">Chat screenshots</h2>
          <p className="mb-3 mt-1 text-xs text-ink/55">Attach the customer's message so the team can check the order later.</p>
          <div className="flex flex-wrap gap-3">
            {shots.map((shot) => <div key={shot.key} className="relative size-24 overflow-hidden rounded-xl border border-sand bg-cream">
              {shot.dataUrl ? <img src={shot.dataUrl} alt={shot.name} className="size-full object-cover" /> : <span className="grid size-full place-items-center"><LoaderCircle className="animate-spin text-brand" size={18} /></span>}
              <button type="button" aria-label={`Remove ${shot.name}`} onClick={() => setShots((list) => list.filter((row) => row.key !== shot.key))} className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-white/95 shadow"><Trash2 size={13} /></button>
            </div>)}
            <label className="grid size-24 cursor-pointer place-items-center rounded-xl border border-dashed border-brand/35 bg-[#FFFAF8] text-brand hover:bg-cream"><span className="grid justify-items-center gap-1"><ImagePlus size={20} /><span className="text-[11px] font-semibold">Add screenshot</span></span><input type="file" accept="image/*,.heic,.heif" multiple className="sr-only" onChange={addShots} /></label>
          </div>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-5 lg:self-start">
        <section className="rounded-2xl border border-sand bg-white p-5">
          <h2 className="mb-3 font-semibold">Summary</h2>
          <dl className="space-y-2 text-sm"><div className="flex justify-between"><dt className="text-ink/65">Products</dt><dd>{formatPrice(subtotal)}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-ink/65">Delivery ({labelArea(customer.area)})</dt><dd><input type="number" min="0" aria-label="Delivery charge" className={`${inputClass} !w-24 text-right`} value={charge} placeholder={String(Number(defaultCharge) || 0)} onChange={(event) => { clearError(); setCharge(event.target.value) }} /></dd></div>
            <div className="flex justify-between border-t border-sand pt-3 text-base font-semibold"><dt>Total</dt><dd className="text-brand">{formatPrice(total)}</dd></div></dl>
          {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button type="button" disabled={busy} onClick={save} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 font-semibold text-white disabled:opacity-60">{busy && <LoaderCircle size={16} className="animate-spin" />}{busy ? 'Saving…' : 'Save order'}</button>
        </section>
      </aside>
    </div>
  </div>
}
