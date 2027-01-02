import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, ChevronDown, ImagePlus, ShoppingBag, Trash2 } from 'lucide-react'
import Container from '../../shared/ui/Container'
import Button from '../../shared/ui/Button'
import useAsync from '../../shared/hooks/useAsync'
import useProductStock from '../../shared/hooks/useProductStock'
import useDeliveryCharges from '../../shared/hooks/useDeliveryCharges'
import useDeliveryPhoneAutofill from '../../shared/hooks/useDeliveryPhoneAutofill'
import { StockOutOrderBlock } from '../../shared/ui/StockOutNotice'
import { isItemInactive } from '../../shared/utils/productStock'
import { getMiniMagazine, ordersApi } from '../../shared/services/contentService'
import { useAuth } from '../../shared/context/AuthContext'
import { useCart } from '../../shared/context/CartContext'
import { buildOrder } from '../../shared/utils/orders'
import InvoiceButton from '../../shared/invoice/InvoiceButton'
import OrderConfirmationNotes from '../../shared/ui/OrderConfirmationNotes'
import { formatPrice } from '../../shared/utils/format'
import { deliveryFee, orderImageType } from '../../shared/utils/manualOrderRules'
import { inputClass } from '../../admin/classes'
import { cleanInstagram, instagramProblem } from '../order/lib/validation'
import { photoStore } from '../order/lib/photoStore'
import { photoRule } from './photoRule'

