import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, ChevronDown, ShoppingBag, Trash2 } from 'lucide-react'
import Container from '../../shared/ui/Container'
import Button from '../../shared/ui/Button'
import SmartImage from '../../shared/ui/SmartImage'
import QtyStepper from '../../shared/ui/QtyStepper'
import { useCart } from '../../shared/context/CartContext'
import { useSettings } from '../../shared/context/SettingsContext'
import useAsync from '../../shared/hooks/useAsync'
import useDeliveryCharges from '../../shared/hooks/useDeliveryCharges'
import useProductStock from '../../shared/hooks/useProductStock'
import { StockOutBadge, StockOutBanner } from '../../shared/ui/StockOutNotice'
import { isItemInactive, stockKeyForCartItem } from '../../shared/utils/productStock'
import * as contentService from '../../shared/services/contentService'
import { customerProfileApi, getMagazines, getSongBooks, ordersApi } from '../../shared/services/contentService'
import { cleanInstagram, instagramProblem } from '../order/lib/validation'
import { savedDrafts } from '../order/lib/savedDrafts'
import { photoStore } from '../order/lib/photoStore'
import { buildOrder } from '../../shared/utils/orders'
import InvoiceButton from '../../shared/invoice/InvoiceButton'
import OrderConfirmationNotes from '../../shared/ui/OrderConfirmationNotes'
import AdvancePaymentChoiceCard from '../../shared/ui/AdvancePaymentChoiceCard'
import { hasMagazineItem } from '../../shared/utils/orderCategory'
import { formatPrice } from '../../shared/utils/format'
import { deliveryFee } from '../../shared/utils/manualOrderRules'
import { lookupDeliveryByPhone, normalizePhoneKey } from '../../shared/utils/customerAutofill'
import { inputClass } from '../../admin/classes'
import { useAuth } from '../../shared/context/AuthContext'
import { firebaseConfigured } from '../../shared/services/firebaseClient'

function EmptyCart() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-20 text-center">
      <span className="grid size-20 place-items-center rounded-full bg-sand text-brand">
        <ShoppingBag size={34} />
      </span>
      <h2 className="mt-6 font-serif text-3xl">Your cart is empty</h2>
      <p className="mt-2 text-ink/60">Pick something you love and it will show up here.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button as={Link} to="/magazines">
          Browse Magazines
        </Button>
        <Button as={Link} to="/" variant="outline">
          Home
        </Button>
      </div>
    </div>
  )
}

function Placed({ order }) {
  const showDraftNotice = hasMagazineItem(order) || Boolean(order?.deliveryInfo?.date) || (order?.items ?? []).some((item) => ['song-book', 'mini-magazine', 'frame'].includes(item.kind))
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center py-12 text-center sm:py-16">
      <span className="grid size-20 place-items-center rounded-full bg-green-50 text-green-600">
        <CheckCircle2 size={38} />
      </span>
      <h2 className="mt-6 font-serif text-3xl">Your order has been placed</h2>
      <p className="mt-3 text-ink/60">
        Order ID: <span className="font-bold text-ink">{order.id}</span>
      </p>
      <AdvancePaymentChoiceCard order={order} className="mt-6 w-full" />
      <OrderConfirmationNotes order={order} total={order.total} showAdvance={hasMagazineItem(order)} showDraftNotice={showDraftNotice} className="mt-5 w-full" />
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link to={`/account?order=${encodeURIComponent(order.id)}`} className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:opacity-90">
          View in My Orders
        </Link>
        <InvoiceButton order={order} className="justify-center" />
      </div>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button as={Link} to="/magazines" variant="outline">
          Continue shopping
        </Button>
      </div>
    </div>
  )
}

const when = (iso) => new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

