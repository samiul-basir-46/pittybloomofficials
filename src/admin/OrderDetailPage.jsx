import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, Copy, Instagram, Mail, MapPin, MessageCircle, Package, Pencil, Send, ShieldAlert, Trash2, UserRound, X } from 'lucide-react'
import useAsync from '../shared/hooks/useAsync'
import { addonsApi, getMagazines, getOrderSettings, ordersApi } from '../shared/services/contentService'
import { formatPrice } from '../shared/utils/format'
import { itemDisplayQty } from '../shared/utils/orders'
import { whatsappNumber } from '../shared/utils/social'
import { getUrgency } from '../shared/utils/urgency'
import { LEVEL_STYLE, StatusBadge, UrgencyPill, when } from './orderUi'
import { cityText, formatOrderSummary } from './orderSummary'
import { photoStore } from '../pages/order/lib/photoStore'
import { adminAuth } from '../shared/services/firebaseClient'
import { longDate } from '../pages/order/lib/pricing'
import { createSteadfastConsignment, normalizeBangladeshPhone, refreshSteadfastStatus } from './steadfastApi'
import { dispatchOrder, hasManualOrderAddress, hasShipment, isManualAdminOrder } from './dispatchFlow'
import { safeSteadfastTrackingUrl } from '../shared/utils/steadfastTracking'
import { downloadPhotoZip } from './photoZip'
import { copyText } from './clipboard'
import InvoiceButton from '../shared/invoice/InvoiceButton'
import { paymentSummaryFor } from '../shared/utils/advancePayment'
import { syncOrderPaymentFields } from '../shared/services/advancePaymentService'
import PhotoGallery from './order-detail/PhotoGallery'
import OrderItemCard, { DetailCard as Card, LabelValue } from './order-detail/OrderItemCard'
import { CourierShipmentCard, WebhookHistoryCard } from './order-detail/SteadfastTrackingSection'
import { DispatchModal, EditOrderModal, ManualAddressModal } from './order-detail/OrderDetailModals'

export { PhotoGallery }

const safeFilenamePart = (value) => String(value || '').normalize('NFKC').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '').trim().replace(/\s+/g, '-').slice(0, 60)
const isSteadfastUrl = (value) => Boolean(safeSteadfastTrackingUrl(value))

