import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, ChevronDown, ImagePlus, ShoppingBag, Trash2 } from 'lucide-react'
import Container from '../../shared/ui/Container'
import Button from '../../shared/ui/Button'
import useAsync from '../../shared/hooks/useAsync'
import useProductStock from '../../shared/hooks/useProductStock'
import useDeliveryCharges from '../../shared/hooks/useDeliveryCharges'
import useDeliveryPhoneAutofill from '../../shared/hooks/useDeliveryPhoneAutofill'
import { StockOutOrderBlock } from '../../shared/ui/StockOutNotice'
import { isItemInactive } from '../../shared/utils/productStock'
import { getWishCard, ordersApi } from '../../shared/services/contentService'
import { useAuth } from '../../shared/context/AuthContext'
import { useCart } from '../../shared/context/CartContext'
import { buildOrder } from '../../shared/utils/orders'
import InvoiceButton from '../../shared/invoice/InvoiceButton'
import OrderConfirmationNotes from '../../shared/ui/OrderConfirmationNotes'
import { formatPrice } from '../../shared/utils/format'
import { inputClass } from '../../admin/classes'
import { cleanInstagram, instagramProblem } from '../order/lib/validation'
import { photoStore } from '../order/lib/photoStore'
import { deliveryFee, orderImageType } from '../../shared/utils/manualOrderRules'
import { availableSizes, giftCardPrice } from '../gift-card/sizes'