const deliveryAreaLabel = (area) => area === 'inside' ? 'Inside Dhaka' : area === 'outside' ? 'Outside Dhaka' : ''
const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`

export default function MiniMagazineOrderPage() {
  const deliverySettings = useDeliveryCharges()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { add: addToCart } = useCart()
  const { user } = useAuth()
  const { tryAutofill } = useDeliveryPhoneAutofill(user?.uid)
  const itemId = params.get('item') || ''
  const { data: item, loading } = useAsync(() => getMiniMagazine(itemId), [itemId])
  const { loading: stockLoading, isStockOut, noteFor } = useProductStock()
  const cartMode = params.get('mode') === 'cart'
  const [photos, setPhotos] = useState([])
  const [note, setNote] = useState('')
  const [cover, setCover] = useState({ front: '', back: '' })
  const [customer, setCustomer] = useState({ name: '', phone: '', instagram: '', address: '' })
  const [deliveryArea, setDeliveryArea] = useState('')
  const [placing, setPlacing] = useState(false)
  const [error, setError] = useState('')
  const [placedOrder, setPlacedOrder] = useState(null)
  const inputRef = useRef(null)
  const photoKey = useRef(`mini-magazine-${uid()}`)
  const requestKey = useRef(uid())

  if (loading || stockLoading) return <p className="py-32 text-center text-ink/60">Loading…</p>
  if ((isStockOut('miniMagazines') || isItemInactive(item)) && !placedOrder) return <StockOutOrderBlock productName={item?.title || 'Mini Pocket Magazines'} note={noteFor('miniMagazines')} backTo="/mini-magazines" backLabel="Back to Mini Magazines" />
  if (!item) return <div className="py-24 text-center">This mini pocket magazine is unavailable. <Link className="text-brand underline" to="/mini-magazines">Go back</Link></div>
  const rule = photoRule(item)
  const price = Number(item.price) || 0

  const addPhotos = (event) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (!files.length) return
    const valid = files.filter((file) => orderImageType(file) && file.size <= 100 * 1024 * 1024)
    const remaining = rule.max ? Math.max(0, rule.max - photoStore.list(photoKey.current).length) : valid.length
    const result = photoStore.add(photoKey.current, valid.slice(0, remaining), { allowDuplicates: true })
    setPhotos([...photoStore.list(photoKey.current)])
    const rejected = files.length - valid.length
    const overLimit = Math.max(0, valid.length - remaining)
    setError(rejected || overLimit ? `${result.added.length} photo${result.added.length === 1 ? '' : 's'} added. ${[rejected ? `${rejected} invalid or over 100 MB` : '', overLimit ? `${overLimit} skipped (limit is ${rule.max} photos)` : ''].filter(Boolean).join(', ')}.` : '')
  }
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

  const placeOrder = async (event) => {
    event.preventDefault()
    if (placing) return
    const selected = photoStore.list(photoKey.current)
    const problem = rule.check(selected.length)
    if (problem) { setError(problem); return }
    if (!selected.some((photo) => photo.id === cover.front)) { setError('Choose which photo goes on the front cover.'); return }
    if (!selected.some((photo) => photo.id === cover.back)) { setError('Choose which photo goes on the back cover.'); return }
    if (cover.front === cover.back) { setError('Front and back covers must be different photos.'); return }
    if (!cartMode && instagramProblem(customer.instagram)) { setError(`Instagram username: ${instagramProblem(customer.instagram)}`); return }
    if (!cartMode && !deliveryArea) { setError('Select Inside Dhaka or Outside Dhaka.'); return }
    setPlacing(true)
    setError('')
    try {
      await photoStore.flush([photoKey.current])
      const uploaded = photoStore.list(photoKey.current)
      const line = {
        kind: 'product', id: item.id, name: item.title, image: item.image,
        optionId: 'mini-pocket-magazine', optionLabel: `8 pages · ${uploaded.length} photos`,
        price, qty: 1, ...(note.trim() ? { note: note.trim() } : {}),
        meta: { pages: 8, photoMin: rule.min, photoMax: rule.max, cartConfigId: uid() },
        photos: { count: uploaded.length, front: uploaded.find((photo) => photo.id === cover.front)?.name ?? '', back: uploaded.find((photo) => photo.id === cover.back)?.name ?? '', frontId: cover.front, backId: cover.back, files: uploaded.map(({ id, name, size, type, storageKey }) => ({ id, name, size, type, storageKey })) },
      }
      if (cartMode) { addToCart(line); navigate('/cart'); return }
      const order = await ordersApi.place(buildOrder({
        id: '',
        cartItems: [line],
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
      <div className="mt-5"><p className="text-xs font-semibold uppercase tracking-[.16em] text-brand">Mini Pocket Magazine · 8 pages</p><h1 className="mt-1 font-serif text-4xl">{item.title}</h1><p className="mt-2 text-sm text-ink/60">{rule.summary}</p></div>
      <form onSubmit={placeOrder} className="mt-7 grid w-full min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(300px,.8fr)]">
        <section className="min-w-0 max-w-full space-y-6 rounded-2xl border border-sand bg-white p-4 shadow-sm sm:p-7">
          <div>
            <h2 className="font-serif text-2xl">Your photos</h2>
            <input ref={inputRef} type="file" accept="image/*,.heic,.heif" multiple className="sr-only" onChange={addPhotos} />
            {photos.length > 0 && <div className="mt-4 flex w-full min-w-0 gap-2.5 overflow-x-auto pb-2">{photos.map((photo) => <div key={photo.id} className="relative w-24 shrink-0 overflow-hidden rounded-lg border border-sand bg-cream sm:w-28">
              {photo.url && <img src={photo.url} alt={photo.name} className="aspect-square w-full object-cover" />}
              <p className="truncate px-2 py-1.5 text-xs" title={photo.name}>{photo.name}</p>
              <div className="flex gap-1 px-1.5 pb-1.5">{[['front', 'Front'], ['back', 'Back']].map(([key, label]) => <button key={key} type="button" aria-pressed={cover[key] === photo.id} aria-label={`Use ${photo.name} for ${label.toLowerCase()} cover`} onClick={() => setCover((current) => ({ ...current, [key]: current[key] === photo.id ? '' : photo.id }))} className={`min-h-8 flex-1 rounded-md border text-[11px] font-semibold ${cover[key] === photo.id ? 'border-brand bg-brand text-white' : 'border-sand text-ink/70 hover:bg-white'}`}>{label}</button>)}</div>
              <button type="button" aria-label={`Remove ${photo.name}`} onClick={() => { photoStore.remove(photoKey.current, photo.id); setPhotos([...photoStore.list(photoKey.current)]); setCover((current) => ({ front: current.front === photo.id ? '' : current.front, back: current.back === photo.id ? '' : current.back })) }} className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-full bg-white/95 shadow"><Trash2 size={14} /></button>
            </div>)}</div>}
            <button type="button" onClick={() => inputRef.current?.click()} className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-brand/30 bg-cream px-4 text-sm font-semibold text-brand hover:border-brand"><ImagePlus size={18} /> Upload your photos</button>
            <p className="mt-2 text-xs text-ink/50">Selected: {photos.length}{rule.max ? ` / ${rule.max}` : ''} photos (minimum {rule.min}). Photos are kept exactly as you upload them. Each image can be up to 100 MB.</p>
            <p className="mt-1 text-xs font-medium text-brand">Under each photo, tap <strong>Front</strong> or <strong>Back</strong> to choose the cover photos.{cover.front || cover.back ? ` Front: ${cover.front ? 'chosen' : 'not chosen'} · Back: ${cover.back ? 'chosen' : 'not chosen'}.` : ''}</p>
          </div>
          <label className="block text-sm font-medium">Notes <span className="font-normal text-ink/50">(optional)</span><textarea rows={3} className={`${inputClass} mt-1`} value={note} onChange={(event) => setNote(event.target.value)} /></label>
          {!cartMode && <div className="border-t border-sand pt-6"><h2 className="font-serif text-2xl">Delivery information</h2><p className="mb-4 mt-1 text-sm text-ink/60">We’ll contact you to confirm delivery.</p><div className="space-y-3">
            <input className={inputClass} placeholder="Full name" autoComplete="name" required value={customer.name} onChange={setField('name')} />
            <input className={inputClass} type="tel" placeholder="WhatsApp / phone number" autoComplete="tel" required value={customer.phone} onChange={setField('phone')} />
            <input className={inputClass} placeholder="Instagram username (e.g. @yourname)" aria-label="Instagram username" autoComplete="off" autoCapitalize="none" required value={customer.instagram} onChange={setField('instagram')} />
              <textarea className={inputClass} rows={4} placeholder="Full delivery address" autoComplete="street-address" required value={customer.address} onChange={setField('address')} />
            <label className="block text-sm font-medium">Delivery area <span className="text-red-600">*</span><span className="relative mt-1 block"><select aria-label="Delivery area" required value={deliveryArea} onChange={(event) => setDeliveryArea(event.target.value)} className={`${inputClass} appearance-none pr-10`}><option value="">Select an area</option><option value="inside">Inside Dhaka · {formatPrice(deliveryFee('inside', deliverySettings))}</option><option value="outside">Outside Dhaka · {formatPrice(deliveryFee('outside', deliverySettings))}</option></select><ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink/50" /></span></label>
          </div></div>}
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <Button type="submit" disabled={placing} className="w-full gap-2">{placing ? (cartMode ? 'Adding to cart…' : 'Placing order…') : (cartMode ? 'Add to Cart' : 'Place order')} <ShoppingBag size={17} /></Button>
        </section>
        <aside className="min-w-0 max-w-full rounded-2xl border border-sand bg-white p-4 shadow-sm sm:p-6 lg:sticky lg:top-6">
          <h2 className="font-serif text-2xl">Order summary</h2>
          <div className="mt-5 flex items-center gap-3 border-b border-sand pb-5"><div className="size-16 shrink-0 overflow-hidden rounded-xl bg-cream"><img src={item.image} alt={item.title} className="size-full object-cover" /></div><div className="min-w-0 flex-1"><p className="font-semibold">{item.title}</p><p className="text-sm text-ink/60">{photos.length} photo{photos.length === 1 ? '' : 's'}</p></div><p className="font-semibold">{formatPrice(price)}</p></div>
          <div className="mt-4 flex justify-between text-sm"><span className="text-ink/60">Delivery {deliveryArea ? `(${deliveryAreaLabel(deliveryArea)})` : ''}</span><span>{cartMode ? 'Set at cart checkout' : deliveryArea ? formatPrice(deliveryFee(deliveryArea, deliverySettings)) : 'Select an area'}</span></div>
          <div className="mt-4 flex justify-between border-t border-sand pt-4 text-lg"><span className="font-semibold">Total</span><span className="font-extrabold">{formatPrice(price + (cartMode ? 0 : deliveryFee(deliveryArea, deliverySettings)))}</span></div>
        </aside>
      </form>
    </>}
  </Container></div>
}
