import { ArrowLeft, ArrowRight } from 'lucide-react'
import Button from '../../../shared/ui/Button'
import { formatPrice } from '../../../shared/utils/format'
import { deliveryFee } from '../../../shared/utils/manualOrderRules'
import { inputClass } from '../../../admin/classes'
import DeliveryCalendar from './DeliveryCalendar'
import { SectionCard, field } from './ManualOrderCards'

export function ManualOrderDeliveryStep({
  delivery,
  setDelivery,
  deliverySettings,
  earliest,
  hasRushProducts,
  errors,
  productSubtotal,
  shipping,
  surcharge,
  total,
  inlineActionsRef,
  onDeliveryPhoneChange,
  onBack,
  onAdvance,
}) {
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <SectionCard title="Delivery information" subtitle="Tell us where this order should arrive. We use Bangladesh time to calculate the earliest available date.">
          <div className="grid gap-4 sm:grid-cols-2">
            {field("Recipient's phone number", delivery.phone, onDeliveryPhoneChange, { type: 'tel', required: true, placeholder: '01XXXXXXXXX', error: errors.deliveryPhone })}
            {field("Recipient's full name", delivery.recipient, (value) => setDelivery({ ...delivery, recipient: value }), { required: true, error: errors.recipient })}
            <label className="block sm:col-span-2">
              <span className="mb-1.5 block text-sm font-medium">Full delivery address <span className="text-brand">*</span></span>
              <textarea rows="3" value={delivery.address} onChange={(event) => setDelivery({ ...delivery, address: event.target.value })} className={inputClass} placeholder="House, road, area, landmark" />
              {errors.address && <span className="mt-1 block text-xs text-red-700">{errors.address}</span>}
            </label>
            {field('City or district', delivery.city, (value) => setDelivery({ ...delivery, city: value }), { required: true, error: errors.city })}
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Delivery area <span className="text-brand">*</span></span>
              <select value={delivery.area} onChange={(event) => setDelivery({ ...delivery, area: event.target.value, date: '' })} className={inputClass}>
                <option value="">Choose area</option>
                <option value="inside">Inside Dhaka · {formatPrice(deliveryFee('inside', deliverySettings))} delivery</option>
                <option value="outside">Outside Dhaka · {formatPrice(deliveryFee('outside', deliverySettings))} delivery</option>
              </select>
              {errors.area && <span className="mt-1 block text-xs text-red-700">{errors.area}</span>}
            </label>
          </div>
        </SectionCard>
        <SectionCard title="Choose a delivery date" subtitle="Unavailable dates are disabled. Select an available date to see any express fee before you continue.">
          <DeliveryCalendar value={delivery.date} minDate={delivery.area ? earliest : ''} disabled={!delivery.area} area={delivery.area} hasRushProducts={hasRushProducts} error={errors.date} onChange={(date) => setDelivery({ ...delivery, date })} />
          {hasRushProducts && <p className="mt-4 rounded-xl border border-[#EED7A6] bg-[#FFFAEC] p-4 text-xs leading-5 text-ink/65"><strong className="text-ink">Magazine and Song Book express delivery:</strong> first available day +৳100, the next available day +৳50, and later dates no extra charge. This fee is applied once to the order.</p>}
        </SectionCard>
      </div>
      <aside className="hidden rounded-2xl border border-sand bg-white p-5 shadow-sm lg:sticky lg:top-6 lg:block">
        <h2 className="font-serif text-xl">Price estimate</h2>
        <div className="mt-4 space-y-3 text-sm">
          <div className="flex justify-between gap-3"><span className="text-ink/60">Products</span><span>{formatPrice(productSubtotal)}</span></div>
          <div className="flex justify-between gap-3"><span className="text-ink/60">Standard delivery</span><span>{formatPrice(shipping)}</span></div>
          {hasRushProducts && delivery.date && <div className="flex justify-between gap-3"><span className="text-ink/60">Express surcharge</span><span>{formatPrice(surcharge || 0)}</span></div>}
          <div className="border-t border-sand pt-3"><div className="flex justify-between gap-3 text-base font-semibold"><span>Estimated total</span><span className="text-brand">{formatPrice(total)}</span></div></div>
        </div>
        <p className="mt-4 rounded-xl bg-cream p-3 text-xs leading-5 text-ink/60">We’ll confirm your order and delivery plan on WhatsApp before production.</p>
      </aside>
      <div ref={inlineActionsRef} className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-between sm:gap-4 lg:col-span-2">
        <Button variant="outline" onClick={onBack} className="min-h-12 w-full justify-center gap-2 sm:w-auto"><ArrowLeft size={17} /> Back</Button>
        <Button onClick={onAdvance} className="min-h-12 w-full justify-center gap-2 px-6 sm:w-auto">Continue to your information <ArrowRight size={17} /></Button>
      </div>
    </div>
  )
}

export function ManualOrderCustomerStep({
  customer,
  setCustomer,
  errors,
  inlineActionsRef,
  onWhatsappChange,
  onBack,
  onAdvance,
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <SectionCard title="Your information" subtitle="Enter your own contact details as the person placing this order. These can be different from the delivery recipient.">
        <div className="grid gap-4 sm:grid-cols-2">
          {field('Your name', customer.name, (value) => setCustomer({ ...customer, name: value }), { required: true, error: errors.name })}
          {field('Your Instagram username', customer.instagram, (value) => setCustomer({ ...customer, instagram: value }), { required: true, placeholder: '@username or username', error: errors.instagram })}
          {field('Your WhatsApp number', customer.whatsapp, onWhatsappChange, { type: 'tel', required: true, placeholder: '01XXXXXXXXX or +33 7...', error: errors.whatsapp })}
        </div>
      </SectionCard>
      <div ref={inlineActionsRef} className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-between sm:gap-4">
        <Button variant="outline" onClick={onBack} className="min-h-12 w-full justify-center gap-2 sm:w-auto"><ArrowLeft size={17} /> Back</Button>
        <Button onClick={onAdvance} className="min-h-12 w-full justify-center gap-2 px-6 sm:w-auto">Review order <ArrowRight size={17} /></Button>
      </div>
    </div>
  )
}
