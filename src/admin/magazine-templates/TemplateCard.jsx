import { ArrowDown, ArrowUp, BookOpen, Camera, Eye, EyeOff, FileText, Link2, Pencil, Trash2, Type } from 'lucide-react'
import { TEMPLATE_CATEGORY_IDS, positionBadgeForTemplate } from '../../shared/utils/magazineTemplates'
import { TemplatePreviewMedia } from './TemplateImagePicker'

const ROLE_BADGE_STYLES = {
  front: 'bg-[#F5E6EB] text-brand ring-1 ring-brand/20',
  spread: 'bg-amber-50 text-amber-900 ring-1 ring-amber-200',
  back: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
  single: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200',
}

export default function TemplateCard({
  template: tpl,
  isFirst,
  isLast,
  busyId,
  onReorder,
  onToggleActive,
  onEdit,
  onDelete,
}) {
  const isBusy = busyId === tpl.id
  const roleBadgeClass = ROLE_BADGE_STYLES[tpl.role] || ROLE_BADGE_STYLES.spread

  return (
    <article
      data-testid={`admin-template-card-${tpl.id}`}
      className={`flex flex-col justify-between overflow-hidden rounded-2xl border p-3.5 transition ${
        tpl.active ? 'border-sand bg-white hover:border-brand/35 hover:shadow-sm' : 'border-sand/80 bg-cream/40 opacity-80'
      }`}
    >
      <div>
        <div className={tpl.active ? '' : 'grayscale-[35%]'}>
          <TemplatePreviewMedia template={tpl} />
        </div>

        <div className="mt-3 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-semibold text-ink">{tpl.name}</h3>
              {tpl.nameBn && <p className="truncate text-xs text-ink/55">{tpl.nameBn}</p>}
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                tpl.active ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-slate-200/80 text-slate-600'
              }`}
            >
              {tpl.active ? 'Active' : 'Inactive'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${roleBadgeClass}`}>
              {tpl.isTwoPageSpread ? <Link2 size={10} /> : <BookOpen size={10} />}
              <span>{positionBadgeForTemplate(tpl)}</span>
            </span>
            {tpl.category === TEMPLATE_CATEGORY_IDS.OTHER && tpl.customCategoryName && (
              <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-semibold text-brand">{tpl.customCategoryName}</span>
            )}
            {tpl.themeTag && (
              <span className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-medium text-ink/70 ring-1 ring-sand">{tpl.themeTag}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink/65">
            <span className="rounded-md bg-cream px-2 py-0.5 font-mono text-[10px] font-semibold text-ink/70">Sort #{tpl.sortOrder}</span>
            <span className="inline-flex items-center gap-1 rounded-md bg-cream px-2 py-0.5 text-[10px] font-medium">
              <Camera size={10} />
              {tpl.photoCount > 0 ? `${tpl.photoCount} photo${tpl.photoCount === 1 ? '' : 's'}` : 'No photos'}
            </span>
            {tpl.enableNameField && (
              <span className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                <Type size={10} /> Name ON
              </span>
            )}
            {tpl.enableNotesField && (
              <span className="inline-flex items-center gap-1 rounded-md bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                <FileText size={10} /> Notes ON
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-sand/80 pt-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`Move ${tpl.name} up`}
            disabled={isFirst || Boolean(busyId)}
            onClick={() => onReorder(tpl, -1)}
            className="grid size-8 place-items-center rounded-lg border border-sand bg-white text-ink/70 transition hover:border-brand hover:text-brand disabled:opacity-35"
          >
            <ArrowUp size={14} />
          </button>
          <button
            type="button"
            aria-label={`Move ${tpl.name} down`}
            disabled={isLast || Boolean(busyId)}
            onClick={() => onReorder(tpl, 1)}
            className="grid size-8 place-items-center rounded-lg border border-sand bg-white text-ink/70 transition hover:border-brand hover:text-brand disabled:opacity-35"
          >
            <ArrowDown size={14} />
          </button>
          <button
            type="button"
            aria-label={tpl.active ? `Set ${tpl.name} inactive` : `Set ${tpl.name} active`}
            disabled={isBusy}
            onClick={() => onToggleActive(tpl)}
            className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition ${
              tpl.active
                ? 'border-sand bg-white text-ink/75 hover:border-amber-400 hover:text-amber-800'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
            }`}
          >
            {tpl.active ? <EyeOff size={13} /> : <Eye size={13} />}
            <span>{tpl.active ? 'Hide' : 'Activate'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`Edit ${tpl.name}`}
            disabled={isBusy}
            onClick={() => onEdit(tpl)}
            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-sand bg-white px-2.5 text-xs font-semibold text-brand transition hover:bg-cream"
          >
            <Pencil size={13} /> Edit
          </button>
          <button
            type="button"
            aria-label={`Delete ${tpl.name}`}
            disabled={isBusy}
            onClick={() => onDelete(tpl)}
            className="grid size-8 place-items-center rounded-lg text-ink/45 transition hover:bg-red-50 hover:text-red-700"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
    </article>
  )
}
