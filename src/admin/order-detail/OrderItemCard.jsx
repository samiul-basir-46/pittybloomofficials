import { useState } from 'react'
import { ArrowDownToLine } from 'lucide-react'
import SmartImage from '../../shared/ui/SmartImage'
import { formatPrice } from '../../shared/utils/format'
import { itemDisplayQty, itemQtyBadge } from '../../shared/utils/orders'
import PhotoGallery from './PhotoGallery'

export const DetailCard = ({ title, aside, children, className = '' }) => (
  <section className={`min-w-0 rounded-2xl border border-sand bg-white p-4 shadow-sm sm:p-6 ${className}`}>
    {(title || aside) && (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 sm:mb-5">
        <h2 className="text-xs font-semibold uppercase tracking-[.12em] text-ink/60">{title}</h2>
        {aside}
      </div>
    )}
    {children}
  </section>
)

export const LabelValue = ({ label, children, className = '' }) =>
  children ? (
    <div className={className}>
      <p className="text-xs text-ink/55">{label}</p>
      <div className="mt-0.5 whitespace-pre-wrap break-words text-sm font-medium">{children}</div>
    </div>
  ) : null

function ExpandableNoteText({ children, className = '' }) {
  const [expanded, setExpanded] = useState(false)
  const text = String(children ?? '')
  const expandable = text.length > 220
  return (
    <div>
      <p className={`${className} whitespace-pre-wrap break-words leading-5 ${expandable && !expanded ? 'line-clamp-5' : ''}`}>{text}</p>
      {expandable && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="mt-1 min-h-8 text-xs font-semibold text-brand underline underline-offset-2"
        >
          {expanded ? 'Show less' : 'Show full note'}
        </button>
      )}
    </div>
  )
}

