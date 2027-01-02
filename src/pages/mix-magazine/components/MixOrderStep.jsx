import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  ImagePlus,
  Link2,
  Loader2,
  MapPin,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react'
import { longDate } from '../../order/lib/pricing'
import PageArtwork, { SpreadArtwork } from '../PageArtwork'
import MixCustomFields from './MixCustomFields'

function SectionPhotoUploader({
  slotUid,
  badgeLabel,
  template,
  isSpread = false,
  photos,
  textsBySlot,
  lang,
  copy,
  onAddPhotos,
  onRemovePhoto,
  onChangeText,
}) {
  return (
    <article
      data-testid={`photo-section-${slotUid}`}
      className="rounded-3xl border border-sand bg-white p-4 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand/70 pb-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white ${
              isSpread ? 'bg-amber-800' : 'bg-brand'
            }`}
          >
            {isSpread ? <Link2 size={10} /> : <BookOpen size={10} />}
            <span>{badgeLabel}</span>
          </span>
          <h2 className="truncate font-serif text-lg font-semibold text-ink">
            {lang === 'bn' ? template.titleBn : template.title}
          </h2>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-1 text-xs font-semibold text-brand ring-1 ring-sand">
          <Camera size={12} />
          <span>
            {photos.length > 0
              ? lang === 'bn'
                ? `${photos.length}টি ছবি যুক্ত`
                : `${photos.length} photo${photos.length === 1 ? '' : 's'} added`
              : lang === 'bn'
                ? 'যত খুশি ছবি দিন'
                : 'Unlimited photos'}
          </span>
        </span>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-[200px_minmax(0,1fr)] md:items-start">
        <div className="mx-auto w-full max-w-[200px] overflow-hidden rounded-xl border border-sand bg-cream/40 shadow-xs">
          {isSpread ? <SpreadArtwork spread={template} compact /> : <PageArtwork page={template} compact />}
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-ink/65">
              {lang === 'bn'
                ? 'এই ডিজাইনের জন্য যতগুলো ছবি প্রয়োজন (১টি, ৪–৫টি বা তার বেশি) একসাথে সিলেক্ট করে আপলোড করুন।'
                : 'Upload as many photos as you want for this design (1, 4–5, or more — no limit per page).'}
            </p>
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full bg-brand px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-brand-dark">
              <ImagePlus size={14} />
              <span>{lang === 'bn' ? '+ ছবি যুক্ত করুন' : '+ Add Photos'}</span>
              <input
                type="file"
                accept="image/*"
                multiple
                aria-label={`Upload photos for ${badgeLabel}`}
                className="sr-only"
                onChange={(event) => {
                  onAddPhotos(slotUid, event.target.files)
                  event.target.value = ''
                }}
              />
            </label>
          </div>

          {photos.length > 0 ? (
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-5">
              {photos.map((photo) => (
                <div
                  key={photo.id}
                  className="group relative aspect-square overflow-hidden rounded-xl border border-sand bg-cream"
                >
                  <img src={photo.url} alt={photo.name} className="size-full object-cover" />
                  {photo.lowRes && (
                    <span
                      title={copy.lowRes}
                      className="absolute left-1 top-1 inline-flex items-center gap-0.5 rounded bg-amber-500/95 px-1 py-0.5 text-[8px] font-bold text-white"
                    >
                      <AlertTriangle size={9} /> {copy.lowRes}
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${photo.name}`}
                    onClick={() => onRemovePhoto(slotUid, photo.id)}
                    className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/70 text-white transition hover:bg-red-600"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              ))}
              <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-brand/35 bg-cream/45 p-2 text-center text-[10px] font-semibold text-brand transition hover:border-brand hover:bg-cream">
                <Plus size={16} />
                <span>{lang === 'bn' ? 'আরো ছবি' : 'Add more'}</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="sr-only"
                  onChange={(event) => {
                    onAddPhotos(slotUid, event.target.files)
                    event.target.value = ''
                  }}
                />
              </label>
            </div>
          ) : (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-brand/25 bg-cream/35 px-4 py-6 text-center transition hover:border-brand hover:bg-cream/65">
              <span className="grid size-10 place-items-center rounded-full bg-white text-brand shadow-xs">
                <ImagePlus size={18} />
              </span>
              <span className="text-xs font-semibold text-brand">
                {lang === 'bn' ? 'একাধিক ছবি একসাথে সিলেক্ট করুন (কোনো লিমিট নেই)' : 'Tap to select photos (select multiple — no limit)'}
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(event) => {
                  onAddPhotos(slotUid, event.target.files)
                  event.target.value = ''
                }}
              />
            </label>
          )}

          <MixCustomFields
            slotUid={slotUid}
            customFields={template.customFields}
            textsBySlot={textsBySlot}
            lang={lang}
            testIdPrefix={`order-${slotUid}`}
            onChangeText={onChangeText}
          />
        </div>
      </div>
    </article>
  )
}

