import { ArrowLeft, ArrowRight, Link2 } from 'lucide-react'
import PageArtwork, { SpreadArtwork } from '../PageArtwork'
import MixFlipbook from '../MixFlipbook'
import MixCustomFields from './MixCustomFields'

export default function MixPreviewStep({
  lang,
  copy,
  pageCount,
  price,
  flipbookPages,
  structure,
  frontSlot,
  spreadSlots,
  backSlot,
  textsBySlot,
  getTemplate,
  onChangeText,
  onEditTemplates,
  onContinueToOrder,
}) {
  const frontTpl = getTemplate(frontSlot.templateId, 'front')
  const backTpl = getTemplate(backSlot.templateId, 'back')

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onEditTemplates}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-sand bg-white px-4 text-xs font-semibold text-brand shadow-xs transition hover:border-brand hover:bg-cream"
        >
          <ArrowLeft size={14} /> {copy.changePages}
        </button>
        <span className="rounded-full bg-brand/10 px-3.5 py-1 text-xs font-semibold text-brand">
          {lang === 'bn' ? 'ম্যাগাজিন টেমপ্লেট প্রিভিউ' : 'Magazine Template Preview'}
        </span>
      </div>

      <section className="rounded-3xl border border-sand bg-white p-5 shadow-xs sm:p-8 lg:p-10">
        <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-12">
          <div className="min-w-0">
            <MixFlipbook pages={flipbookPages} copy={copy} />
          </div>

          <div className="flex flex-col items-center text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand sm:text-sm">
              {lang === 'bn' ? 'কাস্টম ম্যাগাজিন' : 'Build Your Own Magazine'}
            </p>
            <h1 className="mt-2.5 font-serif text-2xl font-semibold text-ink sm:mt-3 sm:text-4xl">
              {copy.reviewTitle}
            </h1>
            <p className="mt-2.5 max-w-md text-sm leading-6 text-ink/70">
              {lang === 'bn'
                ? 'আপনার নির্বাচিত ফ্রন্ট কভার, কানেক্টেড স্প্রেড ও ব্যাক কভার উল্টে দেখুন। ডিজাইন পছন্দ হলে পরের ধাপে ছবি ও ডেলিভারি তারিখ দিয়ে অর্ডার কনফার্ম করুন।'
                : 'Flip through your chosen Front Cover, Connected Spreads, Single Pages, and Back Cover. Next, upload your photos and pick your delivery date.'}
            </p>

            <div className="mt-5 w-full rounded-2xl border border-sand bg-cream/45 p-4 text-left text-sm">
              <dl className="divide-y divide-sand/80">
                <div className="flex items-center justify-between py-2">
                  <dt className="text-ink/60">{copy.pagesLabel}</dt>
                  <dd className="font-semibold text-ink">
                    A4 · {pageCount} {lang === 'bn' ? 'পৃষ্ঠা (৪-পৃষ্ঠা ফোল্ড)' : 'Pages (4-Page Fold)'}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2">
                  <dt className="text-ink/60">{lang === 'bn' ? 'ছবির সংখ্যা' : 'Photo upload limit'}</dt>
                  <dd className="font-semibold text-emerald-700">
                    {lang === 'bn' ? 'কোনো লিমিট নেই (যত খুশি)' : 'Unlimited per page'}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between pt-3 text-base">
                  <dt className="font-semibold text-ink">{copy.priceLabel}</dt>
                  <dd className="font-serif text-2xl font-bold text-brand">৳{price}</dd>
                </div>
              </dl>
            </div>

            <div className="mt-5 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={onEditTemplates}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-brand/35 bg-white px-5 text-sm font-semibold text-brand transition hover:bg-cream"
              >
                <ArrowLeft size={16} />
                <span>{lang === 'bn' ? 'টেমপ্লেট বদলান' : 'Edit Templates'}</span>
              </button>
              <button
                type="button"
                onClick={onContinueToOrder}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-white shadow-md transition hover:bg-brand-dark"
              >
                <span>{lang === 'bn' ? 'ছবি ও ডেলিভারি দিন' : 'Add Photos & Order'}</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </section>

      <section
        data-testid="preview-template-fields"
        aria-label={lang === 'bn' ? 'সম্পূর্ণ ম্যাগাজিন পেজ বিন্যাস' : 'Complete Magazine Page Arrangement'}
        className="rounded-3xl border border-sand bg-white p-5 shadow-xs sm:p-7"
      >
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-sand pb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand/65">
              {lang === 'bn' ? 'সম্পূর্ণ পেজ বিন্যাস (ফাইনাল প্রিন্ট ক্রম)' : 'Complete Page Arrangement (Final Print Order)'}
            </p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-ink">
              {lang === 'bn'
                ? 'ফ্রন্ট কভার, কানেক্টেড স্প্রেড ও ব্যাক কভার প্রিভিউ'
                : 'Front Cover, Connected Spreads & Back Cover'}
            </h2>
          </div>
          <span className="rounded-full bg-cream px-3 py-1 text-xs font-semibold text-brand ring-1 ring-sand">
            {pageCount} {lang === 'bn' ? 'পৃষ্ঠা' : 'Pages'}
          </span>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {frontTpl && (
            <article className="flex flex-col gap-3 rounded-2xl border border-sand bg-cream/30 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-brand px-2.5 py-0.5 text-[10px] font-bold text-white">
                  {copy.pageN(1)} · {copy.frontCover}
                </span>
                <span className="truncate text-xs font-semibold text-ink">
                  {lang === 'bn' ? frontTpl.titleBn : frontTpl.title}
                </span>
              </div>
              <div className="mx-auto w-full max-w-[180px] overflow-hidden rounded-xl border border-sand shadow-sm">
                <PageArtwork page={frontTpl} texts={textsBySlot[frontSlot.uid] || {}} compact />
              </div>
              <MixCustomFields
                slotUid={frontSlot.uid}
                customFields={frontTpl.customFields}
                textsBySlot={textsBySlot}
                lang={lang}
                testIdPrefix={`preview-${frontSlot.uid}`}
                onChangeText={onChangeText}
              />
            </article>
          )}

          {structure.spreads.map((spec) => {
            const slot = spreadSlots[spec.spreadIndex]
            if (!slot) return null
            if (slot.mode === 'single-pair') {
              const leftTpl = getTemplate(slot.leftTemplateId, 'single')
              const rightTpl = getTemplate(slot.rightTemplateId, 'single')
              return (
                <article
                  key={`arrangement-${slot.uid}`}
                  className="flex flex-col gap-3 rounded-2xl border border-sand bg-cream/30 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-[10px] font-bold text-white">
                      {copy.spreadLabel(spec.leftPage, spec.rightPage)} · {lang === 'bn' ? '২ সিঙ্গেল পেজ' : '2 Single Pages'}
                    </span>
                    <span className="truncate text-xs font-semibold text-ink">
                      {leftTpl ? (lang === 'bn' ? leftTpl.titleBn : leftTpl.title) : '—'} +{' '}
                      {rightTpl ? (lang === 'bn' ? rightTpl.titleBn : rightTpl.title) : '—'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {leftTpl && (
                      <div className="space-y-2">
                        <div className="overflow-hidden rounded-xl border border-sand shadow-xs">
                          <PageArtwork page={leftTpl} texts={textsBySlot[`${slot.uid}-L`] || {}} compact />
                        </div>
                        <MixCustomFields
                          slotUid={`${slot.uid}-L`}
                          customFields={leftTpl.customFields}
                          textsBySlot={textsBySlot}
                          lang={lang}
                          testIdPrefix={`preview-${slot.uid}-L`}
                          onChangeText={onChangeText}
                        />
                      </div>
                    )}
                    {rightTpl && (
                      <div className="space-y-2">
                        <div className="overflow-hidden rounded-xl border border-sand shadow-xs">
                          <PageArtwork page={rightTpl} texts={textsBySlot[`${slot.uid}-R`] || {}} compact />
                        </div>
                        <MixCustomFields
                          slotUid={`${slot.uid}-R`}
                          customFields={rightTpl.customFields}
                          textsBySlot={textsBySlot}
                          lang={lang}
                          testIdPrefix={`preview-${slot.uid}-R`}
                          onChangeText={onChangeText}
                        />
                      </div>
                    )}
                  </div>
                </article>
              )
            }

            const spreadTpl = getTemplate(slot.templateId, 'spread')
            if (!spreadTpl) return null
            return (
              <article
                key={`arrangement-${slot.uid}`}
                className="flex flex-col gap-3 rounded-2xl border border-sand bg-cream/30 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-800 px-2.5 py-0.5 text-[10px] font-bold text-white">
                    <Link2 size={10} /> {copy.spreadLabel(spec.leftPage, spec.rightPage)} · {lang === 'bn' ? 'কানেক্টেড স্প্রেড' : 'Connected 2p Spread'}
                  </span>
                  <span className="truncate text-xs font-semibold text-ink">
                    {lang === 'bn' ? spreadTpl.titleBn : spreadTpl.title}
                  </span>
                </div>
                <div className="overflow-hidden rounded-xl border border-sand shadow-sm">
                  <SpreadArtwork spread={spreadTpl} texts={textsBySlot[slot.uid] || {}} compact />
                </div>
                <MixCustomFields
                  slotUid={slot.uid}
                  customFields={spreadTpl.customFields}
                  textsBySlot={textsBySlot}
                  lang={lang}
                  testIdPrefix={`preview-${slot.uid}`}
                  onChangeText={onChangeText}
                />
              </article>
            )
          })}

          {backTpl && (
            <article className="flex flex-col gap-3 rounded-2xl border border-sand bg-cream/30 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-ink px-2.5 py-0.5 text-[10px] font-bold text-white">
                  {copy.pageN(pageCount)} · {copy.backCover}
                </span>
                <span className="truncate text-xs font-semibold text-ink">
                  {lang === 'bn' ? backTpl.titleBn : backTpl.title}
                </span>
              </div>
              <div className="mx-auto w-full max-w-[180px] overflow-hidden rounded-xl border border-sand shadow-sm">
                <PageArtwork page={backTpl} texts={textsBySlot[backSlot.uid] || {}} compact />
              </div>
              <MixCustomFields
                slotUid={backSlot.uid}
                customFields={backTpl.customFields}
                textsBySlot={textsBySlot}
                lang={lang}
                testIdPrefix={`preview-${backSlot.uid}`}
                onChangeText={onChangeText}
              />
            </article>
          )}
        </div>
      </section>
    </div>
  )
}