export default function OrderItemCard({ item, index, image, onDownloadPhotos, zipLoading }) {
  const itemName = `${item.name ?? ''} ${item.optionLabel ?? ''}`
  const label = item.kind === 'magazine' ? 'Magazine'
    : item.kind === 'song-book' ? 'Song Book'
      : item.kind === 'addon' ? 'Add-on'
        : item.kind === 'frame' || /frame/i.test(itemName) ? 'Frame'
          : item.kind === 'polaroids' || /polaroid/i.test(itemName) ? 'Polaroids'
            : item.id === 'photo-strip' || /photo\s*strip/i.test(itemName) ? 'Photo Strip'
              : item.kind === 'mini-magazine' || /mini.*magazine|magazine.*mini/i.test(itemName) ? 'Mini Magazine'
                : item.kind === 'gift-card' || /gift\s*card/i.test(itemName) ? 'Gift Card'
                  : item.kind === 'wish-card' || /wish\s*card/i.test(itemName) ? 'Wish Card'
                    : item.id === 'sticker' || /sticker/i.test(itemName) ? 'Sticker'
                      : item.kind === 'product' || !item.kind ? 'Product' : item.kind
  const magazine = item.kind === 'magazine'
  const displayQty = itemDisplayQty(item)
  const qtyBadgeText = itemQtyBadge(item)
  const borderColorName = String(
    item.meta?.borderColor
    || item.details?.find((row) => /^border\s*colou?r$/i.test(row.label))?.value
    || '',
  ).trim()
  const borderColorHex = String(item.meta?.borderColorHex || '').trim()

  return (
    <article className="overflow-hidden rounded-xl border border-sand bg-[#fffefa]">
      <div className="flex items-center gap-3 p-4 sm:px-5">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-xs font-semibold text-white">{index + 1}</span>
        <div className={`${magazine ? 'h-20 w-16' : 'size-12'} shrink-0 overflow-hidden rounded-lg bg-cream`}><SmartImage src={item.image || image} alt={item.name} /></div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{item.name}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink/60">
            <span className="rounded-full bg-sand/70 px-2 py-0.5">{label}</span>
            {borderColorName && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-cream px-2 py-0.5 font-medium text-brand">
                {borderColorHex && <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: borderColorHex }} />}
                <span>{borderColorName} border</span>
              </span>
            )}
            {item.optionLabel && <span>{item.optionLabel}</span>}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold tabular-nums sm:text-sm ${displayQty > 1 ? 'border-amber-300 bg-amber-100 text-amber-950 shadow-xs' : 'border-sand bg-cream text-ink/80'}`}>
            {qtyBadgeText}
          </span>
          <p className="mt-1 font-semibold">{formatPrice(item.price * item.qty)}</p>
        </div>
      </div>

      {(item.details?.length > 0 || item.note || item.photos || item.design || item.customMagazine?.sections?.length > 0) && (
        <div className="border-t border-sand px-4 pb-4 sm:px-5">
          {item.customMagazine?.sections?.length > 0 && (
            <div data-testid="admin-custom-magazine-blueprint" className="mt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-brand">
                  Build Your Own Magazine · {item.customMagazine.pageCount} Pages ({item.customMagazine.sections.length} sections)
                </h3>
                <span className="rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-medium text-ink/70 ring-1 ring-sand">
                  {item.customMagazine.foldSize || 4}-Page Fold
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {item.customMagazine.sections.map((sec, secIndex) => {
                  const isSpread = Boolean(sec.isTwoPageSpread || sec.sectionType === 'connected_spread')
                  const hasSplitImages = isSpread && sec.spreadImageMode === 'split' && (sec.leftImage || sec.rightImage)
                  return (
                    <div key={`${sec.positionLabel}-${secIndex}`} className="flex flex-col gap-2.5 rounded-xl border border-sand bg-cream/40 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold text-white ${isSpread ? 'bg-amber-800' : sec.sectionType === 'front' ? 'bg-brand' : sec.sectionType === 'back' ? 'bg-ink' : 'bg-emerald-700'}`}>
                          {sec.positionLabel}
                        </span>
                        <span className="text-[11px] font-medium text-ink/60">{sec.categoryLabel}</span>
                      </div>
                      <div className="flex items-start gap-3">
                        {hasSplitImages ? (
                          <div className="grid w-28 shrink-0 grid-cols-2 overflow-hidden rounded-lg border border-sand bg-white">
                            {sec.leftImage && <a href={sec.leftImage} target="_blank" rel="noreferrer" className="block aspect-[1/1.4142]"><SmartImage src={sec.leftImage} alt={`${sec.templateName} left`} className="size-full object-cover" /></a>}
                            {sec.rightImage && <a href={sec.rightImage} target="_blank" rel="noreferrer" className="block aspect-[1/1.4142]"><SmartImage src={sec.rightImage} alt={`${sec.templateName} right`} className="size-full object-cover" /></a>}
                          </div>
                        ) : sec.image ? (
                          <a href={sec.image} target="_blank" rel="noreferrer" className={`block shrink-0 overflow-hidden rounded-lg border border-sand bg-white ${isSpread ? 'aspect-[2/1.4142] w-28' : 'aspect-[1/1.4142] w-16'}`}>
                            <SmartImage src={sec.image} alt={sec.templateName} className="size-full object-cover" />
                          </a>
                        ) : null}
                        <div className="min-w-0 flex-1 space-y-1 text-xs">
                          <p className="font-semibold text-ink">{sec.templateName}</p>
                          <p className="text-[11px] text-ink/55">ID: {sec.templateId}</p>
                          {sec.nameValue && (
                            <p className="rounded-md bg-white px-2 py-1 text-ink">
                              <span className="font-semibold text-brand">{sec.nameLabel || 'Name'}:</span> {sec.nameValue}
                            </p>
                          )}
                          {sec.notesValue && (
                            <p className="whitespace-pre-wrap rounded-md bg-white px-2 py-1 text-ink">
                              <span className="font-semibold text-brand">{sec.notesLabel || 'Notes'}:</span> {sec.notesValue}
                            </p>
                          )}
                          {Array.isArray(sec.photoNames) && sec.photoNames.length > 0 && (
                            <p className="text-[11px] text-ink/65">Photos: {sec.photoNames.join(', ')}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {item.design?.custom && (
            <div className="mt-4 rounded-lg border border-brand/30 bg-cream p-3 text-sm">
              <p className="font-semibold text-brand">Customer's own design</p>
              <p className="mt-0.5 text-ink/70">No template chosen. Print the uploaded picture exactly as it was sent.</p>
            </div>
          )}

          {item.design?.image && (
            <div className="mt-4">
              <h3 className="mb-2 text-xs font-semibold text-ink/65">Selected design</h3>
              <div className="flex items-center gap-3 rounded-lg bg-cream p-3">
                <a href={item.design.image} target="_blank" rel="noreferrer" className="block size-24 shrink-0 overflow-hidden rounded-lg bg-white"><SmartImage src={item.design.image} alt={item.design.name || 'Selected design'} /></a>
                <p className="text-sm font-medium">{item.design.name || 'Unnamed design'}</p>
              </div>
            </div>
          )}

          {item.details?.length > 0 && (
            <>
              <h3 className="mb-2 mt-4 text-xs font-semibold text-ink/65">Personalization</h3>
              <dl className="grid gap-2 sm:grid-cols-2">
                {item.details.map((row, n) => (
                  <LabelValue key={`${row.label}-${n}`} label={row.label}>
                    <ExpandableNoteText>{row.value}</ExpandableNoteText>
                  </LabelValue>
                ))}
              </dl>
            </>
          )}

          {item.note && (
            <div className="mt-4">
              <p className="mb-1 text-xs text-ink/55">Customer note</p>
              <div className="rounded-lg bg-cream p-3 text-sm text-ink/80">
                <ExpandableNoteText>{item.note}</ExpandableNoteText>
              </div>
            </div>
          )}

          {item.photos && (
            <>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-ink/65">Item photos{item.photos.count ? ` · ${item.photos.count}` : ''}</h3>
                {item.photos.files?.length > 0 && (
                  <button
                    type="button"
                    disabled={zipLoading}
                    onClick={onDownloadPhotos}
                    className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-sand bg-white px-3 text-xs font-medium hover:bg-cream disabled:opacity-50"
                  >
                    <ArrowDownToLine size={14} />
                    {zipLoading ? 'Preparing ZIP…' : 'Download photos (ZIP)'}
                  </button>
                )}
              </div>
              <PhotoGallery photos={item.photos} />
              {item.photos.reference && (
                <div className="mt-4">
                  <h4 className="mb-2 text-xs font-semibold text-ink/65">Design reference</h4>
                  <PhotoGallery photos={{ count: 1, files: [item.photos.reference] }} />
                </div>
              )}
            </>
          )}
        </div>
      )}
    </article>
  )
}