export default function MixOrderStep({
  lang,
  copy,
  pageCount,
  price,
  insideDeliveryFee,
  outsideDeliveryFee,
  deliveryCharge,
  minDeliveryDate,
  dateStatus,
  rushCharge,
  rushHelpText,
  grandTotal,
  uploadedPhotosCount,
  structure,
  frontSlot,
  spreadSlots,
  backSlot,
  photosBySlot,
  textsBySlot,
  customer,
  submittingOrder,
  submitError,
  getTemplate,
  onBackToPreview,
  onAddSectionPhotos,
  onRemoveSectionPhoto,
  onChangeText,
  onUpdateCustomer,
  onDeliveryAreaChange,
  onConfirmOrder,
}) {
  const frontTpl = getTemplate(frontSlot.templateId, 'front')
  const backTpl = getTemplate(backSlot.templateId, 'back')

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-sand bg-gradient-to-br from-white via-[#FFF9FA] to-[#F5E6EB] p-5 shadow-xs sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToPreview}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-sand bg-white px-3.5 text-xs font-semibold text-brand shadow-xs transition hover:border-brand hover:bg-cream"
          >
            <ArrowLeft size={14} /> {lang === 'bn' ? 'প্রিভিউ-তে ফিরুন' : 'Back to Preview'}
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs">
            <Camera size={13} />{' '}
            {lang === 'bn'
              ? `${uploadedPhotosCount}টি ছবি যুক্ত (কোনো লিমিট নেই)`
              : `${uploadedPhotosCount} photo${uploadedPhotosCount === 1 ? '' : 's'} uploaded (no limit)`}
          </span>
        </div>

        <div className="mt-4">
          <h1 className="font-serif text-3xl font-semibold text-brand sm:text-4xl">
            {lang === 'bn' ? 'ছবি আপলোড করুন ও অর্ডার কনফার্ম করুন' : 'Upload Your Photos & Confirm Order'}
          </h1>
          <p className="mt-1.5 text-sm leading-6 text-ink/70">
            {lang === 'bn'
              ? 'প্রতিটি পেজ বা কানেক্টেড স্প্রেডের জন্য যতগুলো ছবি লাগবে (১টি, ৪–৫টি বা তার বেশি) আপলোড করুন এবং আপনার ডেলিভারি তারিখ ও তথ্য দিয়ে অর্ডার কনফার্ম করুন।'
              : 'Upload as many photos as each page or spread needs (1, 4–5, or more — no per-page limit), choose your delivery date, and confirm your order.'}
          </p>
        </div>
      </section>

      <div className="space-y-4">
        {frontTpl && (
          <SectionPhotoUploader
            slotUid={frontSlot.uid}
            badgeLabel={`${copy.pageN(1)} · ${copy.frontCover}`}
            template={frontTpl}
            photos={photosBySlot[frontSlot.uid] || []}
            textsBySlot={textsBySlot}
            lang={lang}
            copy={copy}
            onAddPhotos={onAddSectionPhotos}
            onRemovePhoto={onRemoveSectionPhoto}
            onChangeText={onChangeText}
          />
        )}

        {structure.spreads.map((spec) => {
          const slot = spreadSlots[spec.spreadIndex]
          if (!slot) return null
          if (slot.mode === 'single-pair') {
            const leftTpl = getTemplate(slot.leftTemplateId, 'single')
            const rightTpl = getTemplate(slot.rightTemplateId, 'single')
            return (
              <div key={`upload-pair-${slot.uid}`} className="space-y-4">
                {leftTpl && (
                  <SectionPhotoUploader
                    slotUid={`${slot.uid}-L`}
                    badgeLabel={`${copy.pageN(spec.leftPage)} · ${lang === 'bn' ? 'সিঙ্গেল পেজ' : 'Single Page'}`}
                    template={leftTpl}
                    photos={photosBySlot[`${slot.uid}-L`] || []}
                    textsBySlot={textsBySlot}
                    lang={lang}
                    copy={copy}
                    onAddPhotos={onAddSectionPhotos}
                    onRemovePhoto={onRemoveSectionPhoto}
                    onChangeText={onChangeText}
                  />
                )}
                {rightTpl && (
                  <SectionPhotoUploader
                    slotUid={`${slot.uid}-R`}
                    badgeLabel={`${copy.pageN(spec.rightPage)} · ${lang === 'bn' ? 'সিঙ্গেল পেজ' : 'Single Page'}`}
                    template={rightTpl}
                    photos={photosBySlot[`${slot.uid}-R`] || []}
                    textsBySlot={textsBySlot}
                    lang={lang}
                    copy={copy}
                    onAddPhotos={onAddSectionPhotos}
                    onRemovePhoto={onRemoveSectionPhoto}
                    onChangeText={onChangeText}
                  />
                )}
              </div>
            )
          }
          const spreadTpl = getTemplate(slot.templateId, 'spread')
          if (!spreadTpl) return null
          return (
            <SectionPhotoUploader
              key={`upload-${slot.uid}`}
              slotUid={slot.uid}
              badgeLabel={copy.connectedSpreadTitle(spec.spreadNumber, spec.leftPage, spec.rightPage)}
              template={spreadTpl}
              isSpread
              photos={photosBySlot[slot.uid] || []}
              textsBySlot={textsBySlot}
              lang={lang}
              copy={copy}
              onAddPhotos={onAddSectionPhotos}
              onRemovePhoto={onRemoveSectionPhoto}
              onChangeText={onChangeText}
            />
          )
        })}

        {backTpl && (
          <SectionPhotoUploader
            slotUid={backSlot.uid}
            badgeLabel={`${copy.pageN(pageCount)} · ${copy.backCover}`}
            template={backTpl}
            photos={photosBySlot[backSlot.uid] || []}
            textsBySlot={textsBySlot}
            lang={lang}
            copy={copy}
            onAddPhotos={onAddSectionPhotos}
            onRemovePhoto={onRemoveSectionPhoto}
            onChangeText={onChangeText}
          />
        )}
      </div>

      <section id="mix-customer-details" className="rounded-3xl border border-sand bg-white p-5 shadow-xs sm:p-7">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand/65">
          {lang === 'bn' ? 'ডেলিভারি ও যোগাযোগের তথ্য' : 'Delivery & Contact Information'}
        </p>
        <h2 className="mt-1 font-serif text-2xl font-semibold text-brand">{copy.customerTitle}</h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-ink/75">
              {copy.fullName} <span className="text-brand">*</span>
            </span>
            <input
              type="text"
              value={customer.name}
              placeholder={copy.fullNamePlaceholder}
              onChange={(event) => onUpdateCustomer({ name: event.target.value })}
              className="w-full rounded-xl border border-sand bg-cream/35 px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:bg-white focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-semibold text-ink/75">
              {copy.whatsapp} <span className="text-brand">*</span>
            </span>
            <input
              type="tel"
              value={customer.whatsapp}
              placeholder={copy.whatsappPlaceholder}
              onChange={(event) => onUpdateCustomer({ whatsapp: event.target.value })}
              className="w-full rounded-xl border border-sand bg-cream/35 px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:bg-white focus:outline-none"
            />
          </label>

          <div>
            <span className="mb-1.5 block text-xs font-semibold text-ink/75">
              {lang === 'bn' ? 'ডেলিভারি এরিয়া *' : 'Delivery area *'}
            </span>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'inside', label: lang === 'bn' ? `ঢাকার ভেতরে (৳${insideDeliveryFee})` : `Inside Dhaka (৳${insideDeliveryFee})` },
                { id: 'outside', label: lang === 'bn' ? `ঢাকার বাইরে (৳${outsideDeliveryFee})` : `Outside Dhaka (৳${outsideDeliveryFee})` },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onDeliveryAreaChange(opt.id)}
                  className={`min-h-10 rounded-xl border px-3 text-xs font-semibold transition ${
                    customer.area === opt.id
                      ? 'border-brand bg-brand text-white shadow-xs'
                      : 'border-sand bg-cream/40 text-ink/80 hover:border-brand/40'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink/75">
              <CalendarDays size={13} className="text-brand" />
              <span>{lang === 'bn' ? 'ডেলিভারি তারিখ (কবে লাগবে?) *' : 'Delivery date (When do you need it?) *'}</span>
            </span>
            <input
              id="mix-delivery-date"
              type="date"
              min={minDeliveryDate}
              value={customer.deliveryDate || ''}
              onChange={(event) => onUpdateCustomer({ deliveryDate: event.target.value }, true)}
              className="w-full rounded-xl border border-sand bg-cream/35 px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:bg-white focus:outline-none"
            />
            {customer.deliveryDate && dateStatus && (
              <p
                className={`mt-1 text-[11px] font-medium ${
                  !dateStatus.allowed ? 'text-red-600' : rushCharge > 0 ? 'text-amber-800' : 'text-emerald-700'
                }`}
              >
                {!dateStatus.allowed
                  ? lang === 'bn'
                    ? `এই এরিয়ার জন্য সর্বনিম্ন তারিখ ${longDate(minDeliveryDate)} বা তার পরে সিলেক্ট করুন।`
                    : `Earliest date for this area is ${longDate(minDeliveryDate)}.`
                  : rushCharge > 0
                    ? `${longDate(customer.deliveryDate)} · +৳${rushCharge} ${lang === 'bn' ? 'জরুরি চার্জ' : 'rush fee'}`
                    : `${longDate(customer.deliveryDate)} · ${lang === 'bn' ? 'স্ট্যান্ডার্ড ডেলিভারি (অতিরিক্ত চার্জ নেই)' : 'Standard delivery (no rush fee)'}`}
              </p>
            )}
            {rushHelpText && <p className="mt-1 text-[10px] leading-4 text-ink/50">{rushHelpText}</p>}
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink/75">
              <MapPin size={13} className="text-brand" />
              <span>{lang === 'bn' ? 'ডেলিভারি ঠিকানা' : 'Delivery address'}</span>
            </span>
            <input
              type="text"
              value={customer.address || ''}
              placeholder={lang === 'bn' ? 'বাসা, রোড, এলাকা, জেলা' : 'House, road, area, district'}
              onChange={(event) => onUpdateCustomer({ address: event.target.value })}
              className="w-full rounded-xl border border-sand bg-cream/35 px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:bg-white focus:outline-none"
            />
          </label>

          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-xs font-semibold text-ink/75">{copy.notes}</span>
            <textarea
              rows={2}
              value={customer.notes}
              placeholder={copy.notesPlaceholder}
              onChange={(event) => onUpdateCustomer({ notes: event.target.value })}
              className="w-full rounded-xl border border-sand bg-cream/35 px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:bg-white focus:outline-none"
            />
          </label>
        </div>

        <div className="mt-6 rounded-2xl border border-sand bg-cream/45 p-4 sm:p-5">
          <dl className="divide-y divide-sand/80 text-sm">
            <div className="flex items-center justify-between py-2">
              <dt className="text-ink/65">
                A4 · {pageCount} {lang === 'bn' ? 'পৃষ্ঠার কাস্টম ম্যাগাজিন' : 'Pages Custom Magazine'}
              </dt>
              <dd className="font-semibold text-ink">৳{price}</dd>
            </div>
            <div className="flex items-center justify-between py-2">
              <dt className="inline-flex items-center gap-1.5 text-ink/65">
                <Truck size={14} />{' '}
                {customer.area === 'outside'
                  ? lang === 'bn'
                    ? 'ডেলিভারি (ঢাকার বাইরে)'
                    : 'Delivery (Outside Dhaka)'
                  : lang === 'bn'
                    ? 'ডেলিভারি (ঢাকার ভেতরে)'
                    : 'Delivery (Inside Dhaka)'}
              </dt>
              <dd className="font-semibold text-ink">৳{deliveryCharge}</dd>
            </div>
            {rushCharge > 0 && (
              <div className="flex items-center justify-between py-2 text-amber-900">
                <dt>{lang === 'bn' ? 'জরুরি ডেলিভারি চার্জ' : 'Urgent / Rush fee'}</dt>
                <dd className="font-semibold">+৳{rushCharge}</dd>
              </div>
            )}
            <div className="flex items-baseline justify-between pt-3 text-base">
              <dt className="font-semibold text-ink">{lang === 'bn' ? 'সর্বমোট মূল্য' : 'Total Payable'}</dt>
              <dd className="font-serif text-2xl font-bold text-brand">৳{grandTotal}</dd>
            </div>
          </dl>

          {submitError && (
            <div role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {submitError}
            </div>
          )}

          <button
            type="button"
            disabled={submittingOrder}
            onClick={onConfirmOrder}
            className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-md transition hover:bg-brand-dark disabled:opacity-60"
          >
            {submittingOrder ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
            <span>
              {submittingOrder
                ? lang === 'bn'
                  ? 'অর্ডার সেভ হচ্ছে…'
                  : 'Confirming Order…'
                : copy.submitOrder}
            </span>
          </button>
        </div>
      </section>
    </div>
  )
}
