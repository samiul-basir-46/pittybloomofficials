import { BookOpen, Check, Link2 } from 'lucide-react'
import PageArtwork, { SpreadArtwork } from '../PageArtwork'

export default function MixTemplatePickerDrawer({
  pickerTarget,
  lang,
  copy,
  pageCount,
  structure,
  spreadSlots,
  templatesLoading,
  pickerThemes,
  pickerTemplates,
  filterMagId,
  usedTemplateIds,
  allowDuplicateTemplates,
  getTemplate,
  isSpreadSlotComplete,
  isTemplateUsedElsewhere,
  onSelectTarget,
  onChangeFilterMag,
  onAssignTemplate,
  onClose,
}) {
  if (!pickerTarget) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Page template picker"
      className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="fixed inset-x-0 bottom-0 top-[7vh] flex flex-col overflow-hidden rounded-t-3xl bg-[#FAF5F6] shadow-2xl sm:inset-y-0 sm:left-auto sm:right-0 sm:top-0 sm:h-dvh sm:w-full sm:max-w-[740px] sm:rounded-l-3xl sm:rounded-tr-none"
      >
        <div className="border-b border-sand bg-white px-4 py-4 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-brand/60">
                {pickerTarget.type === 'front'
                  ? lang === 'bn'
                    ? 'ফ্রন্ট কভার টেমপ্লেট (শুধুমাত্র পেজ ১)'
                    : 'Front Cover Templates · Page 1 Only'
                  : pickerTarget.type === 'back'
                    ? lang === 'bn'
                      ? `ব্যাক কভার টেমপ্লেট (শুধুমাত্র পেজ ${pageCount})`
                      : `Back Cover Templates · Page ${pageCount} Only`
                    : pickerTarget.type === 'single'
                      ? lang === 'bn'
                        ? 'সিঙ্গেল পেজ টেমপ্লেট (ভেতরের এক পৃষ্ঠা)'
                        : 'Single Page Templates · Inside Page Only'
                      : lang === 'bn'
                        ? 'কানেক্টেড স্প্রেড টেমপ্লেট (২ পৃষ্ঠা একসাথে)'
                        : 'Connected 2-Page Spread Templates'}
              </p>
              <h2 className="truncate font-serif text-xl font-semibold text-brand sm:text-2xl">
                {pickerTarget.type === 'front'
                  ? copy.pickerFront
                  : pickerTarget.type === 'back'
                    ? copy.pickerBack(pageCount)
                    : pickerTarget.type === 'single'
                      ? (() => {
                          const sp = structure.spreads[pickerTarget.spreadIndex]
                          const pNum = pickerTarget.side === 'left' ? sp?.leftPage : sp?.rightPage
                          return lang === 'bn'
                            ? `সিঙ্গেল পেজ বেছে নিন (পেজ ${pNum})`
                            : `Choose Single Page (Page ${pNum})`
                        })()
                      : copy.pickerSpread(
                          structure.spreads[pickerTarget.spreadIndex]?.leftPage,
                          structure.spreads[pickerTarget.spreadIndex]?.rightPage,
                        )}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-9 shrink-0 items-center rounded-full bg-brand px-4 text-xs font-semibold text-white transition hover:bg-brand-dark"
            >
              {copy.done}
            </button>
          </div>

          {pickerTarget.type === 'single' && (
            <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {structure.spreads.flatMap((spec) => {
                const sSlot = spreadSlots[spec.spreadIndex]
                const isSpreadLocked = sSlot?.mode !== 'single-pair' && Boolean(getTemplate(sSlot?.templateId, 'spread'))
                return [
                  { side: 'left', pageNum: spec.leftPage, filled: isSpreadLocked || Boolean(getTemplate(sSlot?.leftTemplateId, 'single')) },
                  { side: 'right', pageNum: spec.rightPage, filled: isSpreadLocked || Boolean(getTemplate(sSlot?.rightTemplateId, 'single')) },
                ].map(({ side, pageNum, filled }) => {
                  const isActive = spec.spreadIndex === pickerTarget.spreadIndex && pickerTarget.side === side
                  return (
                    <button
                      key={`drawer-page-${pageNum}`}
                      type="button"
                      onClick={() => onSelectTarget({ type: 'single', spreadIndex: spec.spreadIndex, side })}
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                        isActive
                          ? 'bg-brand text-white shadow-xs'
                          : filled
                            ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                            : 'bg-cream text-ink/60 ring-1 ring-sand hover:text-brand'
                      }`}
                    >
                      P{pageNum}
                    </button>
                  )
                })
              })}
            </div>
          )}

          {pickerTarget.type === 'spread' && (
            <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {structure.spreads.map((spec) => {
                const isActive = spec.spreadIndex === pickerTarget.spreadIndex
                const isFilled = isSpreadSlotComplete(spreadSlots[spec.spreadIndex])
                return (
                  <button
                    key={`drawer-spread-${spec.spreadIndex}`}
                    type="button"
                    onClick={() => onSelectTarget({ type: 'spread', spreadIndex: spec.spreadIndex })}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                      isActive
                        ? 'bg-brand text-white shadow-xs'
                        : isFilled
                          ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                          : 'bg-cream text-ink/60 ring-1 ring-sand hover:text-brand'
                    }`}
                  >
                    P{spec.leftPage}–{spec.rightPage}
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {pickerThemes.length > 1 && (
          <div className="border-b border-sand bg-white/90 px-3 py-3 sm:px-6">
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => onChangeFilterMag('all')}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  filterMagId === 'all'
                    ? 'bg-brand text-white shadow-xs'
                    : 'border border-sand bg-cream text-ink/75 hover:border-brand hover:text-brand'
                }`}
              >
                {copy.allMagazines}
              </button>
              {pickerThemes.map((mag) => {
                const active = filterMagId === mag.id
                return (
                  <button
                    key={mag.id}
                    type="button"
                    onClick={() => onChangeFilterMag(mag.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-brand text-white shadow-xs'
                        : 'border border-sand bg-cream text-ink/75 hover:border-brand hover:text-brand'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="size-2.5 shrink-0 rounded-full border border-white/60"
                      style={{ backgroundColor: active ? '#FFFFFF' : mag.palette.accent }}
                    />
                    <span>{lang === 'bn' ? mag.nameBn : mag.name}</span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-3.5 pb-10 sm:p-6">
          {templatesLoading ? (
            <div className={pickerTarget.type === 'spread' ? 'grid grid-cols-1 gap-3.5 sm:grid-cols-2' : 'grid grid-cols-2 gap-3 sm:grid-cols-3'}>
              {Array.from({ length: pickerTarget.type === 'spread' ? 4 : 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className={`shimmer-surface rounded-2xl border border-sand ${
                    pickerTarget.type === 'spread' ? 'aspect-[2/1.4142]' : 'aspect-[1/1.4142]'
                  }`}
                />
              ))}
            </div>
          ) : pickerTemplates.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-sand bg-white px-6 py-12 text-center">
              {pickerTarget.type === 'spread' ? (
                <Link2 size={24} className="text-brand/45" />
              ) : (
                <BookOpen size={24} className="text-brand/45" />
              )}
              <p className="mt-2.5 text-sm font-semibold text-ink/80">
                {pickerTarget.type === 'spread'
                  ? lang === 'bn'
                    ? 'অ্যাডমিন প্যানেল থেকে এখনো কোনো Connected 2-Page Spread টেমপ্লেট যুক্ত করা হয়নি।'
                    : 'No Connected 2-Page Spread templates added in Admin Panel yet.'
                  : pickerTarget.type === 'front'
                    ? lang === 'bn'
                      ? 'অ্যাডমিন প্যানেল থেকে এখনো কোনো Front Cover টেমপ্লেট যুক্ত করা হয়নি।'
                      : 'No Front Cover templates added in Admin Panel yet.'
                    : pickerTarget.type === 'back'
                      ? lang === 'bn'
                        ? 'অ্যাডমিন প্যানেল থেকে এখনো কোনো Back Cover টেমপ্লেট যুক্ত করা হয়নি।'
                        : 'No Back Cover templates added in Admin Panel yet.'
                      : lang === 'bn'
                        ? 'অ্যাডমিন প্যানেল থেকে এখনো কোনো Single Page টেমপ্লেট যুক্ত করা হয়নি।'
                        : 'No Single Page templates added in Admin Panel yet.'}
              </p>
              <p className="mt-1 max-w-sm text-xs text-ink/55">
                {lang === 'bn'
                  ? 'শুধুমাত্র Admin Panel → Magazine templates থেকে এই ক্যাটাগরিতে Active করা ডিজাইনগুলোই এখানে দেখাবে।'
                  : 'Only Active templates uploaded under this exact category in Admin Panel → Magazine templates appear here.'}
              </p>
            </div>
          ) : (
            <div className={pickerTarget.type === 'spread' ? 'grid grid-cols-1 gap-3.5 sm:grid-cols-2' : 'grid grid-cols-2 gap-3 sm:grid-cols-3'}>
              {pickerTemplates.map((tpl) => {
                const isUsed = usedTemplateIds.has(tpl.id)
                const blockedByDuplicateRule = !allowDuplicateTemplates && isTemplateUsedElsewhere(tpl.id, pickerTarget)
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={blockedByDuplicateRule}
                    onClick={() => onAssignTemplate(tpl.id)}
                    className={`group flex flex-col overflow-hidden rounded-2xl border bg-white text-left transition duration-200 ${
                      blockedByDuplicateRule
                        ? 'cursor-not-allowed border-sand opacity-55'
                        : isUsed
                          ? 'border-emerald-600 ring-2 ring-emerald-600/60 hover:-translate-y-0.5 hover:shadow-md'
                          : 'border-sand hover:-translate-y-0.5 hover:shadow-md'
                    }`}
                  >
                    <div className="relative">
                      {tpl.role === 'spread' ? <SpreadArtwork spread={tpl} compact /> : <PageArtwork page={tpl} compact />}
                      {blockedByDuplicateRule ? (
                        <span className="absolute left-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-ink/85 px-2 py-0.5 text-[9px] font-bold text-white shadow-xs">
                          {lang === 'bn' ? 'ইতিমধ্যে ব্যবহৃত' : 'Already used'}
                        </span>
                      ) : isUsed ? (
                        <span className="absolute left-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-bold text-white shadow-xs">
                          <Check size={9} strokeWidth={3} /> {copy.used}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-sand/80 px-2.5 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">
                          {lang === 'bn' ? tpl.titleBn : tpl.title}
                        </p>
                        <p className="truncate text-[10px] text-ink/55">
                          {tpl.customCategoryName
                            ? tpl.customCategoryName
                            : tpl.role === 'front'
                              ? copy.frontCover
                              : tpl.role === 'back'
                                ? copy.backCover
                                : tpl.role === 'single'
                                  ? lang === 'bn'
                                    ? 'সিঙ্গেল পেজ'
                                    : 'Single page'
                                  : copy.connectedBadge}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {tpl.enableNameField && (
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold text-indigo-700">Name</span>
                        )}
                        {tpl.enableNotesField && (
                          <span className="rounded bg-purple-50 px-1.5 py-0.5 text-[9px] font-bold text-purple-700">Notes</span>
                        )}
                        {tpl.role === 'spread' && (
                          <span className="rounded-full bg-cream px-2 py-0.5 text-[9px] font-bold text-brand ring-1 ring-sand">2p</span>
                        )}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
