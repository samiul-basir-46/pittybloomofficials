import {
  ArrowRight,
  ArrowRightLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Layers,
  Link2,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react'
import { MIX_MAX_PAGES, MIX_MIN_PAGES } from '../mixCatalog'
import { PAGE_TIERS } from '../mixHelpers'
import PageArtwork, { SpreadArtwork } from '../PageArtwork'
import MixCustomFields from './MixCustomFields'

function CoverSlotCard({
  type,
  slot,
  pageNum,
  template,
  lang,
  copy,
  isFlashing,
  textsBySlot,
  onOpenPicker,
  onClearCover,
  onChangeText,
}) {
  const isFront = type === 'front'
  const label = isFront ? copy.frontCover : copy.backCover
  const emptyPrompt = isFront ? copy.chooseFront : copy.chooseBack

  return (
    <div
      id={`mix-slot-${type}`}
      className={`flex flex-col overflow-hidden rounded-2xl border bg-white transition-all duration-200 ${
        isFlashing
          ? 'border-brand ring-2 ring-brand ring-offset-2 ring-offset-cream'
          : template
            ? 'border-brand/25 shadow-[0_6px_20px_rgba(81,46,48,0.08)] hover:border-brand/50'
            : 'border-sand/90 hover:border-brand/40'
      }`}
    >
      <button
        type="button"
        onClick={() => onOpenPicker({ type })}
        aria-label={
          template
            ? `${label} (${copy.pageN(pageNum)}): ${template.title}`
            : `${label} (${copy.pageN(pageNum)}): ${emptyPrompt}`
        }
        className="group relative block w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
      >
        {template ? (
          <div className="relative">
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 z-10 w-2.5 ${
                isFront
                  ? 'left-0 bg-gradient-to-r from-black/20 via-black/5 to-transparent'
                  : 'right-0 bg-gradient-to-l from-black/20 via-black/5 to-transparent'
              }`}
            />
            <PageArtwork page={template} />
            <span className="absolute left-2 top-2 inline-flex items-center rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-brand shadow-xs">
              {copy.pageN(pageNum)}
            </span>
          </div>
        ) : (
          <div className="flex aspect-[1/1.4142] w-full flex-col items-center justify-center p-3 sm:p-4">
            <div className="relative flex size-full flex-col items-center justify-center rounded-xl border border-dashed border-brand/30 bg-gradient-to-b from-[#FFFDFD] to-[#F9EFF2] px-2 text-center transition group-hover:border-brand group-hover:from-[#FFF9FB] group-hover:to-[#F3E2E7]">
              <span className="absolute left-2.5 top-2.5 rounded-full bg-white/90 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-brand/75 ring-1 ring-sand">
                {copy.pageN(pageNum)}
              </span>
              <span className="grid size-10 place-items-center rounded-full bg-brand text-white shadow-sm transition duration-200 group-hover:scale-110">
                <Plus size={17} />
              </span>
              <span className="mt-2.5 text-xs font-semibold leading-tight text-brand">{emptyPrompt}</span>
            </div>
          </div>
        )}
      </button>

      <div className="flex items-center justify-between gap-2 border-t border-sand/80 bg-[#FFFEFE] px-3 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-ink">
            {label} · <span className="text-brand">{copy.pageN(pageNum)}</span>
          </p>
          <p className="truncate text-[10px] text-ink/55">
            {template
              ? lang === 'bn'
                ? template.titleBn
                : template.title
              : lang === 'bn'
                ? 'শুধুমাত্র কভার টেমপ্লেট'
                : 'Cover template only'}
          </p>
        </div>
        {template && (
          <button
            type="button"
            aria-label={`Remove ${label}`}
            onClick={() => onClearCover(type)}
            className="grid size-7 shrink-0 place-items-center rounded-lg text-ink/45 transition hover:bg-red-50 hover:text-red-700"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {template?.customFields?.length > 0 && (
        <div className="bg-cream/35 px-3 pb-3">
          <MixCustomFields
            slotUid={slot.uid}
            customFields={template.customFields}
            textsBySlot={textsBySlot}
            lang={lang}
            testIdPrefix={`step1-${type}`}
            onChangeText={onChangeText}
          />
        </div>
      )}
    </div>
  )
}

export default function MixTemplateStep({
  lang,
  copy,
  pageCount,
  price,
  nextTierPrice,
  shrinkArmed,
  structure,
  frontSlot,
  spreadSlots,
  backSlot,
  textsBySlot,
  chosenPagesCount,
  filledSpreadsCount,
  completionPct,
  flashTargetKey,
  getTemplate,
  isSpreadSlotComplete,
  onQuickFillSample,
  onClearAllSlots,
  onOpenPicker,
  onClearCover,
  onSetSpreadMode,
  onClearSinglePage,
  onClearSpreadSlot,
  onSwapPairPages,
  onMoveSpread,
  onChangeText,
  onIncreasePages,
  onDecreasePages,
  onSetExactPageCount,
  onContinueToPreview,
}) {
  return (
    <>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_350px] lg:gap-8">
        <div className="min-w-0 space-y-6">
          <section className="relative overflow-hidden rounded-3xl border border-sand bg-gradient-to-br from-white via-[#FFF9FA] to-[#F5E6EB] p-5 shadow-[0_10px_30px_rgba(81,46,48,0.05)] sm:p-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-brand">
                  <Sparkles size={11} />{' '}
                  {lang === 'bn' ? '৪-পৃষ্ঠা ফোল্ড স্টুডিও' : '4-Page Signature Studio'}
                </span>
                <h1 className="mt-2.5 font-serif text-3xl font-semibold tracking-tight text-brand sm:text-5xl">
                  {copy.pageTitle}
                </h1>
                <p className="mt-2 text-sm leading-6 text-ink/70">{copy.lead}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onQuickFillSample}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-brand/25 bg-white px-3.5 text-xs font-semibold text-brand shadow-xs transition hover:border-brand hover:bg-cream"
                >
                  <Sparkles size={13} /> {copy.fillSample}
                </button>
                {chosenPagesCount > 0 && (
                  <button
                    type="button"
                    onClick={onClearAllSlots}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-sand bg-white/85 px-3 text-xs font-medium text-ink/65 transition hover:border-red-300 hover:text-red-700"
                  >
                    <RotateCcw size={12} /> {copy.clearAll}
                  </button>
                )}
              </div>
            </div>

            <div className="mt-5 rounded-2xl border border-sand/80 bg-white/85 p-3.5 backdrop-blur-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                <span className="text-ink/75">
                  {copy.pagesChosen(chosenPagesCount, pageCount)} · {copy.spreadsChosen(filledSpreadsCount, spreadSlots.length)}
                </span>
                <span className="text-brand">{completionPct}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-sand">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-brand to-[#8B4B57] transition-all duration-300"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>
          </section>

          <section
            aria-label={lang === 'bn' ? 'ম্যাগাজিন কভার' : 'Book Covers'}
            className="rounded-3xl border border-sand bg-white p-4 shadow-xs sm:p-6"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand/65">
                  {lang === 'bn' ? `ধাপ ক · পেজ ১ ও পেজ ${pageCount}` : `Section A · Page 1 & Page ${pageCount}`}
                </p>
                <h2 className="font-serif text-xl font-semibold text-ink sm:text-2xl">
                  {lang === 'bn' ? 'ফ্রন্ট কভার ও ব্যাক কভার' : 'Front Cover & Back Cover'}
                </h2>
              </div>
              <span className="rounded-full bg-cream px-3 py-1 text-[11px] font-semibold text-brand ring-1 ring-sand">
                {lang === 'bn' ? 'আলাদা কভার পজিশন' : 'Dedicated cover slots'}
              </span>
            </div>

            <div className="mx-auto grid max-w-[540px] grid-cols-2 gap-3.5 sm:gap-6">
              <CoverSlotCard
                type="front"
                slot={frontSlot}
                pageNum={1}
                template={getTemplate(frontSlot.templateId, 'front')}
                lang={lang}
                copy={copy}
                isFlashing={flashTargetKey === 'front'}
                textsBySlot={textsBySlot}
                onOpenPicker={onOpenPicker}
                onClearCover={onClearCover}
                onChangeText={onChangeText}
              />
              <CoverSlotCard
                type="back"
                slot={backSlot}
                pageNum={pageCount}
                template={getTemplate(backSlot.templateId, 'back')}
                lang={lang}
                copy={copy}
                isFlashing={flashTargetKey === 'back'}
                textsBySlot={textsBySlot}
                onOpenPicker={onOpenPicker}
                onClearCover={onClearCover}
                onChangeText={onChangeText}
              />
            </div>
          </section>

          <section
            aria-label="Connected magazine spreads"
            className="rounded-3xl border border-sand bg-white p-4 shadow-xs sm:p-6"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand/65">
                  {lang === 'bn'
                    ? `ধাপ খ · ভেতরের ${pageCount - 2} পৃষ্ঠা (${spreadSlots.length}টি জোড়া স্প্রেড)`
                    : `Section B · ${pageCount - 2} Inside Pages (${spreadSlots.length} Facing Pair${spreadSlots.length === 1 ? '' : 's'})`}
                </p>
                <h2 className="font-serif text-xl font-semibold text-ink sm:text-2xl">
                  {lang === 'bn'
                    ? 'ভেতরের পাতা (সিঙ্গেল পেজ বা কানেক্টেড স্প্রেড)'
                    : 'Inside Pages (Single Pages or Connected Spreads)'}
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cream px-3 py-1 text-[11px] font-semibold text-brand ring-1 ring-sand">
                <Link2 size={12} />
                {lang === 'bn'
                  ? 'আলাদা সিঙ্গেল পেজ বা ২পৃ যুক্ত স্প্রেড'
                  : 'Pick Single Pages or 2p Connected Spreads'}
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {structure.spreads.map((spec) => {
                const slot = spreadSlots[spec.spreadIndex]
                if (!slot) return null
                const spreadTpl = slot.mode !== 'single-pair' ? getTemplate(slot.templateId, 'spread') : null
                const leftSingleTpl = slot.mode === 'single-pair' ? getTemplate(slot.leftTemplateId, 'single') : null
                const rightSingleTpl = slot.mode === 'single-pair' ? getTemplate(slot.rightTemplateId, 'single') : null
                const hasConnectedChosen = Boolean(spreadTpl)
                const hasAnySingleChosen = Boolean(leftSingleTpl || rightSingleTpl)
                const spreadComplete = isSpreadSlotComplete(slot)
                const spreadKey = `spread-${spec.spreadIndex}`
                const isFlashing = flashTargetKey === spreadKey
                const spreadTitle = copy.connectedSpreadTitle(spec.spreadNumber, spec.leftPage, spec.rightPage)
                const pageRange = copy.spreadLabel(spec.leftPage, spec.rightPage)

                return (
                  <div
                    key={slot.uid}
                    id={`mix-${spreadKey}`}
                    data-testid={`connected-spread-${spec.leftPage}-${spec.rightPage}`}
                    className={`flex flex-col overflow-hidden rounded-2xl border bg-gradient-to-b from-[#FCF7F8] to-[#F5EBEE] transition-all duration-200 ${
                      isFlashing
                        ? 'border-brand ring-2 ring-brand ring-offset-2 ring-offset-cream'
                        : spreadComplete
                          ? 'border-brand/30 shadow-[0_8px_22px_rgba(81,46,48,0.08)]'
                          : 'border-sand'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[11px] font-semibold">
                      <span className="inline-flex items-center gap-1.5 text-brand">
                        {hasConnectedChosen ? <Link2 size={12} /> : <BookOpen size={12} />}
                        <span>{pageRange}</span>
                      </span>
                      <div className="inline-flex rounded-full border border-sand bg-white p-0.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() => onSetSpreadMode(spec.spreadIndex, 'single-pair')}
                          className={`rounded-full px-2.5 py-0.5 font-semibold transition ${
                            slot.mode === 'single-pair'
                              ? 'bg-brand text-white'
                              : 'text-ink/60 hover:text-brand'
                          }`}
                        >
                          {lang === 'bn' ? 'সিঙ্গেল পেজ' : 'Single Pages'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSetSpreadMode(spec.spreadIndex, 'spread')
                            if (!getTemplate(slot.templateId, 'spread')) {
                              onOpenPicker({ type: 'spread', spreadIndex: spec.spreadIndex })
                            }
                          }}
                          className={`rounded-full px-2.5 py-0.5 font-semibold transition ${
                            hasConnectedChosen ? 'bg-brand text-white' : 'text-ink/65 hover:text-brand'
                          }`}
                        >
                          {lang === 'bn' ? '২পৃ কানেক্টেড' : 'Connected 2p'}
                        </button>
                      </div>
                    </div>

                    {hasConnectedChosen ? (
                      <button
                        type="button"
                        onClick={() => onOpenPicker({ type: 'spread', spreadIndex: spec.spreadIndex })}
                        aria-label={`${spreadTitle}: ${spreadTpl.title}`}
                        className="group relative mx-2.5 overflow-hidden rounded-xl border border-sand/90 bg-white text-left shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                      >
                        <div className="relative">
                          <SpreadArtwork spread={spreadTpl} compact />
                          <span className="absolute left-2 top-2 rounded-full bg-white/92 px-2 py-0.5 text-[9px] font-bold text-brand shadow-xs">
                            P{spec.leftPage}
                          </span>
                          <span className="absolute right-2 top-2 rounded-full bg-white/92 px-2 py-0.5 text-[9px] font-bold text-brand shadow-xs">
                            P{spec.rightPage}
                          </span>
                          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-white/92 px-2 py-0.5 text-[9px] font-bold text-brand shadow-xs">
                            <Link2 size={9} /> {lang === 'bn' ? '২পৃ যুক্ত' : '2p Connected'}
                          </span>
                        </div>
                      </button>
                    ) : (
                      <div className="mx-2.5 space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { side: 'left', pageNum: spec.leftPage, tpl: leftSingleTpl },
                            { side: 'right', pageNum: spec.rightPage, tpl: rightSingleTpl },
                          ].map(({ side, pageNum, tpl: singleTpl }) => (
                            <div
                              key={side}
                              className="relative overflow-hidden rounded-xl border border-sand/90 bg-white shadow-xs"
                            >
                              <button
                                type="button"
                                onClick={() => onOpenPicker({ type: 'single', spreadIndex: spec.spreadIndex, side })}
                                aria-label={
                                  singleTpl
                                    ? `${copy.pageN(pageNum)}: ${singleTpl.title}`
                                    : `${copy.pageN(pageNum)}: ${lang === 'bn' ? 'সিঙ্গেল পেজ বাছাই করুন' : 'Choose Single Page'}`
                                }
                                className="group relative block w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
                              >
                                {singleTpl ? (
                                  <div className="relative">
                                    <PageArtwork page={singleTpl} compact />
                                    <span className="absolute left-1.5 top-1.5 rounded-full bg-white/92 px-2 py-0.5 text-[9px] font-bold text-brand shadow-xs">
                                      P{pageNum}
                                    </span>
                                  </div>
                                ) : (
                                  <div className="relative flex aspect-[1/1.4142] w-full flex-col items-center justify-center bg-gradient-to-b from-[#FFFDFD] to-[#F9EFF2] p-2 text-center transition group-hover:from-[#FFF9FB] group-hover:to-[#F3E2E7]">
                                    <span className="absolute left-1.5 top-1.5 rounded bg-white/90 px-1.5 py-0.5 text-[9px] font-bold text-brand/75 ring-1 ring-sand">
                                      {copy.pageN(pageNum)}
                                    </span>
                                    <span className="grid size-8 place-items-center rounded-full bg-brand text-white shadow-sm transition group-hover:scale-110">
                                      <Plus size={14} />
                                    </span>
                                    <span className="mt-1.5 text-[10px] font-semibold leading-tight text-brand">
                                      {lang === 'bn' ? `পেজ ${pageNum} (সিঙ্গেল)` : `Page ${pageNum} (Single)`}
                                    </span>
                                  </div>
                                )}
                              </button>

                              {singleTpl && (
                                <button
                                  type="button"
                                  aria-label={`Remove ${copy.pageN(pageNum)}`}
                                  onClick={() => onClearSinglePage(spec.spreadIndex, side)}
                                  className="absolute right-1.5 top-1.5 z-10 grid size-6 place-items-center rounded-full bg-white/92 text-ink/60 shadow-xs transition hover:bg-red-50 hover:text-red-700"
                                >
                                  <X size={12} />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>

                        {!hasAnySingleChosen && (
                          <button
                            type="button"
                            onClick={() => onOpenPicker({ type: 'spread', spreadIndex: spec.spreadIndex })}
                            aria-label={`${spreadTitle}: ${copy.chooseSpread}`}
                            className="flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-brand/25 bg-white px-3 py-1.5 text-[11px] font-semibold text-brand shadow-xs transition hover:border-brand hover:bg-cream"
                          >
                            <Link2 size={13} />
                            <span>
                              {lang === 'bn'
                                ? `অথবা ২-পৃষ্ঠার কানেক্টেড স্প্রেড নিন (${spec.leftPage}–${spec.rightPage})`
                                : `Or choose Connected 2-Page Spread (${spec.leftPage}–${spec.rightPage})`}
                            </span>
                          </button>
                        )}
                      </div>
                    )}

                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-sand/80 bg-white/85 px-3 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-semibold text-ink">
                          {hasConnectedChosen
                            ? lang === 'bn'
                              ? spreadTpl.titleBn
                              : spreadTpl.title
                            : hasAnySingleChosen
                              ? `${leftSingleTpl ? (lang === 'bn' ? leftSingleTpl.titleBn : leftSingleTpl.title) : `P${spec.leftPage} —`} · ${rightSingleTpl ? (lang === 'bn' ? rightSingleTpl.titleBn : rightSingleTpl.title) : `P${spec.rightPage} —`}`
                              : lang === 'bn'
                                ? `পেজ ${spec.leftPage} ও ${spec.rightPage} (সিঙ্গেল বা ২পৃ স্প্রেড)`
                                : `Pages ${spec.leftPage} & ${spec.rightPage} · Single or 2p Spread`}
                        </p>
                        <p className="truncate text-[10px] text-ink/55">
                          {hasConnectedChosen
                            ? `${copy.connectedBadge} · ${pageRange}`
                            : hasAnySingleChosen
                              ? lang === 'bn'
                                ? `আলাদা সিঙ্গেল পেজ · ${pageRange}`
                                : `Individual single pages · ${pageRange}`
                              : lang === 'bn'
                                ? 'যেকোনো পাতায় সিঙ্গেল বা ২ পাতায় স্প্রেড বসান'
                                : 'Tap Page left/right for single, or button above for 2p spread'}
                        </p>
                      </div>

                      {(hasConnectedChosen || hasAnySingleChosen) && (
                        <div className="flex shrink-0 items-center gap-0.5">
                          {hasAnySingleChosen && (
                            <button
                              type="button"
                              aria-label={`Swap Page ${spec.leftPage} and Page ${spec.rightPage}`}
                              title={lang === 'bn' ? 'বাম ও ডান পাতা অদলবদল করুন' : 'Swap left & right pages'}
                              onClick={() => onSwapPairPages(spec.spreadIndex)}
                              className="grid size-7 place-items-center rounded-lg bg-cream text-brand transition hover:bg-sand"
                            >
                              <ArrowRightLeft size={13} />
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Move ${pageRange} earlier`}
                            disabled={spec.spreadIndex <= 0}
                            onClick={() => onMoveSpread(spec.spreadIndex, -1)}
                            className="grid size-7 place-items-center rounded-lg bg-cream text-brand transition hover:bg-sand disabled:opacity-30"
                          >
                            <ChevronLeft size={14} />
                          </button>
                          <button
                            type="button"
                            aria-label={`Move ${pageRange} later`}
                            disabled={spec.spreadIndex >= spreadSlots.length - 1}
                            onClick={() => onMoveSpread(spec.spreadIndex, 1)}
                            className="grid size-7 place-items-center rounded-lg bg-cream text-brand transition hover:bg-sand disabled:opacity-30"
                          >
                            <ChevronRight size={14} />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${pageRange}`}
                            onClick={() => onClearSpreadSlot(spec.spreadIndex)}
                            className="grid size-7 place-items-center rounded-lg text-ink/45 transition hover:bg-red-50 hover:text-red-700"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      )}
                    </div>

                    {hasConnectedChosen && spreadTpl?.customFields?.length > 0 && (
                      <div className="border-t border-sand/70 bg-white px-3 pb-3">
                        <MixCustomFields
                          slotUid={slot.uid}
                          customFields={spreadTpl.customFields}
                          textsBySlot={textsBySlot}
                          lang={lang}
                          testIdPrefix={`step1-spread-${spec.spreadIndex}`}
                          onChangeText={onChangeText}
                        />
                      </div>
                    )}
                    {hasAnySingleChosen &&
                      ((leftSingleTpl?.customFields?.length || 0) > 0 || (rightSingleTpl?.customFields?.length || 0) > 0) && (
                        <div className="space-y-3 border-t border-sand/70 bg-white px-3 pb-3 pt-2">
                          {leftSingleTpl?.customFields?.length > 0 && (
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-wide text-brand">
                                {copy.pageN(spec.leftPage)} · {lang === 'bn' ? leftSingleTpl.titleBn : leftSingleTpl.title}
                              </p>
                              <MixCustomFields
                                slotUid={`${slot.uid}-L`}
                                customFields={leftSingleTpl.customFields}
                                textsBySlot={textsBySlot}
                                lang={lang}
                                testIdPrefix={`step1-single-${spec.leftPage}`}
                                onChangeText={onChangeText}
                              />
                            </div>
                          )}
                          {rightSingleTpl?.customFields?.length > 0 && (
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-wide text-brand">
                                {copy.pageN(spec.rightPage)} · {lang === 'bn' ? rightSingleTpl.titleBn : rightSingleTpl.title}
                              </p>
                              <MixCustomFields
                                slotUid={`${slot.uid}-R`}
                                customFields={rightSingleTpl.customFields}
                                textsBySlot={textsBySlot}
                                lang={lang}
                                testIdPrefix={`step1-single-${spec.rightPage}`}
                                onChangeText={onChangeText}
                              />
                            </div>
                          )}
                        </div>
                      )}
                  </div>
                )
              })}
            </div>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#512E30] via-[#452426] to-[#341A1C] p-5 text-white shadow-[0_18px_40px_-20px_rgba(52,26,28,0.65)] sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/65">
                  {copy.pagesLabel}
                </p>
                <div className="mt-2.5 flex items-center gap-2.5">
                  <button
                    type="button"
                    aria-label="Decrease pages"
                    disabled={pageCount <= MIX_MIN_PAGES}
                    onClick={onDecreasePages}
                    className={`grid size-9 place-items-center rounded-full border transition ${
                      shrinkArmed
                        ? 'border-amber-300 bg-amber-400 text-ink'
                        : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                    } disabled:cursor-not-allowed disabled:opacity-35`}
                  >
                    <Minus size={15} />
                  </button>
                  <span data-testid="mix-page-count" className="min-w-9 text-center font-serif text-3xl font-bold text-white">
                    {pageCount}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase pages"
                    disabled={pageCount >= MIX_MAX_PAGES}
                    onClick={onIncreasePages}
                    className="grid size-9 place-items-center rounded-full border border-white/25 bg-white/10 text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <Plus size={15} />
                  </button>
                </div>
              </div>

              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/65">{copy.priceLabel}</p>
                <p data-testid="mix-price" className="mt-1.5 font-serif text-3xl font-bold text-[#F9DCE4] sm:text-4xl">
                  ৳{price}
                </p>
              </div>
            </div>

            <div className="mt-4 border-t border-white/12 pt-4">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/60">
                {lang === 'bn' ? '৪ পৃষ্ঠার ফোল্ড অপশন' : '4-Page Fold Tiers'}
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {PAGE_TIERS.map((tier) => {
                  const active = tier === pageCount
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => onSetExactPageCount(tier)}
                      className={`min-h-8 rounded-xl text-xs font-semibold transition ${
                        active ? 'bg-white text-brand shadow-xs' : 'bg-white/10 text-white/80 hover:bg-white/20 hover:text-white'
                      }`}
                    >
                      {tier}p
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-2xl bg-black/20 px-3.5 py-2.5 text-xs text-white/80">
              <span>{nextTierPrice ? copy.nextTier(nextTierPrice) : copy.maxTier}</span>
              <span className="font-semibold text-[#F9DCE4]">
                {lang === 'bn' ? 'আনলিমিটেড ছবি' : 'Unlimited photos'}
              </span>
            </div>
          </section>

          <section
            aria-label={lang === 'bn' ? 'পেজ স্ট্রাকচার ম্যাপ' : 'Live page structure'}
            className="rounded-3xl border border-sand bg-white p-5 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand/65">
                {lang === 'bn' ? 'অটো পেজ স্ট্রাকচার' : 'Live Page Structure'}
              </p>
              <span className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-bold text-brand">{pageCount}p</span>
            </div>
            <ul className="mt-3 space-y-1.5 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenPicker({ type: 'front' })}
                  className="flex w-full items-center justify-between rounded-xl border border-sand/80 bg-cream/55 px-3 py-2 text-left transition hover:border-brand/40"
                >
                  <span className="font-semibold text-ink">
                    <span className="mr-2 font-mono text-[11px] text-brand">1</span>
                    {copy.frontCover}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      getTemplate(frontSlot.templateId, 'front')
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-white text-ink/50 ring-1 ring-sand'
                    }`}
                  >
                    {getTemplate(frontSlot.templateId, 'front') ? '✓' : lang === 'bn' ? 'খালি' : 'Empty'}
                  </span>
                </button>
              </li>
              {structure.spreads.map((spec) => {
                const slot = spreadSlots[spec.spreadIndex]
                const isSingle = slot?.mode === 'single-pair'
                const leftFilled = Boolean(getTemplate(slot?.leftTemplateId, 'single'))
                const rightFilled = Boolean(getTemplate(slot?.rightTemplateId, 'single'))
                const filled = isSpreadSlotComplete(slot)
                const partialSingle = isSingle && (leftFilled || rightFilled) && !filled
                return (
                  <li key={`map-${spec.spreadIndex}`}>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenPicker(
                          isSingle
                            ? { type: 'single', spreadIndex: spec.spreadIndex, side: leftFilled && !rightFilled ? 'right' : 'left' }
                            : { type: 'spread', spreadIndex: spec.spreadIndex },
                        )
                      }
                      className="flex w-full items-center justify-between rounded-xl border border-sand/80 bg-white px-3 py-2 text-left transition hover:border-brand/40"
                    >
                      <span className="font-medium text-ink">
                        <span className="mr-2 font-mono text-[11px] font-bold text-brand">
                          {spec.leftPage}–{spec.rightPage}
                        </span>
                        {isSingle
                          ? lang === 'bn'
                            ? 'সিঙ্গেল পেজ (২টি)'
                            : 'Single Pages (2)'
                          : lang === 'bn'
                            ? `স্প্রেড ${spec.spreadNumber}`
                            : `Spread ${spec.spreadNumber}`}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          filled
                            ? 'bg-emerald-50 text-emerald-700'
                            : partialSingle
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-cream text-ink/50 ring-1 ring-sand'
                        }`}
                      >
                        {filled ? '✓' : partialSingle ? '1/2' : lang === 'bn' ? 'খালি' : 'Empty'}
                      </span>
                    </button>
                  </li>
                )
              })}
              <li>
                <button
                  type="button"
                  onClick={() => onOpenPicker({ type: 'back' })}
                  className="flex w-full items-center justify-between rounded-xl border border-sand/80 bg-cream/55 px-3 py-2 text-left transition hover:border-brand/40"
                >
                  <span className="font-semibold text-ink">
                    <span className="mr-2 font-mono text-[11px] text-brand">{pageCount}</span>
                    {copy.backCover}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      getTemplate(backSlot.templateId, 'back')
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-white text-ink/50 ring-1 ring-sand'
                    }`}
                  >
                    {getTemplate(backSlot.templateId, 'back') ? '✓' : lang === 'bn' ? 'খালি' : 'Empty'}
                  </span>
                </button>
              </li>
            </ul>
          </section>

          <section className="rounded-3xl border border-sand bg-white p-5 shadow-xs">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand/65">
              {lang === 'bn' ? 'কীভাবে তৈরি করবেন' : 'How it works'}
            </p>
            <ol className="mt-3.5 space-y-3 text-xs leading-5 text-ink/75">
              {[
                { icon: Layers, text: copy.guide1 },
                { icon: Link2, text: copy.guide2 },
                { icon: ImagePlus, text: copy.guide3 },
              ].map(({ icon: Icon, text }, idx) => (
                <li key={idx} className="flex items-start gap-3">
                  <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-xl bg-cream text-brand ring-1 ring-sand">
                    <Icon size={14} />
                  </span>
                  <span>{text}</span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-0 sm:bottom-4 sm:px-6">
        <div className="pointer-events-auto mx-auto flex max-w-[820px] flex-col gap-2 border-t border-sand bg-white/95 px-3.5 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] pt-2.5 shadow-[0_-10px_28px_rgba(42,26,28,0.1)] backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:rounded-2xl sm:border sm:border-brand/15 sm:px-5 sm:py-3 sm:shadow-[0_14px_40px_rgba(81,46,48,0.16)]">
          <div className="flex items-center justify-between gap-3 text-xs font-medium text-ink/75 sm:justify-start sm:text-sm">
            <span>{copy.pagesChosen(chosenPagesCount, pageCount)}</span>
            <span className="text-mist">·</span>
            <span>{lang === 'bn' ? 'আনলিমিটেড ছবি' : 'Unlimited photos'}</span>
            <span className="text-mist">·</span>
            <strong className="font-serif text-base text-brand sm:text-lg">৳{price}</strong>
          </div>
          <button
            type="button"
            onClick={onContinueToPreview}
            className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark active:scale-[0.99] sm:w-auto sm:rounded-full"
          >
            <span>{lang === 'bn' ? 'ম্যাগাজিন প্রিভিউ দেখুন' : 'Preview Magazine'}</span>
            <ArrowRight size={17} />
          </button>
        </div>
      </div>
    </>
  )
}
