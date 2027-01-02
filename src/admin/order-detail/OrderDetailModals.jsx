import { LoaderCircle, MapPin, Plus, Trash2 } from 'lucide-react'
import { formatPrice } from '../../shared/utils/format'
import { inputClass } from '../classes'
import OrderItemAddPanel from '../OrderItemAddPanel'
import FraudCheckCard from './FraudCheckCard'

export function EditOrderModal({
  order,
  editForm,
  setEditForm,
  addingItem,
  setAddingItem,
  editError,
  setEditError,
  liveEditTotals,
  onUpdateItem,
  onRemoveItem,
  onAppendItem,
  onSave,
  onClose,
}) {
  if (!editForm || !liveEditTotals) return null

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="edit-order-title" className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-3 sm:p-4">
      <form onSubmit={onSave} className="max-h-[90dvh] w-full max-w-2xl space-y-5 overflow-y-auto overscroll-contain rounded-2xl border border-sand bg-[#fdfcf9] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:p-6">
        <div className="sticky top-0 z-10 -mx-5 -mt-5 flex items-center justify-between border-b border-sand/70 bg-[#fdfcf9] px-5 py-3.5 sm:-mx-6 sm:-mt-6 sm:px-6">
          <div>
            <h2 id="edit-order-title" className="font-serif text-2xl">Edit order details</h2>
            <p className="text-xs text-ink/55">Order {order.id}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-cream">Close</button>
        </div>

        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-widest text-ink/60">Customer</legend>
          {[['name', 'Customer name', 'text'], ['phone', 'WhatsApp number', 'tel'], ['instagram', 'Instagram', 'text'], ['email', 'Email', 'email'], ['recipient', 'Delivery recipient', 'text'], ['deliveryPhone', 'Delivery phone number', 'tel'], ['address', 'Delivery address', 'text'], ['city', 'City / district', 'text']].map(([key, label, type]) => (
            <label key={key} className="block text-xs text-ink/60">
              {label}
              <input type={type} className={`${inputClass} mt-1`} value={editForm[key]} onChange={(e) => { setEditError(''); setEditForm({ ...editForm, [key]: e.target.value }) }} />
            </label>
          ))}
          <label className="block text-xs text-ink/60 sm:col-span-2">
            Customer note
            <textarea rows={3} className={`${inputClass} mt-1`} value={editForm.note} onChange={(e) => { setEditError(''); setEditForm({ ...editForm, note: e.target.value }) }} />
          </label>
        </fieldset>

        <fieldset className="grid gap-3 sm:grid-cols-2">
          <legend className="mb-2 text-xs font-semibold uppercase tracking-widest text-ink/60">Delivery</legend>
          <label className="block text-xs text-ink/60">
            Delivery area
            <input className={`${inputClass} mt-1`} value={editForm.locationLabel} onChange={(e) => { setEditError(''); setEditForm({ ...editForm, locationLabel: e.target.value }) }} />
          </label>
          <label className="block text-xs text-ink/60">
            Delivery date
            <input type="date" className={`${inputClass} mt-1 block min-h-[44px] min-w-0 appearance-none`} value={editForm.deliveryDate} onChange={(e) => { setEditError(''); setEditForm({ ...editForm, deliveryDate: e.target.value }) }} />
          </label>
          <label className="block text-xs text-ink/60 sm:col-span-2">
            Steadfast tracking link
            <input type="url" placeholder="Paste the tracking link from Steadfast SMS" className={`${inputClass} mt-1`} value={editForm.trackingUrl} onChange={(e) => { setEditError(''); setEditForm({ ...editForm, trackingUrl: e.target.value }) }} />
            <span className="mt-1 block text-[11px] text-ink/50">Customers can open this link directly from My Orders.</span>
          </label>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="sr-only">Items and Prices</legend>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-widest text-ink/60">Items &amp; Prices (৳)</span>
            {!addingItem && (
              <button
                type="button"
                onClick={() => setAddingItem(true)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-brand/25 bg-brand/10 px-3 text-xs font-semibold text-brand transition hover:bg-brand/15"
              >
                <Plus size={14} /> Add product
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {editForm.editItems.map((row) => {
              const rowQty = Math.max(1, Math.floor(Number(row.qty) || 1))
              const rowPrice = Math.max(0, Number(row.price) || 0)
              const canRemove = editForm.editItems.length > 1
              return (
                <div key={row.editKey} className={`rounded-xl border p-3 ${row.isNew ? 'border-emerald-200 bg-emerald-50/40' : 'border-sand bg-white'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-semibold text-ink">{row.item.name}</span>
                        {row.isNew && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">Added</span>}
                      </div>
                      {row.item.optionLabel && <p className="mt-0.5 break-words text-xs text-ink/55">{row.item.optionLabel}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-sm font-semibold tabular-nums text-ink">{formatPrice(rowQty * rowPrice)}</span>
                      <button
                        type="button"
                        disabled={!canRemove}
                        title={canRemove ? `Remove ${row.item.name}` : 'An order must keep at least one item'}
                        aria-label={`Remove ${row.item.name}`}
                        onClick={() => onRemoveItem(row.editKey)}
                        className="grid size-8 place-items-center rounded-lg border border-sand bg-white text-ink/60 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:max-w-xs">
                    <label className="block text-[11px] font-medium text-ink/60">
                      Quantity
                      <input aria-label={`${row.item.name} quantity`} type="number" min="1" step="1" className={`${inputClass} mt-1`} value={row.qty} onChange={(e) => onUpdateItem(row.editKey, 'qty', e.target.value)} />
                    </label>
                    <label className="block text-[11px] font-medium text-ink/60">
                      Unit price (৳)
                      <input aria-label={`${row.item.name} unit price`} type="number" min="0" step="1" className={`${inputClass} mt-1`} value={row.price} onChange={(e) => onUpdateItem(row.editKey, 'price', e.target.value)} />
                    </label>
                  </div>
                </div>
              )
            })}
          </div>

          {addingItem && <OrderItemAddPanel onAdd={onAppendItem} onCancel={() => setAddingItem(false)} />}

          <div className="grid gap-3 pt-1 sm:grid-cols-2">
            <label className="block text-xs text-ink/60">Delivery charge<input type="number" min="0" step="1" className={`${inputClass} mt-1`} value={editForm.deliveryCharge} onChange={(e) => setEditForm({ ...editForm, deliveryCharge: e.target.value })} /></label>
            <label className="block text-xs text-ink/60">Rush delivery charge<input type="number" min="0" step="1" className={`${inputClass} mt-1`} value={editForm.rushCharge} onChange={(e) => setEditForm({ ...editForm, rushCharge: e.target.value })} /></label>
          </div>
          <label className="block text-xs text-ink/60">
            Advance paid (৳)
            <input type="number" min="0" max={liveEditTotals.total || undefined} step="1" className={`${inputClass} mt-1`} value={editForm.advancePaid} onChange={(e) => setEditForm({ ...editForm, advancePaid: e.target.value })} />
            <span className="mt-1 block text-[11px] text-ink/50">This amount will be deducted from the cash on delivery amount.</span>
          </label>

          <div className="rounded-xl border border-sand bg-cream/70 p-3.5 text-xs">
            <div className="flex justify-between gap-3 py-1 text-ink/70">
              <span>Items subtotal ({editForm.editItems.length} {editForm.editItems.length === 1 ? 'item' : 'items'})</span>
              <span className="font-medium tabular-nums text-ink">{formatPrice(liveEditTotals.itemsSubtotal)}</span>
            </div>
            <div className="flex justify-between gap-3 py-1 text-ink/70">
              <span>Delivery + Rush</span>
              <span className="font-medium tabular-nums text-ink">{formatPrice(liveEditTotals.deliveryCharge + liveEditTotals.rushCharge)}</span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-3 border-t border-dashed border-sand pt-2 text-sm font-semibold text-ink">
              <span className="flex flex-wrap items-center gap-1.5">
                New order total
                {liveEditTotals.diff !== 0 && (
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${liveEditTotals.diff > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                    {liveEditTotals.diff > 0 ? `+${formatPrice(liveEditTotals.diff)}` : `-${formatPrice(Math.abs(liveEditTotals.diff))}`}
                  </span>
                )}
              </span>
              <span className="tabular-nums">{formatPrice(liveEditTotals.total)}</span>
            </div>
            <div className="mt-1 flex justify-between gap-3 py-0.5 text-ink/70">
              <span>Advance paid</span>
              <span className="font-medium tabular-nums text-emerald-700">{formatPrice(liveEditTotals.advancePaid)}</span>
            </div>
            <div className="flex justify-between gap-3 py-0.5 font-semibold text-ink">
              <span>Due on delivery</span>
              <span className="tabular-nums">{formatPrice(liveEditTotals.due)}</span>
            </div>
          </div>
        </fieldset>

        {addingItem && <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">You have an open product draft above — click <strong>Add to order</strong> to include it before saving.</p>}
        {editError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{editError}</p>}
        <div className="flex justify-end gap-2 border-t border-sand pt-4">
          <button type="button" onClick={onClose} className="min-h-11 rounded-xl border border-sand px-4 text-sm">Cancel</button>
          <button type="submit" className="min-h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-white">Save changes</button>
        </div>
      </form>
    </div>
  )
}

export function ManualAddressModal({ orderId, addressPrompt, setAddressPrompt, onSave }) {
  if (!addressPrompt) return null

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="missing-address-title" className="fixed inset-0 z-[85] grid place-items-center bg-black/55 p-4">
      <form
        noValidate
        onSubmit={(event) => { event.preventDefault(); void onSave({ continueToDispatch: true }) }}
        className="max-h-[90dvh] w-full max-w-lg space-y-4 overflow-y-auto overscroll-contain rounded-2xl border border-sand bg-[#fdfcf9] p-5 shadow-xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-800">
              <MapPin size={19} />
            </span>
            <div>
              <h2 id="missing-address-title" className="font-serif text-2xl leading-tight">Delivery address required</h2>
              <p className="mt-1 text-xs leading-relaxed text-ink/65">
                This manual order ({orderId}) does not have a delivery address yet. Add the customer's full address before dispatching to Steadfast.
              </p>
            </div>
          </div>
          <button type="button" disabled={addressPrompt.saving} onClick={() => setAddressPrompt(null)} className="rounded-lg px-2.5 py-1 text-sm hover:bg-cream disabled:opacity-50">
            Close
          </button>
        </div>

        <div className="space-y-3">
          <label className="block text-xs font-medium text-ink/75">
            Delivery address <span className="text-brand">*</span>
            <textarea
              autoFocus
              rows={3}
              placeholder="House, road, area, thana..."
              className={`${inputClass} mt-1 ${addressPrompt.error ? '!border-red-400 focus:!border-red-500' : ''}`}
              value={addressPrompt.address}
              onChange={(event) => {
                const value = event.target.value
                setAddressPrompt((current) => current && ({ ...current, address: value, error: '' }))
              }}
            />
          </label>
          <label className="block text-xs font-medium text-ink/75">
            City / district (optional)
            <input
              type="text"
              placeholder="e.g. Dhaka, Chattogram, Cumilla"
              className={`${inputClass} mt-1`}
              value={addressPrompt.city}
              onChange={(event) => {
                const value = event.target.value
                setAddressPrompt((current) => current && ({ ...current, city: value, error: '' }))
              }}
            />
          </label>
        </div>

        {addressPrompt.error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
            {addressPrompt.error}
          </p>
        )}

        <div className="flex flex-wrap justify-end gap-2 border-t border-sand pt-4">
          <button type="button" disabled={addressPrompt.saving} onClick={() => setAddressPrompt(null)} className="min-h-11 rounded-xl border border-sand px-4 text-sm font-medium hover:bg-cream disabled:opacity-50">
            Cancel
          </button>
          <button type="button" disabled={addressPrompt.saving} onClick={() => void onSave({ continueToDispatch: false })} className="min-h-11 rounded-xl border border-brand/30 bg-white px-4 text-sm font-semibold text-brand hover:bg-cream disabled:opacity-50">
            {addressPrompt.saving ? 'Saving…' : 'Save address'}
          </button>
          <button type="submit" disabled={addressPrompt.saving} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
            {addressPrompt.saving ? <LoaderCircle size={15} className="animate-spin" /> : null}
            {addressPrompt.saving ? 'Saving…' : 'Save & continue to dispatch'}
          </button>
        </div>
      </form>
    </div>
  )
}

export function DispatchModal({ order, dispatchForm, setDispatchForm, dispatchError, setDispatchError, dispatching, onSubmit, onClose }) {
  if (!dispatchForm) return null

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="steadfast-title" className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4">
      <form onSubmit={onSubmit} className="max-h-[90dvh] w-full max-w-xl space-y-4 overflow-y-auto overscroll-contain rounded-2xl border border-sand bg-[#fdfcf9] p-5 shadow-xl sm:p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 id="steadfast-title" className="font-serif text-2xl">Steadfast dispatch</h2>
            <p className="text-xs text-ink/55">Order {order.id} · Review courier details</p>
          </div>
          <button type="button" disabled={dispatching} onClick={onClose} className="rounded-lg px-3 py-1 text-sm hover:bg-cream">Close</button>
        </div>
        <p className="rounded-xl bg-cream p-3 text-sm">
          Advance paid: <strong>{formatPrice(order.advancePaid || 0)}</strong> · Due on delivery: <strong>{formatPrice(Math.max(0, (Number(order.total) || 0) - (Number(order.advancePaid) || 0)))}</strong>
        </p>
        <FraudCheckCard phone={dispatchForm.recipient_phone} />
        <div className="grid gap-3 sm:grid-cols-2">
          {[['recipient_name', 'Recipient name', 'text'], ['recipient_phone', 'Recipient phone', 'tel'], ['alternative_phone', 'Alternative phone (optional)', 'tel'], ['cod_amount', 'Cash on delivery amount (৳)', 'number']].map(([key, label, type]) => (
            <label key={key} className="block text-xs text-ink/60">
              {label}
              <input required={key !== 'alternative_phone'} min={type === 'number' ? '0' : undefined} step={type === 'number' ? '1' : undefined} className={`${inputClass} mt-1`} type={type} value={dispatchForm[key]} onChange={(e) => { setDispatchError(''); setDispatchForm({ ...dispatchForm, [key]: e.target.value }) }} />
            </label>
          ))}
          <label className="block text-xs text-ink/60 sm:col-span-2">
            Delivery address
            <textarea required rows={3} className={`${inputClass} mt-1 ${dispatchError ? '!border-red-400 focus:!border-red-500' : ''}`} value={dispatchForm.recipient_address} onChange={(e) => { setDispatchError(''); setDispatchForm({ ...dispatchForm, recipient_address: e.target.value }) }} />
          </label>
          <label className="block text-xs text-ink/60 sm:col-span-2">
            Courier rider note (optional)
            <textarea rows={2} placeholder="Leave blank if there is no rider note" className={`${inputClass} mt-1`} value={dispatchForm.note} onChange={(e) => { setDispatchError(''); setDispatchForm({ ...dispatchForm, note: e.target.value }) }} />
          </label>
        </div>
        {dispatchError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">{dispatchError}</p>}
        <p className="rounded-xl bg-cream p-3 text-xs leading-relaxed text-ink/60">This will create a real Steadfast consignment and mark the order as Shipped after the courier confirms it.</p>
        <div className="flex justify-end gap-2 border-t border-sand pt-4">
          <button type="button" disabled={dispatching} onClick={onClose} className="min-h-11 rounded-xl border border-sand px-4 text-sm">Cancel</button>
          <button type="submit" disabled={dispatching} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50">{dispatching ? 'Dispatching…' : 'Confirm & dispatch'}</button>
        </div>
      </form>
    </div>
  )
}