const deliveryAreaLabel = (area) => area === 'inside' ? 'Inside Dhaka' : area === 'outside' ? 'Outside Dhaka' : ''
const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`

export default function WishCardOrderPage() {
  const deliverySettings = useDeliveryCharges()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { add: addToCart } = useCart()
  const { user } = useAuth()
  const { tryAutofill } = useDeliveryPhoneAutofill(user?.uid)
  const { data: card, loading } = useAsync(() => getWishCard(), [])
  const { loading: stockLoading, isStockOut, noteFor } = useProductStock()
  const cartMode = params.get('mode') === 'cart'
  const [sizeId, setSizeId] = useState(params.get('size') || '')
  const [photo, setPhoto] = useState(null)
  const [note, setNote] = useState('')
  const [customer, setCustomer] = useState({ name: '', phone: '', instagram: '', address: '' })
  const [deliveryArea, setDeliveryArea] = useState('')
  const [placing, setPlacing] = useState(false)
  const [error, setError] = useState('')
  const [placedOrder, setPlacedOrder] = useState(null)
  const [step, setStep] = useState(0)
  const inputRef = useRef(null)
  const photoKey = useRef(`wish-card-${uid()}`)
  const requestKey = useRef(uid())

  if (loading || stockLoading) return <p className="py-32 text-center text-ink/60">Loading…</p>
  if ((isStockOut('wishCards') || isItemInactive(card)) && !placedOrder) return <StockOutOrderBlock productName={card?.title || 'Wish Cards'} note={noteFor('wishCards')} backTo="/wish-card" backLabel="Back to Wish Card" />
  const sizes = card ? availableSizes(card) : []
  if (!card || !sizes.length) return <div className="py-24 text-center">The Wish Card is unavailable right now. <Link className="text-brand underline" to="/">Go home</Link></div>
  const size = sizes.find((row) => row.id === sizeId) ?? sizes[0]
  const price = giftCardPrice(card, size.id)

  const setField = (field) => (event) => {
    const val = event.target.value
    setCustomer((current) => ({ ...current, [field]: val }))
    if (field === 'phone') {
      tryAutofill(val, (match) => {
        const fullAddress = [match.address, match.city].filter(Boolean).join(', ')
        setCustomer((current) => ({
          ...current,
          phone: val,
          name: current.name || match.recipient || match.name || '',
          instagram: current.instagram || (match.instagram ? `@${match.instagram}` : ''),
          address: current.address || fullAddress,
        }))
        if (match.area) setDeliveryArea((current) => current || match.area)
      })
    }
  }
  const addPhoto = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!orderImageType(file) || file.size > 100 * 1024 * 1024) { setError('Choose a valid image up to 100 MB.'); return }
    const previous = photoStore.list(photoKey.current)
    if (previous.length) photoStore.remove(photoKey.current, previous[0].id)
    photoStore.add(photoKey.current, [file], { allowDuplicates: true })
    setPhoto(photoStore.list(photoKey.current)[0] ?? null)
    setError('')
  }

  const placeOrder = async (event) => {
    event.preventDefault()
    if (placing) return
    if (!photo) { setError('Please upload the picture for your Wish Card.'); inputRef.current?.focus(); return }
    if (!cartMode && step === 0) { setError(''); setStep(1); window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    if (!cartMode && instagramProblem(customer.instagram)) { setError(`Instagram username: ${instagramProblem(customer.instagram)}`); return }
    if (!cartMode && !deliveryArea) { setError('Select Inside Dhaka or Outside Dhaka.'); return }
    setPlacing(true)
    setError('')
    try {
      await photoStore.flush([photoKey.current])
      const uploaded = photoStore.list(photoKey.current)
      const details = [
        { label: 'Size', value: `${size.label} (${size.cm})` },
        { label: 'Wish Card picture', value: photo.name },
      ]
      const line = {
        kind: 'wish-card', id: card.id, name: card.title, image: card.image,
        optionId: `wish-card-${size.id}`, optionLabel: `${size.label} · ${size.cm}`,
        price, qty: 1, ...(note.trim() ? { note: note.trim() } : {}), details,
        meta: { size: size.id, cartConfigId: uid() },
        photos: { count: uploaded.length, files: uploaded.map(({ id, name, size: fileSize, type, storageKey }) => ({ id, name, size: fileSize, type, storageKey })) },
      }
      if (cartMode) { addToCart(line); navigate('/cart'); return }
      const order = await ordersApi.place(buildOrder({
        id: '', cartItems: [line],
        customer: { ...customer, instagram: cleanInstagram(customer.instagram), uid: user?.uid || '', email: user?.email || '' },
        extras: { deliveryCharge: deliveryFee(deliveryArea, deliverySettings), deliveryLabel: `${deliveryAreaLabel(deliveryArea)} · Delivery details received`, deliveryInfo: { location: deliveryArea, locationLabel: deliveryAreaLabel(deliveryArea) } },
      }), requestKey.current)
      setPlacedOrder(order)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not place the order. Please try again.')
    } finally { setPlacing(false) }
  }

  return <div className="min-h-screen bg-cream pb-16 pt-6 sm:pt-10"><Container>
    {placedOrder ? <section className="mx-auto mt-12 max-w-xl rounded-3xl border border-sand bg-white p-6 text-center shadow-sm sm:p-8">
      <CheckCircle2 className="mx-auto text-green-600" size={44} />
      <h1 className="mt-4 font-serif text-3xl">Your order has been placed</h1>
      <p className="mt-2 text-sm text-ink/60">Order ID: <strong className="text-ink">{placedOrder.id}</strong></p>
      <OrderConfirmationNotes order={placedOrder} total={placedOrder.total} showAdvance={false} showDraftNotice={false} className="mt-5" />
      <InvoiceButton order={placedOrder} className="mt-6 justify-center" />
      <Button className="mt-6" onClick={() => navigate('/account')}>View my orders</Button>
    </section> : <>
      <div className="mt-5"><p className="text-xs font-semibold uppercase tracking-[.16em] text-brand">Wish Card</p><h1 className="mt-1 font-serif text-4xl">{card.title}</h1><p className="mt-2 text-sm text-ink/60">Choose a picture for your card and add any other notes.</p></div>
      {!cartMode && <div role="tablist" aria-label="Order steps" className="mt-6 grid grid-cols-2 gap-1 rounded-xl border border-sand bg-white p-1.5 text-sm font-semibold">
        {['1. Your card', '2. Delivery'].map((label, index) => <button key={label} type="button" role="tab" aria-selected={step === index} onClick={() => { if (index === step) return; if (index === 1 && !photo) { setError('Please upload the Wish Card picture first.'); return } setError(''); setStep(index); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className={`min-h-11 rounded-lg px-3 transition ${step === index ? 'bg-brand text-white shadow-sm' : 'text-ink/60 hover:bg-cream'}`}>{label}</button>)}
      </div>}
      <form onSubmit={placeOrder} className="mt-5 grid w-full min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(300px,.8fr)]">
        <section className="min-w-0 max-w-full space-y-6 rounded-2xl border border-sand bg-white p-4 shadow-sm sm:p-7">
          {step === 0 && <div className="space-y-6">
            <div><h2 className="font-serif text-2xl">Size</h2><div role="radiogroup" aria-label="Size" className="mt-3 grid grid-cols-2 gap-2.5">
              {sizes.map((row) => { const on = row.id === size.id; return <button key={row.id} type="button" role="radio" aria-checked={on} onClick={() => setSizeId(row.id)} className={`rounded-xl border-2 px-3 py-3 text-left transition ${on ? 'border-brand bg-cream shadow-sm' : 'border-sand bg-white hover:border-brand/40'}`}><span className="block font-serif text-xl">{row.label}</span><span className="block text-xs text-ink/60">{row.cm}</span><span className="mt-1 block text-sm font-bold">{formatPrice(giftCardPrice(card, row.id))}</span></button> })}
            </div></div>
            <div className="border-t border-sand pt-6"><h2 className="font-serif text-2xl">Your card</h2><p className="mt-1 text-sm text-ink/60">Upload one picture to print on your Wish Card.</p>
              <div className="mt-4 space-y-4">
                <div><p className="mb-1.5 text-sm font-medium">Picture <span className="text-red-600">*</span></p><input ref={inputRef} type="file" accept="image/*,.heic,.heif" className="sr-only" onChange={addPhoto} />{photo ? <div className="flex items-center gap-3 rounded-xl border border-sand p-3"><img src={photo.url} alt={photo.name} className="size-20 rounded-lg object-cover" /><span className="min-w-0 flex-1 truncate text-sm">{photo.name}</span><button type="button" aria-label="Remove picture" onClick={() => { photoStore.remove(photoKey.current, photo.id); setPhoto(null) }} className="grid size-9 place-items-center rounded-full bg-cream"><Trash2 size={16} /></button></div> : <button type="button" onClick={() => inputRef.current?.click()} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand/30 bg-cream px-4 text-sm font-semibold text-brand hover:border-brand"><ImagePlus size={18} /> Upload picture for your card</button>}</div>
                <label className="block text-sm font-medium">Other notes <span className="font-normal text-ink/50">(optional)</span><textarea rows={3} className={`${inputClass} mt-1`} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Add any other instructions for your Wish Card" /></label>
              </div>
            </div>
          </div>}
          {!cartMode && step === 1 && <div><h2 className="font-serif text-2xl">Delivery information</h2><p className="mb-4 mt-1 text-sm text-ink/60">We’ll contact you to confirm delivery.</p><div className="space-y-3">
            <input className={inputClass} placeholder="Full name" autoComplete="name" required value={customer.name} onChange={setField('name')} />
            <input className={inputClass} type="tel" placeholder="WhatsApp / phone number" autoComplete="tel" required value={customer.phone} onChange={setField('phone')} />
            <input className={inputClass} placeholder="Instagram username (e.g. @yourname)" aria-label="Instagram username" autoComplete="off" autoCapitalize="none" required value={customer.instagram} onChange={setField('instagram')} />
            <textarea className={inputClass} rows={4} placeholder="Full delivery address" autoComplete="street-address" required value={customer.address} onChange={setField('address')} />
            <label className="block text-sm font-medium">Delivery area <span className="text-red-600">*</span><span className="relative mt-1 block"><select aria-label="Delivery area" required value={deliveryArea} onChange={(event) => setDeliveryArea(event.target.value)} className={`${inputClass} appearance-none pr-10`}><option value="">Select an area</option><option value="inside">Inside Dhaka · {formatPrice(deliveryFee('inside', deliverySettings))}</option><option value="outside">Outside Dhaka · {formatPrice(deliveryFee('outside', deliverySettings))}</option></select><ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink/50" /></span></label>
          </div></div>}
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <div className="flex gap-3">
            {!cartMode && step === 1 && <Button type="button" variant="outline" disabled={placing} onClick={() => { setError(''); setStep(0); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="shrink-0 px-6">Back</Button>}
            <Button type="submit" disabled={placing} className="w-full gap-2">{placing ? (cartMode ? 'Adding to cart…' : 'Placing order…') : cartMode ? <>Add to Cart <ShoppingBag size={17} /></> : step === 0 ? <>Continue to delivery <ArrowRight size={17} /></> : <>Place order <ShoppingBag size={17} /></>}</Button>
          </div>
        </section>
        <aside className="min-w-0 max-w-full rounded-2xl border border-sand bg-white p-4 shadow-sm sm:p-6 lg:sticky lg:top-6"><h2 className="font-serif text-2xl">Order summary</h2>
          <div className="mt-5 flex items-center gap-3 border-b border-sand pb-5"><div className="size-16 shrink-0 overflow-hidden rounded-xl bg-cream"><img src={card.image} alt={card.title} className="size-full object-cover" /></div><div className="min-w-0 flex-1"><p className="font-semibold">{card.title}</p><p className="text-sm text-ink/60">{size.label} · {size.cm}</p></div><p className="font-semibold">{formatPrice(price)}</p></div>
          <div className="mt-4 flex justify-between text-sm"><span className="text-ink/60">Delivery {deliveryArea ? `(${deliveryAreaLabel(deliveryArea)})` : ''}</span><span>{cartMode ? 'Set at cart checkout' : deliveryArea ? formatPrice(deliveryFee(deliveryArea, deliverySettings)) : 'Select an area'}</span></div>
          <div className="mt-4 flex justify-between border-t border-sand pt-4 text-lg"><span className="font-semibold">Total</span><span className="font-extrabold">{formatPrice(price + (cartMode ? 0 : deliveryFee(deliveryArea, deliverySettings)))}</span></div>
        </aside>
      </form>
    </>}
  </Container></div>
}
