import { ArrowLeft, Sparkles } from 'lucide-react'
import Button from '../../../shared/ui/Button'
import { formatPrice } from '../../../shared/utils/format'
import { findFrameBorderColor } from '../../../shared/utils/frameSizeMapping'
import { sizeById } from '../../gift-card/sizes'
import { SectionCard } from './ManualOrderCards'
import { ReviewPhotoGallery } from './UploadPicker'

export default function ManualOrderReviewStep({
  items,
  manualCatalog,
  polaroidProduct,
  polaroidUnitPrice,
  pricedPolaroids,
  photoStripProduct,
  pricedPhotoStrip,
  frameDesigns,
  frameOptions,
  borderColorsForFrameConfig,
  magazineOptions,
  delivery,
  customer,
  productSubtotal,
  shipping,
  hasRushProducts,
  surcharge,
  total,
  submitError,
  submitting,
  inlineActionsRef,
  onBack,
  onSubmit,
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <SectionCard title="Review your order" subtitle="Check every item, customization, and delivery charge before sending it to our team.">
        <div className="divide-y divide-sand">
          {items.map((item, index) => {
            let title = ''
            let option = ''
            let unitPrice = item.price || 0
            const quantity = Number(item.quantity ?? item.qty ?? 1)
            if (item.type === 'polaroids') {
              title = polaroidProduct?.name || manualCatalog.polaroids.title
              option = `${quantity} prints · ${formatPrice(polaroidUnitPrice)} each${pricedPolaroids.applied ? ` · offer ${pricedPolaroids.applied.pieces}+` : ''}`
            }
            if (item.type === 'photo-strip') {
              title = photoStripProduct?.name || 'Photo Strip'
              option = `${quantity} strips · ${item.designId === 'custom' ? 'Own design' : item.design?.name || 'Design selected'}${pricedPhotoStrip.applied ? ` · offer ${pricedPhotoStrip.applied.pieces}+` : ''}`
            }
            if (item.type === 'frame') {
              const design = frameDesigns.find((row) => row.id === item.designId)
              const borderColor = findFrameBorderColor(borderColorsForFrameConfig(item.optionId, item.designId), item.borderColorId)
              title = `Frame #${index + 1}`
              option = [item.optionId, item.designId === 'custom' ? 'Own design' : design?.name, borderColor ? `${borderColor.name} border` : ''].filter(Boolean).join(' · ')
              unitPrice = design?.price > 0 ? design.price : frameOptions.find((row) => row.id === item.optionId)?.price || 0
            }
            if (item.type === 'mini-magazine') {
              title = item.product?.title || 'Mini Pocket Magazine'
              option = '8 pages'
              unitPrice = Number(item.product?.price) || 0
            }
            if (item.type === 'magazine') {
              title = `${manualCatalog.magazines.title} #${index + 1}`
              const size = magazineOptions.find((row) => row.id === item.sizeId)
              option = `${size ? `${size.format} · ${size.pages} pages · ` : ''}${item.category}${item.wrapping ? ' · Wrapping' : ''}`
              unitPrice = (size?.price || 0) + (item.wrapping ? 30 : 0)
            }
            if (item.type === 'gift-card') {
              title = `${item.product?.title || 'Gift Card'} #${index + 1}`
              option = `${sizeById(item.sizeId)?.label || ''} · letter + notes`
              unitPrice = Number(item.price) || 0
            }
            if (item.type === 'wish-card') {
              title = `${item.product?.title || 'Wish Card'} #${index + 1}`
              option = `${sizeById(item.sizeId)?.label || ''} · picture + notes`
              unitPrice = Number(item.price) || 0
            }
            if (item.type === 'song-book') {
              title = `${item.product?.title || 'Song Book'} #${index + 1}`
              option = `12 pages · ${item.songName}`
              unitPrice = Number(item.product?.price12) || 0
            }
            if (item.type === 'catalog-addon') {
              title = item.addon?.name || item.addon?.product?.name || 'Add-on'
              option = `${item.option?.label || 'Standard'}${quantity > 1 ? ` × ${quantity}` : ''}`
              unitPrice = Number(item.price) || 0
            }
            return (
              <div key={item.key} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-semibold">{title}</p>
                    <p className="mt-1 text-sm text-ink/55">{option}</p>
                    {item.type === 'magazine' && <p className="mt-1 text-xs text-ink/60">{Object.entries(item.custom).filter(([, value]) => value).map(([key, value]) => `${key}: ${value}`).join(' · ')}</p>}
                    {item.type === 'song-book' && <p className="mt-1 line-clamp-2 text-xs text-ink/60">{item.lyrics}</p>}
                    {['photo-strip', 'wish-card', 'catalog-addon'].includes(item.type) && item.notes && <p className="mt-1 text-xs text-ink/60">{item.notes}</p>}
                    <ReviewPhotoGallery photos={item.photos} frontId={item.frontId} backId={item.backId} />
                    {item.reference && <p className="mt-2 text-xs text-ink/55">Design reference: {item.reference.file.name}</p>}
                  </div>
                  <p className="shrink-0 font-semibold">{formatPrice(item.lineTotal ?? unitPrice * quantity)}</p>
                </div>
              </div>
            )
          })}
        </div>
      </SectionCard>
      <SectionCard title="Delivery & contact">
        <div className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-ink/50">Recipient</p>
            <p className="mt-1 font-medium">{delivery.recipient} · {delivery.phone}</p>
            <p className="text-ink/65">{delivery.address}, {delivery.city}</p>
            <p className="text-ink/65">{delivery.area === 'inside' ? 'Inside Dhaka' : 'Outside Dhaka'} · {delivery.date}</p>
          </div>
          <div>
            <p className="text-xs text-ink/50">Order placed by</p>
            <p className="mt-1 font-medium">{customer.name}</p>
            <p className="text-ink/65">@{customer.instagram.replace(/^@/, '')}</p>
            <p className="text-ink/65">WhatsApp {customer.whatsapp}</p>
          </div>
        </div>
      </SectionCard>
      <SectionCard title="Total">
        <div className="space-y-3 text-sm">
          <div className="flex justify-between"><span className="text-ink/60">Product subtotal</span><span>{formatPrice(productSubtotal)}</span></div>
          <div className="flex justify-between"><span className="text-ink/60">Standard delivery ({delivery.area === 'inside' ? 'Inside Dhaka' : 'Outside Dhaka'})</span><span>{formatPrice(shipping)}</span></div>
          {hasRushProducts && <div className="flex justify-between"><span className="text-ink/60">Magazine/Song Book express surcharge</span><span>{formatPrice(surcharge || 0)}</span></div>}
          <div className="flex justify-between border-t border-sand pt-4 text-lg font-bold"><span>Grand total</span><span className="text-brand">{formatPrice(total)}</span></div>
        </div>
      </SectionCard>
      {submitError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{submitError}</div>}
      <div ref={inlineActionsRef} className="flex flex-col-reverse justify-between gap-3 sm:flex-row">
        <Button variant="outline" onClick={onBack} disabled={submitting} className="min-h-12 w-full justify-center gap-2 sm:w-auto"><ArrowLeft size={17} /> Back and edit</Button>
        <Button onClick={onSubmit} disabled={submitting} className="min-h-12 w-full justify-center gap-2 px-6 sm:w-auto">{submitting ? 'Sending order…' : 'Place order'} <Sparkles size={17} /></Button>
      </div>
    </div>
  )
}