// Magazine orders the customer saved part-way (Save to Cart). They are not orders and not part of the totals below.
function SavedDrafts({ drafts, magazines, songBooks, onRemove }) {
  return (
    <section aria-labelledby="saved-drafts" className="mt-8">
      <h2 id="saved-drafts" className="font-serif text-2xl">
        Saved to finish later
      </h2>
      <p className="mt-1 text-sm text-ink/60">These orders are not placed yet. Resume any of them right where you stopped.</p>
      <ul className="mt-4 space-y-3">
        {drafts.map((d) => {
          const isSongBook = d.productType === 'song-book' || Boolean(d.songBookId)
          const productId = isSongBook ? (d.songBookId || d.productId) : d.magazineId
          const product = (isSongBook ? songBooks : magazines).find((item) => item.id === productId)
          const productUrl = isSongBook ? `/song-books/${productId}` : `/magazines/${productId}`
          const resumeUrl = `${productUrl}/order?mode=cart&draft=${encodeURIComponent(d.id)}&step=${d.step}`
          const percent = Math.round((d.step / d.totalSteps) * 100)
          return (
            <li key={d.id} className="flex gap-4 rounded-2xl border border-sand bg-white p-4 shadow-sm sm:p-5">
              <Link to={productUrl} className="size-20 shrink-0 overflow-hidden rounded-xl bg-sand sm:size-24">
                <SmartImage src={product?.image} alt={product?.title ?? d.productTitle ?? d.magazineTitle} />
              </Link>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate font-semibold">{product?.title ?? d.productTitle ?? d.magazineTitle}</p>
                  <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">Draft · not ordered yet</span>
                </div>
                <p className="mt-1 text-sm text-ink/60">
                  {d.summary || 'Size not chosen yet'}
                  {d.addonCount > 0 && ` · ${d.addonCount} add-on${d.addonCount > 1 ? 's' : ''}`}
                </p>
                <div className="mt-3">
                  <div className="flex justify-between text-xs text-ink/60">
                    <span>
                      Step {d.step} of {d.totalSteps} · {d.stepLabel}
                    </span>
                    <span>Saved {when(d.updatedAt)}</span>
                  </div>
                  <div role="progressbar" aria-label="Order progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sand">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
                  </div>
                </div>
                {!isSongBook && d.photoCount > 0 && (
                  <p className="mt-2 text-xs text-amber-800">
                    Your {d.photoCount} photo{d.photoCount > 1 ? 's are' : ' is'} not kept with the draft yet. You will need to add {d.photoCount > 1 ? 'them' : 'it'} again.
                  </p>
                )}
                <div className="mt-3 flex items-center gap-3">
                  <Button as={Link} size="sm" to={resumeUrl}>
                    Continue order
                  </Button>
                  <button
                    type="button"
                    aria-label={`Delete saved order for ${product?.title ?? d.productTitle ?? d.magazineTitle}`}
                    onClick={() => onRemove(d)}
                    className="grid size-9 place-items-center rounded-lg text-red-500 hover:bg-red-50"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Line({ item, stockOut = false, stockNote = '' }) {
  const { setQty, remove } = useCart()
  const isCustomOrder = item.kind === 'magazine' || item.kind === 'song-book'
  const baseOrderUrl = item.kind === 'song-book' ? `/song-books/${item.id}/order` : `/magazines/${item.id}/order`
  const resumeOrderUrl = `${baseOrderUrl}?mode=cart${item.meta?.draftId ? `&draft=${encodeURIComponent(item.meta.draftId)}&step=${item.meta.draftStep || 1}` : ''}&cartItemKey=${encodeURIComponent(item.key)}${item.meta?.draftId ? '' : item.kind === 'magazine' ? `&size=${encodeURIComponent(item.optionId)}` : `&pages=${encodeURIComponent(item.meta?.pages || 12)}`}`
  return (
    <li className={`flex gap-4 border-b border-sand p-4 last:border-0 sm:p-5 ${stockOut ? 'bg-red-50/40' : ''}`}>
      <Link to={item.to || '/'} className="relative size-20 shrink-0 overflow-hidden rounded-xl bg-sand sm:size-24">
        <SmartImage src={item.image} alt={item.name} className={stockOut ? 'opacity-70 grayscale' : ''} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={item.to || '/'} className="block truncate font-semibold hover:text-brand">
              {item.name}
            </Link>
            {stockOut && <StockOutBadge compact />}
          </div>
          {stockOut && <p className="mt-1 text-xs font-medium text-red-700">{stockNote || 'Currently out of stock. Remove this item to place your order.'}</p>}
          <p className="text-sm text-ink/60">{item.kind === 'addon' ? 'Add-on product' : item.optionLabel}</p>
          {item.note && <p className="mt-1 line-clamp-2 text-xs italic text-ink/50">“{item.note}”</p>}
          {isCustomOrder && item.details?.length > 0 && <p className="mt-1 line-clamp-2 text-xs text-ink/60">{item.details.map((detail) => `${detail.label}: ${detail.value}`).join(' · ')}</p>}
          {isCustomOrder && item.photos && <p className="mt-1 text-xs text-ink/60">{item.photos.count || item.photos.files?.length || 0} photos{item.kind === 'magazine' && !item.meta?.draftId && ` · Front: ${item.photos.front || 'not selected'} · Back: ${item.photos.back || 'not selected'}`}</p>}
          {!isCustomOrder && item.photos && <p className="mt-1 text-xs text-ink/60">{item.photos.count || item.photos.files?.length || 0} print photos{item.photos.reference ? ' · Reference added' : ''}</p>}
          {isCustomOrder && item.meta?.draftId && <p className="mt-1 text-xs font-medium text-amber-800">Order in progress · Step {item.meta.draftStep || 1} of {item.meta.draftTotalSteps || 6}: {item.meta.draftStepLabel || item.name}</p>}
          {isCustomOrder && item.meta?.cartDelivery?.deliveryLabel
            ? <p className="mt-1 text-xs font-medium text-brand">Delivery: {item.meta.cartDelivery.deliveryLabel}</p>
            : isCustomOrder && <Link to={resumeOrderUrl} className="mt-1 inline-block text-xs font-semibold text-brand underline">{item.meta?.draftId ? `Continue your ${item.kind === 'song-book' ? 'Song Book' : 'magazine'} order` : `Complete ${item.kind === 'song-book' ? 'Song Book' : 'magazine'} details`}</Link>}
          <p className="mt-1 text-sm font-medium text-warm">
            {formatPrice(item.price)}
            {item.mrp > item.price && <span className="ml-2 text-ink/40 line-through">{formatPrice(item.mrp)}</span>}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 sm:flex-nowrap sm:justify-end">
          {item.meta?.draftId ? <span className="text-sm text-ink/55">1 order</span> : <QtyStepper value={item.qty} onChange={(q) => setQty(item.key, q)} />}
          <p className="min-w-16 text-right font-bold sm:w-20">{formatPrice(item.price * item.qty)}</p>
          <button
            aria-label={`Remove ${item.name}`}
            onClick={() => remove(item.key)}
            className="grid size-9 place-items-center rounded-lg text-red-500 hover:bg-red-50"
          >
            <Trash2 size={17} />
          </button>
        </div>
      </div>
    </li>
  )
}

export default function CartPage() {
  const deliverySettings = useDeliveryCharges()
  const { isStockOut, noteFor } = useProductStock()
  const { items, subtotal, savings, count, clear } = useCart()
  const { settings } = useSettings()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [search] = useSearchParams()
  const submitting = useRef(false)
  const submissionKey = useRef(null)
  const drafts = useAsync(savedDrafts.list, [user?.uid])
  const magazines = useAsync(getMagazines)
  const songBooks = useAsync(getSongBooks)
  const inactiveItemIds = useAsync(async () => {
    const safe = (fn) => (typeof fn === 'function' ? fn().catch(() => []) : Promise.resolve([]))
    const [frames, polaroids, miniMagazines, giftCards, wishCards, products] = await Promise.all([
      safe(contentService.getFrameProducts),
      safe(contentService.getPolaroidProducts),
      safe(contentService.getMiniMagazines),
      safe(contentService.getGiftCards),
      safe(contentService.getWishCards),
      safe(contentService.getProducts),
    ])
    const ids = new Set()
    for (const entry of [...frames, ...polaroids, ...miniMagazines, ...giftCards, ...wishCards, ...products]) {
      if (isItemInactive(entry) && entry.id) ids.add(String(entry.id))
    }
    return ids
  })
  const profile = useAsync(() => customerProfileApi.get(user?.uid), [user?.uid])
  const ownOrdersQuery = useAsync(() => (user?.uid && ordersApi?.mine ? ordersApi.mine(user.uid).catch(() => []) : Promise.resolve([])), [user?.uid])
  const ownOrders = ownOrdersQuery.data ?? []
  const lastAutofillPhoneRef = useRef('')
  const draftList = drafts.data ?? []
  const removeDraft = async (d) => {
    if (!window.confirm('Delete this saved order? What you filled in will be lost.')) return
    try {
      await savedDrafts.remove(d.id)
    } finally {
      drafts.reload()
    }
  }
  const [placed, setPlaced] = useState(null)
  const isCartItemUnavailable = (item) => {
    if (isStockOut(stockKeyForCartItem(item))) return true
    const id = String(item?.id ?? '')
    if (!id) return false
    if (item.kind === 'magazine') return isItemInactive((magazines.data ?? []).find((entry) => entry.id === id))
    if (item.kind === 'song-book') return isItemInactive((songBooks.data ?? []).find((entry) => entry.id === id))
    return Boolean(inactiveItemIds.data?.has?.(id))
  }
  const stockOutItems = items.filter(isCartItemUnavailable)
  const hasStockOutItems = stockOutItems.length > 0
  const incompleteOrder = items.find((item) => ['magazine', 'song-book'].includes(item.kind) && !item.meta?.cartDelivery)
  const hasIncompleteMagazine = Boolean(incompleteOrder)
  const [checkoutOpen, setCheckoutOpen] = useState(() => search.get('checkout') === '1' && !hasIncompleteMagazine)
  const [submitError, setSubmitError] = useState('')
  const savedOrderCheckout = items.find((item) => ['magazine', 'song-book'].includes(item.kind) && item.meta?.cartDelivery)?.meta?.cartDelivery
  const [customer, setCustomer] = useState(() => ({
    name: savedOrderCheckout?.customer?.recipient || savedOrderCheckout?.customer?.name || '',
    phone: savedOrderCheckout?.customer?.deliveryPhone || savedOrderCheckout?.customer?.phone || '',
    instagram: savedOrderCheckout?.customer?.instagram || '',
    address: savedOrderCheckout?.customer?.address || '',
    note: savedOrderCheckout?.customer?.note || '',
  }))
  const [deliveryArea, setDeliveryArea] = useState('')
  useEffect(() => {
    if (profile.loading) return
    setCustomer((current) => ({
      ...current,
      name: current.name || profile.data?.recipient || profile.data?.name || user?.displayName || '',
      phone: current.phone || profile.data?.deliveryPhone || profile.data?.phone || '',
      instagram: current.instagram || profile.data?.instagram || '',
      address: current.address || [profile.data?.address, profile.data?.city].filter(Boolean).join(', '),
    }))
    if (profile.data?.area === 'inside' || profile.data?.area === 'outside') {
      setDeliveryArea((current) => current || profile.data.area)
    }
  }, [profile.loading, profile.data, user?.displayName])
  useEffect(() => {
    if (search.get('checkout') === '1' && !hasIncompleteMagazine) setCheckoutOpen(true)
  }, [search, hasIncompleteMagazine])
  const set = (key) => (e) => {
    const val = e.target.value
    setCustomer((current) => ({ ...current, [key]: val }))
    if (key === 'phone') {
      const phoneKey = normalizePhoneKey(val)
      if (phoneKey.length >= 10 && lastAutofillPhoneRef.current !== phoneKey) {
        const match = lookupDeliveryByPhone(val, ownOrders)
        if (match) {
          lastAutofillPhoneRef.current = phoneKey
          const fullAddress = [match.address, match.city].filter(Boolean).join(', ')
          setCustomer((current) => ({
            ...current,
            phone: val,
            name: current.name || match.recipient || match.name || '',
            instagram: current.instagram || (match.instagram ? `@${match.instagram}` : ''),
            address: current.address || fullAddress,
          }))
          if (match.area) setDeliveryArea((current) => current || match.area)
        }
      }
    }
  }
  const savedLocation = savedOrderCheckout?.deliveryInfo?.location || ''
  const needsDeliveryArea = items.length > 0 && !savedLocation
  const deliveryCharge = Number(savedOrderCheckout?.deliveryCharge) || 0
  const rushCharge = Number(savedOrderCheckout?.rushCharge) || 0
  const productDeliveryCharge = needsDeliveryArea ? deliveryFee(deliveryArea, deliverySettings) : 0
  const totalDeliveryCharge = needsDeliveryArea
    ? Math.max(deliveryCharge, productDeliveryCharge)
    : (deliveryCharge || deliveryFee(savedLocation, deliverySettings))
  const selectedAreaLabel = deliveryArea === 'inside' ? 'Inside Dhaka' : deliveryArea === 'outside' ? 'Outside Dhaka' : ''
  const resolvedDeliveryLabel = needsDeliveryArea
    ? (selectedAreaLabel && savedOrderCheckout?.deliveryLabel && !savedOrderCheckout.deliveryLabel.toLowerCase().startsWith(selectedAreaLabel.toLowerCase())
      ? `${selectedAreaLabel} · ${savedOrderCheckout.deliveryLabel}`
      : (selectedAreaLabel || savedOrderCheckout?.deliveryLabel || ''))
    : (savedOrderCheckout?.deliveryLabel || '')
  const placeOrder = async (e) => {
    e.preventDefault()
    if (submitting.current || items.length === 0) return
    if (hasStockOutItems) {
      setSubmitError(`${stockOutItems.map((item) => item.name).join(', ')} is currently out of stock. Please remove it from your cart to place your order.`)
      return
    }
    if (hasIncompleteMagazine) {
      beginCheckout()
      return
    }
    if (firebaseConfigured && !user) {
      navigate(`/account?next=${encodeURIComponent('/cart?checkout=1')}`)
      return
    }
    if (instagramProblem(customer.instagram)) { setCheckoutOpen(true); setSubmitError(`Instagram username: ${instagramProblem(customer.instagram)}`); return }
    if (needsDeliveryArea && !deliveryArea) { setCheckoutOpen(true); setSubmitError('Select Inside Dhaka or Outside Dhaka.'); return }
    submitting.current = true
    setSubmitError('')
    submissionKey.current ??= globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`

    try {
      const orderCustomer = savedOrderCheckout?.customer
        ? { ...savedOrderCheckout.customer, recipient: customer.name, deliveryPhone: customer.phone, instagram: cleanInstagram(customer.instagram), address: customer.address, note: customer.note || savedOrderCheckout.customer.note }
        : { ...customer, instagram: cleanInstagram(customer.instagram), recipient: customer.name, deliveryPhone: customer.phone }
      const order = await ordersApi.place(buildOrder({
        id: '',
        cartItems: items,
        customer: orderCustomer,
        extras: savedOrderCheckout ? {
          deliveryCharge: totalDeliveryCharge,
          rushCharge,
          deliveryLabel: resolvedDeliveryLabel || savedOrderCheckout.deliveryLabel,
          deliveryInfo: { ...savedOrderCheckout.deliveryInfo, ...(needsDeliveryArea ? { location: deliveryArea, locationLabel: selectedAreaLabel } : {}) },
        } : needsDeliveryArea ? {
          deliveryCharge: totalDeliveryCharge,
          deliveryLabel: selectedAreaLabel,
          deliveryInfo: { location: deliveryArea, locationLabel: selectedAreaLabel },
        } : {},
      }), submissionKey.current)
      await photoStore.removeFiles(order.items.flatMap((item) => item.photos?.files ?? []))
      setPlaced(order)
    } catch {
      setSubmitError('We could not save your order. Your cart is still here; please try again.')
      submitting.current = false
      return
    }
    clear()
    submitting.current = false
  }
  const beginCheckout = () => {
    if (hasStockOutItems) {
      setSubmitError(`${stockOutItems.map((item) => item.name).join(', ')} is currently out of stock. Please remove it from your cart to continue.`)
      return
    }
    if (hasIncompleteMagazine) {
      const draftParams = incompleteOrder.meta?.draftId
        ? `&draft=${encodeURIComponent(incompleteOrder.meta.draftId)}&step=${incompleteOrder.meta.draftStep || 1}`
        : incompleteOrder.kind === 'magazine' ? `&size=${encodeURIComponent(incompleteOrder.optionId)}` : `&pages=${encodeURIComponent(incompleteOrder.meta?.pages || 12)}`
      const productPath = incompleteOrder.kind === 'song-book' ? 'song-books' : 'magazines'
      navigate(`/${productPath}/${incompleteOrder.id}/order?mode=cart${draftParams}&cartItemKey=${encodeURIComponent(incompleteOrder.key)}`)
      return
    }
    setCheckoutOpen(true)
  }

  return (
    <div className="bg-cream py-8 sm:py-12">
      <Container>
        <h1 className="mt-8 font-serif text-4xl sm:text-5xl">
          {placed ? 'Thank you' : 'Your Cart'} {!placed && count > 0 && <span className="text-2xl text-ink/40">({count})</span>}
        </h1>

        {!placed && draftList.some((draft) => !items.some((item) => item.meta?.draftId === draft.id)) && <SavedDrafts drafts={draftList.filter((draft) => !items.some((item) => item.meta?.draftId === draft.id))} magazines={magazines.data ?? []} songBooks={songBooks.data ?? []} onRemove={removeDraft} />}

        {placed ? (
          <Placed order={placed} />
        ) : items.length === 0 ? (
          draftList.length === 0 && <EmptyCart />
        ) : (
          <div className="mt-8 grid items-start gap-8 lg:grid-cols-[1.5fr_1fr]">
            <div className="min-w-0">
              {hasStockOutItems && (
                <StockOutBanner
                  title="Stock Out item in your cart"
                  note={`${stockOutItems.map((item) => item.name).join(', ')} is currently out of stock. Remove it to continue placing your order.`}
                  className="mb-4"
                />
              )}
              <ul className="overflow-hidden rounded-2xl border border-sand bg-white shadow-sm">
                {items.map((i) => {
                  const stockKey = stockKeyForCartItem(i)
                  const stockOut = isCartItemUnavailable(i)
                  return <Line key={i.key} item={i} stockOut={stockOut} stockNote={stockOut ? noteFor(stockKey) : ''} />
                })}
              </ul>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <Link to="/magazines" className="text-sm font-medium text-brand hover:underline">
                  ← Continue shopping
                </Link>
                <button
                  onClick={() => window.confirm('Remove everything from your cart?') && clear()}
                  className="text-sm text-ink/50 hover:text-red-500"
                >
                  Clear cart
                </button>
              </div>
            </div>

            <form onSubmit={placeOrder} className="space-y-5 rounded-2xl border border-sand bg-white p-6 shadow-sm lg:sticky lg:top-6">
              <h2 className="font-serif text-2xl">Order summary</h2>
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-ink/60">Subtotal</dt>
                  <dd className="font-semibold">{formatPrice(subtotal)}</dd>
                </div>
                {savings > 0 && (
                  <div className="flex justify-between text-green-700">
                    <dt>You save</dt>
                    <dd>{formatPrice(savings)}</dd>
                  </div>
                )}
                {resolvedDeliveryLabel && <div className="flex justify-between"><dt className="text-ink/60">Selected delivery</dt><dd className="text-right">{resolvedDeliveryLabel}</dd></div>}
                {totalDeliveryCharge > 0 && <div className="flex justify-between"><dt className="text-ink/60">Delivery charge</dt><dd>{formatPrice(totalDeliveryCharge)}</dd></div>}
                {rushCharge > 0 && <div className="flex justify-between"><dt className="text-ink/60">Rush delivery</dt><dd>{formatPrice(rushCharge)}</dd></div>}
                {!resolvedDeliveryLabel && <div className="flex justify-between">
                  <dt className="text-ink/60">Delivery</dt>
                  <dd className="text-right text-ink/60">Select area at checkout</dd>
                </div>}
                <div className="flex justify-between border-t border-sand pt-3 text-lg">
                  <dt className="font-semibold">Total</dt>
                  <dd className="font-extrabold">{formatPrice(subtotal + totalDeliveryCharge + rushCharge)}</dd>
                </div>
              </dl>
              {settings.deliveryNote && <p className="text-xs leading-5 text-ink/50">{settings.deliveryNote}</p>}

              {checkoutOpen ? <div className="space-y-3 border-t border-sand pt-5">
                <p className="font-semibold">Delivery information</p>
                <input className={inputClass} type="tel" placeholder="Delivery phone number" required value={customer.phone} onChange={set('phone')} />
                <input className={inputClass} placeholder="Recipient name" required value={customer.name} onChange={set('name')} />
                <input className={inputClass} placeholder="Instagram username (e.g. @yourname)" aria-label="Instagram username" autoComplete="off" autoCapitalize="none" required value={customer.instagram} onChange={set('instagram')} />
                <textarea className={inputClass} rows={3} placeholder="Delivery address" required value={customer.address} onChange={set('address')} />
                {needsDeliveryArea && <label className="block text-sm font-medium">Delivery area <span className="text-red-600">*</span><span className="relative mt-1 block"><select aria-label="Delivery area" required value={deliveryArea} onChange={(event) => { setDeliveryArea(event.target.value); setSubmitError('') }} className={`${inputClass} appearance-none pr-10`}><option value="">Select delivery area</option><option value="inside">Inside Dhaka — {formatPrice(deliveryFee('inside', deliverySettings))}</option><option value="outside">Outside Dhaka — {formatPrice(deliveryFee('outside', deliverySettings))}</option></select><ChevronDown aria-hidden="true" size={17} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6B665C]" /></span></label>}
                <input className={inputClass} placeholder="Delivery note (optional)" value={customer.note} onChange={set('note')} />
              </div> : <div className="border-t border-sand pt-5"><Button type="button" disabled={hasStockOutItems} className="w-full gap-2 shadow-lg disabled:cursor-not-allowed disabled:opacity-60" onClick={beginCheckout}><ShoppingBag size={18} /> {hasStockOutItems ? 'Remove Stock Out items to order' : hasIncompleteMagazine ? `Continue ${incompleteOrder.kind === 'song-book' ? 'Song Book' : 'magazine'} order` : 'Place order'}</Button></div>}

              {submitError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{submitError}</p>}

              {checkoutOpen && <Button type="submit" disabled={hasStockOutItems} className="w-full gap-2 shadow-lg disabled:cursor-not-allowed disabled:opacity-60">
                <ShoppingBag size={18} /> {hasStockOutItems ? 'Remove Stock Out items to order' : firebaseConfigured && !user ? 'Sign in to place order' : 'Place order'}
              </Button>}
              <p className="text-center text-xs text-ink/50">
                Your order is confirmed as soon as you place it — no separate confirmation message will be sent right away.
              </p>
            </form>
          </div>
        )}
      </Container>
    </div>
  )
}