export default function OrderDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state: locationState } = useLocation()
  const listPath = typeof locationState?.from === 'string' && /^\/admin\/(orders|dispatched-orders|completed-orders|cancelled-orders)(\?|$)/.test(locationState.from)
    ? locationState.from
    : '/admin/orders'
  const backLabel = listPath.startsWith('/admin/dispatched-orders')
    ? 'Dispatched orders'
    : listPath.startsWith('/admin/completed-orders')
      ? 'Completed orders'
      : listPath.startsWith('/admin/cancelled-orders')
        ? 'Cancelled orders'
        : 'All orders'

  const orders = useAsync(ordersApi.list)
  const addons = useAsync(addonsApi.list)
  const magazines = useAsync(getMagazines)
  const settingsData = useAsync(getOrderSettings)
  const now = useMemo(() => new Date(), [])
  const [notice, setNotice] = useState({ type: '', text: '' })
  const [noteText, setNoteText] = useState('')
  const [editing, setEditing] = useState(false)
  const [editForm, setEditForm] = useState(null)
  const [addingItem, setAddingItem] = useState(false)
  const [editError, setEditError] = useState('')
  const [zipLoading, setZipLoading] = useState('')
  const [dispatchForm, setDispatchForm] = useState(null)
  const [dispatchError, setDispatchError] = useState('')
  const [addressPrompt, setAddressPrompt] = useState(null)
  const [dispatching, setDispatching] = useState(false)
  const [refreshingStatus, setRefreshingStatus] = useState(false)
  const actionBusyRef = useRef(false)

  useEffect(() => {
    if (!notice.text || notice.type === 'error' || notice.type === 'warn') return undefined
    const timer = window.setTimeout(() => setNotice({ type: '', text: '' }), 4000)
    return () => window.clearTimeout(timer)
  }, [notice])

  const order = orders.data?.find((o) => o.id === id)
  const back = <Link to={listPath} className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:underline"><ArrowLeft size={16} /> {backLabel}</Link>
  if (orders.loading && !orders.data) return <p className="py-10 text-center text-ink/60">Loading…</p>
  if (orders.error || !order) return <div>{back}<div className="rounded-2xl border border-dashed border-sand bg-white py-16 text-center"><p className="font-semibold">{orders.error ? 'The order could not be loaded.' : 'Order not found.'}</p><p className="mt-1 text-sm text-ink/60">{orders.error ? 'Please refresh the page.' : 'It may have been deleted.'}</p></div></div>

  const c = order.customer ?? {}
  const manualOrder = isManualAdminOrder(order)
  const missingManualAddress = manualOrder && !hasManualOrderAddress(order)
  const settings = settingsData.data ?? {}
  const urgency = getUrgency(order, settings, now)
  const allItems = order.items ?? []
  const itemCount = allItems.reduce((sum, item) => sum + itemDisplayQty(item), 0)
  const summary = formatOrderSummary(order, settings, now)

  const changeStatus = async (status) => {
    if (actionBusyRef.current) return false
    actionBusyRef.current = true
    setNotice({ type: '', text: '' })
    try {
      const changedAt = new Date().toISOString()
      await ordersApi.updateStatus(order.id, status, { statusUpdatedAt: changedAt, ...(status === 'Delivered' ? { completedAt: changedAt } : {}) })
      await orders.reload()
      if (status === 'In production') {
        setNotice({ type: 'ok', text: 'Order marked as preparing. Customer tracking has been updated.' })
        return true
      }
      const destination = status === 'Delivered'
        ? '/admin/completed-orders?date=all'
        : status === 'Cancelled'
          ? '/admin/cancelled-orders?date=all'
          : status === 'Shipped'
            ? '/admin/dispatched-orders?date=all'
            : '/admin/orders?date=all'
      navigate(destination)
      return true
    } catch {
      setNotice({ type: 'error', text: 'The status could not be saved. Please try again.' })
      return false
    } finally { actionBusyRef.current = false }
  }

  const saveNote = async () => {
    const text = noteText.trim()
    if (!text || actionBusyRef.current) return
    actionBusyRef.current = true
    const notes = [...(order.adminNotes ?? []), { text, createdAt: new Date().toISOString(), author: 'Admin' }]
    try { await ordersApi.save({ ...order, adminNotes: notes }); await orders.reload(); setNoteText(''); setNotice({ type: 'ok', text: 'Admin note saved.' }) }
    catch { setNotice({ type: 'error', text: 'The note could not be saved. Please try again.' }) }
    finally { actionBusyRef.current = false }
  }

  const closeEditor = () => {
    setEditing(false)
    setAddingItem(false)
    setEditError('')
  }

  const updateEditItem = (editKey, field, value) => {
    setEditForm((curr) => curr && ({
      ...curr,
      editItems: curr.editItems.map((row) => row.editKey === editKey ? { ...row, [field]: value } : row),
    }))
  }

  const removeEditItem = (editKey) => {
    setEditForm((curr) => (!curr || curr.editItems.length <= 1 ? curr : { ...curr, editItems: curr.editItems.filter((row) => row.editKey !== editKey) }))
  }

  const appendEditItem = (newItem) => {
    const editKey = `new-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    setEditForm((curr) => curr && ({
      ...curr,
      editItems: [
        ...curr.editItems,
        { editKey, item: newItem, qty: String(Math.max(1, Number(newItem.qty) || 1)), price: String(newItem.price ?? 0), isNew: true },
      ],
    }))
    setAddingItem(false)
    setEditError('')
  }

  const saveEdit = async (event) => {
    event.preventDefault()
    if (actionBusyRef.current || !editForm) return
    setEditError('')
    if (!editForm.editItems?.length) {
      setEditError('An order must have at least one item.')
      return
    }
    actionBusyRef.current = true
    try {
      const items = editForm.editItems.map((row) => ({
        ...row.item,
        qty: Math.max(1, Math.floor(Number(row.qty) || 1)),
        price: Math.max(0, Number(row.price) || 0),
      }))
      const totals = items.reduce((sum, item) => {
        const key = item.kind === 'magazine' ? 'magazineTotal' : item.kind === 'addon' ? 'addonTotal' : 'otherTotal'
        sum[key] += item.price * (Number(item.qty) || 0)
        return sum
      }, { magazineTotal: 0, addonTotal: 0, otherTotal: 0 })
      const deliveryCharge = Math.max(0, Number(editForm.deliveryCharge) || 0)
      const rushCharge = Math.max(0, Number(editForm.rushCharge) || 0)
      const total = totals.magazineTotal + totals.addonTotal + totals.otherTotal + deliveryCharge + rushCharge
      const advancePaid = Math.min(total, Math.max(0, Number(editForm.advancePaid) || 0))
      const deliveryInfo = { ...(order.deliveryInfo ?? {}), locationLabel: editForm.locationLabel, city: editForm.city, date: editForm.deliveryDate }
      const delivery = [editForm.locationLabel, editForm.deliveryDate ? longDate(editForm.deliveryDate) : ''].filter(Boolean).join(' · ') || order.delivery
      const trackingUrl = String(editForm.trackingUrl || '').trim()
      if (trackingUrl && !isSteadfastUrl(trackingUrl)) {
        setEditError('Use the HTTPS tracking link from Steadfast.')
        setNotice({ type: 'error', text: 'Use the HTTPS tracking link from Steadfast.' })
        return
      }
      const editedStreet = String(editForm.address ?? '').trim()
      const editedCity = String(editForm.city ?? '').trim()
      const editedFullAddress = manualOrder
        ? (editedStreet ? [editedStreet, editedCity].filter(Boolean).join(', ') : '')
        : [editForm.address, editForm.city].filter(Boolean).join(', ')
      await ordersApi.save({
        ...order,
        trackingUrl,
        customer: {
          ...c,
          name: editForm.name,
          phone: editForm.phone,
          whatsapp: editForm.phone,
          instagram: editForm.instagram,
          email: editForm.email,
          note: editForm.note,
          recipient: editForm.recipient,
          deliveryPhone: editForm.deliveryPhone,
          address: editedFullAddress,
          ...(manualOrder ? { deliveryAddress: editedStreet } : {}),
        },
        items,
        ...totals,
        deliveryInfo: { ...deliveryInfo, phone: editForm.deliveryPhone || editForm.phone, ...(manualOrder ? { address: editedStreet } : {}) },
        delivery,
        deliveryCharge,
        rushCharge,
        ...syncOrderPaymentFields({ ...order, items }, total, advancePaid),
        total,
      })
      await orders.reload()
      closeEditor()
      setNotice({ type: 'ok', text: 'Order details updated.' })
    } catch {
      setEditError('Order details could not be saved. Please try again.')
      setNotice({ type: 'error', text: 'Order details could not be saved.' })
    } finally { actionBusyRef.current = false }
  }

  const openEditor = () => {
    const city = order.deliveryInfo?.city ?? ''
    const fullAddress = c.address ?? ''
    const address = city && fullAddress.toLowerCase().endsWith(`, ${city}`.toLowerCase())
      ? fullAddress.slice(0, -(city.length + 2))
      : fullAddress
    setEditForm({
      name: c.name ?? '', phone: c.phone ?? '', instagram: c.instagram ?? '', email: c.email ?? '', note: c.note ?? '',
      recipient: c.recipient ?? '', deliveryPhone: c.deliveryPhone ?? c.phone ?? '', address, city,
      locationLabel: order.deliveryInfo?.locationLabel ?? order.delivery?.split(' · ')[0] ?? '',
      deliveryDate: order.deliveryInfo?.date ?? '',
      trackingUrl: order.trackingUrl ?? '',
      editItems: allItems.map((item, idx) => ({
        editKey: `existing-${idx}-${item.id || 'item'}`,
        item,
        qty: String(Math.max(1, Number(item.qty) || 1)),
        price: String(item.price ?? 0),
        isNew: false,
      })),
      deliveryCharge: String(order.deliveryCharge ?? 0), rushCharge: String(order.rushCharge ?? 0),
      advancePaid: String(order.advancePaid ?? 0),
    })
    setAddingItem(false)
    setEditError('')
    setEditing(true)
  }

  const buildDispatchDraft = (addressOverride = c.address || '') => {
    const phone = String(c.deliveryPhone || c.phone || '').replace(/\D/g, '')
    const localPhone = phone.startsWith('8801') ? phone.slice(2) : phone
    const altBd = c.phone && c.phone !== (c.deliveryPhone || c.phone) ? normalizeBangladeshPhone(c.phone) : ''
    return {
      recipient_name: c.recipient || c.name || '',
      recipient_phone: localPhone,
      alternative_phone: altBd,
      recipient_address: addressOverride,
      cod_amount: String(Math.max(0, (Number(order.total) || 0) - (Number(order.advancePaid) || 0))),
      note: '',
    }
  }

  const openAddressPrompt = () => setAddressPrompt({ address: '', city: order.deliveryInfo?.city ?? '', error: '', saving: false })

  const openDispatch = () => {
    if (missingManualAddress) {
      openAddressPrompt()
      return
    }
    setDispatchError('')
    setDispatchForm(buildDispatchDraft())
  }

  const saveManualAddress = async ({ continueToDispatch = true } = {}) => {
    if (!addressPrompt || addressPrompt.saving || actionBusyRef.current) return
    const street = String(addressPrompt.address || '').trim()
    const city = String(addressPrompt.city || '').trim()
    if (!street) {
      setAddressPrompt((current) => current && ({ ...current, error: 'Please enter the customer\'s delivery address before dispatching.' }))
      return
    }
    actionBusyRef.current = true
    setAddressPrompt((current) => current && ({ ...current, error: '', saving: true }))
    const fullAddress = [street, city].filter(Boolean).join(', ')
    try {
      await ordersApi.save({
        ...order,
        customer: { ...c, address: fullAddress, deliveryAddress: street },
        deliveryInfo: { ...(order.deliveryInfo ?? {}), address: street, city },
      })
      await orders.reload()
      setAddressPrompt(null)
      setNotice({ type: 'ok', text: 'Delivery address saved.' })
      if (continueToDispatch) {
        setDispatchError('')
        setDispatchForm(buildDispatchDraft(fullAddress))
      }
    } catch {
      setAddressPrompt((current) => current && ({ ...current, saving: false, error: 'Could not save the delivery address. Please try again.' }))
    } finally { actionBusyRef.current = false }
  }

  const submitDispatch = async (event) => {
    event.preventDefault()
    if (!dispatchForm || dispatching) return
    setDispatchError('')
    if (manualOrder && !String(dispatchForm.recipient_address || '').trim()) {
      setDispatchError('Delivery address is required before dispatching this manual order.')
      return
    }
    setDispatching(true)
    setNotice({ type: '', text: '' })
    const outcome = await dispatchOrder({ order, form: dispatchForm, email: c.email || '', createConsignment: createSteadfastConsignment, recordShipment: ordersApi.recordShipment })
    try {
      if (outcome.ok) {
        try { await orders.reload() } catch { /* saved; stale list refreshes on next load */ }
        setDispatchForm(null)
        setDispatchError('')
        setNotice({ type: 'ok', text: `Parcel created at Steadfast! Tracking: ${outcome.fields.trackingNumber}${outcome.fields.consignmentId ? ` · Consignment #${outcome.fields.consignmentId}` : ''}.` })
      } else if (outcome.stage === 'validation') {
        setDispatchError(outcome.message)
      } else {
        setNotice({ type: outcome.stage === 'save' ? 'warn' : 'error', text: outcome.message })
        if (outcome.stage !== 'courier') setDispatchForm(null)
      }
    } finally { setDispatching(false) }
  }

  const handleRefreshCourierStatus = async () => {
    if (refreshingStatus) return
    setRefreshingStatus(true)
    setNotice({ type: '', text: '' })
    try {
      const result = await refreshSteadfastStatus(order.id)
      await orders.reload()
      setNotice({
        type: 'ok',
        text: result.changed
          ? `Courier status updated to ${result.courierStatusLabel || result.courierStatus}.`
          : `Status checked — still ${result.courierStatusLabel || result.courierStatus}.`,
      })
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Could not refresh status from Steadfast.' })
    } finally { setRefreshingStatus(false) }
  }

  const remove = async () => {
    if (!window.confirm(`Delete order ${order.id}? This cannot be undone.`)) return
    try { await ordersApi.remove(order.id); navigate(listPath) }
    catch { setNotice({ type: 'error', text: 'The order could not be deleted. Please try again.' }) }
  }

  const addonImage = (item) => addons.data?.find((a) => a.id === item.id)?.image ?? ''

  const downloadPhotos = async (groups, key, filename) => {
    setZipLoading(key)
    setNotice({ type: '', text: '' })
    try {
      await downloadPhotoZip(groups.flatMap(({ photos, folder }) => photos.map((photo) => ({
        ...photo, folder, getBlob: () => photoStore.getBlob(photo.id, photo.storageKey, adminAuth),
      }))), filename)
      if (['New', 'Confirmed'].includes(order.status)) {
        const updated = await changeStatus('In production')
        if (updated) setNotice({ type: 'ok', text: 'Photo ZIP downloaded. Order marked as preparing; customer tracking has been updated.' })
      } else {
        setNotice({ type: 'ok', text: 'Photo ZIP downloaded.' })
      }
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Could not create the photo ZIP.' })
    } finally { setZipLoading('') }
  }

  const subtotal = (Number(order.magazineTotal) || 0) + (Number(order.addonTotal) || 0) + (Number(order.otherTotal) || 0)
  const liveEditTotals = editForm ? (() => {
    const itemsSubtotal = (editForm.editItems ?? []).reduce(
      (sum, row) => sum + Math.max(0, Number(row.price) || 0) * Math.max(1, Math.floor(Number(row.qty) || 1)),
      0,
    )
    const deliveryCharge = Math.max(0, Number(editForm.deliveryCharge) || 0)
    const rushCharge = Math.max(0, Number(editForm.rushCharge) || 0)
    const total = itemsSubtotal + deliveryCharge + rushCharge
    const advancePaid = Math.min(total, Math.max(0, Number(editForm.advancePaid) || 0))
    return { itemsSubtotal, deliveryCharge, rushCharge, total, advancePaid, due: Math.max(0, total - advancePaid), diff: total - (Number(order.total) || 0) }
  })() : null

  const copySummary = async () => {
    const ok = await copyText(summary)
    setNotice(ok ? { type: 'ok', text: 'Production summary copied.' } : { type: 'error', text: 'Could not copy the production summary.' })
  }

  return <div className="pb-8">
    {back}
    <header className="mb-5 flex items-start justify-between gap-2 sm:mb-7 sm:items-end sm:gap-4">
      <div className="min-w-0 flex-1">
        <div className="mb-2 flex flex-wrap items-center gap-2"><StatusBadge status={order.status} /><UrgencyPill urgency={urgency} /></div>
        <h1 className="break-words font-serif text-[1.7rem] leading-tight sm:text-[2.1rem]">Order {order.id}</h1>
        <div className="mt-1 flex items-baseline justify-between gap-2 sm:block">
          <p className="text-xs text-ink/60 sm:text-sm">Placed {when(order.createdAt)}</p>
          <p className="shrink-0 font-serif text-xl font-semibold sm:hidden">{formatPrice(order.total)}</p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-start justify-end gap-2 sm:items-end sm:gap-4">
        <button type="button" title="Copy production summary" aria-label="Copy production summary" onClick={copySummary} className="inline-flex size-10 items-center justify-center rounded-xl border border-sand bg-white text-brand transition hover:bg-cream sm:size-11"><Copy size={17} /></button>
        <InvoiceButton order={order} className="justify-end" />
        <div className="hidden text-right sm:block"><p className="text-xs uppercase tracking-widest text-ink/50">Total amount</p><p className="font-serif text-3xl font-semibold">{formatPrice(order.total)}</p></div>
      </div>
    </header>

    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="order-last space-y-5 xl:order-first">
        <Card title="Customer">
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            <div className="flex min-w-0 gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cream text-brand"><UserRound size={18} /></span><LabelValue label="Customer name">{c.name}</LabelValue></div>
            {c.phone && <div className="flex min-w-0 gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cream text-brand"><MessageCircle size={18} /></span><LabelValue label="WhatsApp"><a href={`https://wa.me/${whatsappNumber(c.phone) || String(c.phone).replace(/\D/g, '')}`} className="text-brand hover:underline">{c.phone}</a></LabelValue></div>}
            {c.instagram && <div className="flex min-w-0 gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cream text-brand"><Instagram size={18} /></span><LabelValue label="Instagram"><a href={`https://instagram.com/${String(c.instagram).replace(/^@/, '')}`} target="_blank" rel="noreferrer" className="text-brand hover:underline">{c.instagram}</a></LabelValue></div>}
            {c.email && <div className="flex min-w-0 gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cream text-brand"><Mail size={18} /></span><LabelValue label="Email"><a href={`mailto:${c.email}`} className="text-brand hover:underline">{c.email}</a></LabelValue></div>}
          </div>
          {c.note && <p className="mt-5 rounded-xl bg-cream p-3 text-sm text-ink/75">{c.note}</p>}
        </Card>

        <Card title={`Ordered items · ${allItems.length}`} aside={<span className="text-xs text-ink/55">{itemCount} units total</span>}>
          <div className="space-y-3">{allItems.map((item, index) => {
            const zipFilename = safeFilenamePart(c.name || c.recipient || 'Order')
            const image = item.kind === 'addon'
              ? addonImage(item)
              : item.kind === 'magazine'
                ? magazines.data?.find((magazine) => magazine.id === item.id)?.image ?? ''
                : ''
            return <OrderItemCard key={`${item.id}-${index}`} item={item} index={index} image={image} zipLoading={zipLoading === `item-${index + 1}`} onDownloadPhotos={() => downloadPhotos([{ photos: item.photos?.files ?? [], folder: '' }], `item-${index + 1}`, zipFilename)} />
          })}</div>
        </Card>

        {order.screenshots?.length > 0 && <Card title="Message screenshots" aside={<span className="text-xs text-ink/55">{order.source}</span>}>
          <div className="flex flex-wrap gap-3">{order.screenshots.map((url, index) => <a key={url} href={url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-sand bg-cream"><img src={url} alt={`Screenshot ${index + 1}`} loading="lazy" className="h-44 w-auto max-w-full object-contain" /></a>)}</div>
        </Card>}

        <Card title="Admin notes" aside={<span className="text-xs text-ink/55">Internal only</span>}>
          <div className="space-y-2">
            {(order.adminNotes ?? []).map((note, index) => <div key={`${note.createdAt}-${index}`} className="rounded-xl bg-cream p-3"><p className="text-xs text-ink/55">{note.author || 'Admin'} · {when(note.createdAt)}</p><p className="mt-0.5 whitespace-pre-wrap text-sm">{note.text}</p></div>)}
            {!order.adminNotes?.length && <p className="text-sm text-ink/55">No internal notes yet.</p>}
          </div>
          <label htmlFor="admin-note" className="mb-1 mt-4 block text-xs text-ink/55">Add a note</label>
          <textarea id="admin-note" value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Write an internal note for the team..." rows={4} className="w-full resize-y rounded-xl border border-sand bg-white p-3 text-sm outline-none focus:border-brand" />
          <div className="mt-3 text-right"><button type="button" disabled={!noteText.trim()} onClick={saveNote} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-45"><Send size={15} /> Save note</button></div>
        </Card>

        {(hasShipment(order) || order.trackingHistory?.length > 0) && <WebhookHistoryCard order={order} onNotify={setNotice} />}
      </div>

      <aside className="order-first space-y-5 xl:sticky xl:top-5 xl:order-last">
        <Card title="Order actions">
          <div className="flex flex-col gap-2.5">
            {['New', 'Confirmed'].includes(order.status) && <button type="button" onClick={() => changeStatus('In production')} className="min-h-11 rounded-xl border border-[#D9C79A] bg-[#F7F0DC] px-4 text-sm font-semibold text-[#6B531A] hover:bg-[#F1E8CE]">Start preparing</button>}
            <button type="button" disabled={!['New', 'Confirmed', 'In production'].includes(order.status) || hasShipment(order)} onClick={openDispatch} className="min-h-11 rounded-xl border border-brand bg-brand px-4 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45">{hasShipment(order) ? 'Already dispatched' : 'Dispatch order'}</button>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={openEditor} className="min-h-11 rounded-xl border border-sand bg-white px-4 text-sm font-medium hover:bg-cream"><Pencil size={14} className="mr-1.5 inline" />Edit</button>
              <button type="button" disabled={['Delivered', 'Cancelled'].includes(order.status)} onClick={() => changeStatus('Delivered')} className="min-h-11 rounded-xl border border-sand bg-white px-4 text-sm font-medium hover:bg-cream disabled:cursor-not-allowed disabled:opacity-45">Complete</button>
            </div>
            <button type="button" disabled={['Delivered', 'Cancelled'].includes(order.status)} onClick={() => { if (window.confirm(`Cancel order ${order.id}?`)) changeStatus('Cancelled') }} className="min-h-11 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-medium text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-45">Cancel order</button>
          </div>
          <button type="button" onClick={remove} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 text-sm font-semibold text-red-700 hover:bg-red-100"><Trash2 size={16} /> Delete order</button>
        </Card>

        <Card title="Delivery">
          <div className="space-y-4">
            <LabelValue label="Recipient">{c.recipient || c.name}</LabelValue>
            {missingManualAddress ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50/85 p-3 text-xs text-amber-950">
                <p className="font-semibold">Delivery address not added yet</p>
                <p className="mt-1 leading-relaxed text-amber-900/80">Add the customer's address before dispatching this manual order to Steadfast.</p>
                <button type="button" onClick={openAddressPrompt} className="mt-2.5 inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 text-xs font-semibold text-amber-950 transition hover:bg-amber-100/70">
                  <MapPin size={13} /> Add address
                </button>
              </div>
            ) : (
              <LabelValue label="Address">{c.address}</LabelValue>
            )}
            <LabelValue label="Phone">{c.deliveryPhone || c.phone ? <a href={`tel:${c.deliveryPhone || c.phone}`} className="text-brand hover:underline">{c.deliveryPhone || c.phone}</a> : ''}</LabelValue>
            <LabelValue label="Delivery date">{order.deliveryInfo?.date ? <span className="inline-flex items-center gap-1.5"><Package size={15} />{(order.delivery || '').split(' · ').slice(1).join(' · ') || order.deliveryInfo.date}</span> : order.delivery}</LabelValue>
            {order.deliveryInfo?.locationLabel && <LabelValue label="Delivery area"><span className="inline-flex items-center gap-1.5"><MapPin size={15} />{order.deliveryInfo.locationLabel}{cityText(order) ? ` · ${cityText(order)}` : ''}</span></LabelValue>}
            {order.deliveryInfo?.date && <div className={`rounded-xl border px-3 py-2 text-sm font-semibold ${LEVEL_STYLE[urgency.level].pill}`}>{urgency.level === 'none' ? 'No longer open' : `${LEVEL_STYLE[urgency.level].title}: ${urgency.label}`}</div>}
            {hasShipment(order) && (
              <CourierShipmentCard order={order} refreshingStatus={refreshingStatus} onRefreshStatus={handleRefreshCourierStatus} onNotify={setNotice} />
            )}
          </div>
        </Card>

        <Card title="Payment summary" aside={(() => { const p = paymentSummaryFor(order); return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${p.meta.pill}`}>{p.meta.label}</span> })()}>
          <dl className="space-y-0 text-sm">
            {allItems.map((item, index) => <div key={`${item.id}-${index}`} className="flex justify-between gap-3 border-b border-dashed border-sand py-2"><dt className="min-w-0 text-ink/65">{item.name} × <strong className={itemDisplayQty(item) > 1 ? 'font-bold text-ink' : 'font-medium'}>{itemDisplayQty(item)}</strong></dt><dd className="shrink-0 font-medium">{formatPrice(item.price * item.qty)}</dd></div>)}
            <div className="flex justify-between gap-3 border-b border-dashed border-sand py-2"><dt className="font-semibold">Product price</dt><dd className="font-medium">{formatPrice(subtotal)}</dd></div>
            {order.deliveryInfo && <div className="flex justify-between gap-3 border-b border-dashed border-sand py-2"><dt className="text-ink/65">Delivery charge</dt><dd>{formatPrice(order.deliveryCharge || 0)}</dd></div>}
            {!!order.rushCharge && <div className="flex justify-between gap-3 py-2"><dt className="text-ink/65">Rush delivery</dt><dd>{formatPrice(order.rushCharge)}</dd></div>}
            <div className="flex justify-between gap-3 border-t border-dashed border-sand py-2"><dt className="text-ink/65">Verified advance paid</dt><dd className="font-medium text-emerald-700">{formatPrice(order.advancePaid || 0)}</dd></div>
            <div className="flex justify-between gap-3 py-1 font-semibold"><dt>Due on delivery</dt><dd>{formatPrice(Math.max(0, (Number(order.total) || 0) - (Number(order.advancePaid) || 0)))}</dd></div>
          </dl>
          <div className="mt-3 flex items-baseline justify-between gap-3 rounded-xl bg-brand px-4 py-3 text-white"><span className="text-sm">Total amount</span><span className="font-serif text-2xl font-semibold">{formatPrice(order.total)}</span></div>
          {order.latestPayment && (
            <div className="mt-3 rounded-xl border border-sand bg-cream p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-ink">Latest submission ({order.latestPayment.method})</span>
                <span className="font-mono font-semibold text-brand">{order.latestPayment.trxId}</span>
              </div>
              <p className="mt-1 text-ink/70">Submitted {formatPrice(order.latestPayment.submittedAmount)} · Status: <strong className="capitalize">{order.latestPayment.status.replace('_', ' ')}</strong></p>
              {order.latestPayment.rejectionReason && <p className="mt-1 text-red-700">Reason: {order.latestPayment.rejectionReason}</p>}
              <Link to={`/admin/advance-payments?status=all&q=${encodeURIComponent(order.id)}`} className="mt-2 inline-flex font-semibold text-brand underline">
                Open in Advance Payments →
              </Link>
            </div>
          )}
        </Card>
      </aside>
    </div>

    {editing && (
      <EditOrderModal
        order={order}
        editForm={editForm}
        setEditForm={setEditForm}
        addingItem={addingItem}
        setAddingItem={setAddingItem}
        editError={editError}
        setEditError={setEditError}
        liveEditTotals={liveEditTotals}
        onUpdateItem={updateEditItem}
        onRemoveItem={removeEditItem}
        onAppendItem={appendEditItem}
        onSave={saveEdit}
        onClose={closeEditor}
      />
    )}

    <ManualAddressModal orderId={order.id} addressPrompt={addressPrompt} setAddressPrompt={setAddressPrompt} onSave={saveManualAddress} />

    <DispatchModal
      order={order}
      dispatchForm={dispatchForm}
      setDispatchForm={setDispatchForm}
      dispatchError={dispatchError}
      setDispatchError={setDispatchError}
      dispatching={dispatching}
      onSubmit={submitDispatch}
      onClose={() => { setDispatchForm(null); setDispatchError('') }}
    />

    {notice.text && (
      <div
        key={`${notice.type}-${notice.text}`}
        role={notice.type === 'error' ? 'alert' : 'status'}
        className={`animate-snackbar-in fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-[90] flex max-w-[min(24rem,calc(100vw-2rem))] items-center gap-2.5 rounded-xl px-4 py-3 text-xs font-medium shadow-[0_12px_32px_rgba(0,0,0,0.22)] ${
          notice.type === 'error'
            ? 'bg-[#8F3A31] text-white'
            : notice.type === 'warn'
              ? 'bg-[#7A4E0B] text-white'
              : 'bg-[#2A2824] text-[#FDFCF9]'
        }`}
      >
        {notice.type === 'error' || notice.type === 'warn'
          ? <ShieldAlert size={15} className={`shrink-0 ${notice.type === 'warn' ? 'text-amber-200' : 'text-red-200'}`} />
          : <Check size={15} className="shrink-0 text-emerald-400" />}
        <span className="min-w-0 flex-1 leading-snug">{notice.text}</span>
        <button type="button" aria-label="Dismiss snackbar" onClick={() => setNotice({ type: '', text: '' })} className="grid size-6 shrink-0 place-items-center rounded-md text-white/70 transition hover:bg-white/10 hover:text-white">
          <X size={14} />
        </button>
      </div>
    )}
  </div>
}
