import { Check, FileText, Link2, Sparkles, Type, X } from 'lucide-react'
import Button from '../../shared/ui/Button'
import {
  TARGET_POSITION_OPTIONS,
  TEMPLATE_CATEGORIES,
  TEMPLATE_CATEGORY_IDS,
  positionBadgeForTemplate,
} from '../../shared/utils/magazineTemplates'
import { inputClass } from '../classes'
import { TemplateImagePicker } from './TemplateImagePicker'

export default function TemplateEditorModal({
  form,
  saving,
  problem,
  existingCustomCategories,
  onCategoryChange,
  onUpdateField,
  onSubmit,
  onClose,
}) {
  if (!form) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={form.isNew ? 'Upload Magazine Template' : 'Edit Magazine Template'}
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={() => !saving && onClose()}
    >
      <form
        onSubmit={onSubmit}
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-sand px-5 py-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">
              {form.isNew ? 'Upload Magazine Template' : `Edit "${form.item.name}"`}
            </h2>
            <p className="text-xs text-ink/55">Configure category, page position, artwork, and customer preview fields.</p>
          </div>
          <button
            type="button"
            aria-label="Close modal"
            disabled={saving}
            onClick={onClose}
            className="grid size-9 place-items-center rounded-xl text-ink/55 transition hover:bg-sand/60 hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {problem && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {problem}
            </div>
          )}

          <div className="space-y-2.5">
            <label htmlFor="tpl-category-select" className="block text-xs font-bold uppercase tracking-wider text-brand/75">
              1. Template Category *
            </label>
            <select
              id="tpl-category-select"
              value={form.item.category}
              onChange={(event) => onCategoryChange(event.target.value)}
              className={inputClass}
            >
              {TEMPLATE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label} — {cat.positionLabel}
                </option>
              ))}
            </select>

            {form.item.category === TEMPLATE_CATEGORY_IDS.OTHER && (
              <div className="grid gap-3 rounded-xl border border-brand/20 bg-cream/55 p-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="tpl-custom-category" className="mb-1 block text-xs font-semibold text-ink/80">
                    Custom Category Name *
                  </label>
                  <input
                    id="tpl-custom-category"
                    type="text"
                    placeholder="e.g. Dedication Page, Collage, Quotes"
                    value={form.item.customCategoryName}
                    onChange={(event) => onUpdateField({ customCategoryName: event.target.value })}
                    className={inputClass}
                  />
                  {existingCustomCategories.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {existingCustomCategories.map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => onUpdateField({ customCategoryName: name })}
                          className="rounded-full border border-sand bg-white px-2 py-0.5 text-[10px] font-medium text-brand hover:bg-cream"
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label htmlFor="tpl-target-position" className="mb-1 block text-xs font-semibold text-ink/80">
                    Target Page Position *
                  </label>
                  <select
                    id="tpl-target-position"
                    value={form.item.targetRole}
                    onChange={(event) => onUpdateField({ targetRole: event.target.value })}
                    className={inputClass}
                  >
                    {TARGET_POSITION_OPTIONS.map((opt) => (
                      <option key={opt.role} value={opt.role}>{opt.label}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div
              className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
                form.item.isTwoPageSpread ? 'border-amber-200 bg-amber-50/80 text-amber-950' : 'border-brand/20 bg-cream/65 text-ink/80'
              }`}
            >
              {form.item.isTwoPageSpread ? <Link2 size={15} className="mt-0.5 shrink-0 text-amber-700" /> : <Sparkles size={15} className="mt-0.5 shrink-0 text-brand" />}
              <div>
                <p className="font-semibold">Assigned Position: {positionBadgeForTemplate(form.item)}</p>
                <p className="mt-0.5 text-[11px] opacity-80">
                  {form.item.isTwoPageSpread
                    ? 'Configured as a Two-Page Connected Spread (2 Pages). Customers will only see this template on valid facing spreads (2–3, 4–5, 6–7…) — never split onto 3–4.'
                    : form.item.role === 'front'
                      ? 'Customers will only see this template when selecting Page 1 (Front Cover).'
                      : form.item.role === 'back'
                        ? 'Customers will only see this template when selecting the final Back Cover / End Page.'
                        : 'Customers can assign this template to any single interior left or right page.'}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-brand/75">2. Template Details</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="tpl-name" className="mb-1 block text-xs font-semibold text-ink/80">Template Name *</label>
                <input id="tpl-name" type="text" placeholder="e.g. Vogue Rose Front Cover" value={form.item.name} onChange={(event) => onUpdateField({ name: event.target.value })} className={inputClass} />
              </div>
              <div>
                <label htmlFor="tpl-name-bn" className="mb-1 block text-xs font-semibold text-ink/80">Bengali Name (optional)</label>
                <input id="tpl-name-bn" type="text" placeholder="যেমন: ভোগ রোজ ফ্রন্ট কভার" value={form.item.nameBn} onChange={(event) => onUpdateField({ nameBn: event.target.value })} className={inputClass} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="tpl-theme" className="mb-1 block text-xs font-semibold text-ink/80">Theme / Collection (optional)</label>
                <input id="tpl-theme" type="text" placeholder="e.g. Love Story, Birthday" value={form.item.themeTag} onChange={(event) => onUpdateField({ themeTag: event.target.value })} className={inputClass} />
              </div>
              <div>
                <label htmlFor="tpl-sort-order" className="mb-1 block text-xs font-semibold text-ink/80">Sorting Position</label>
                <input id="tpl-sort-order" type="number" min={0} step={1} value={form.item.sortOrder} onChange={(event) => onUpdateField({ sortOrder: Number(event.target.value) })} className={inputClass} />
              </div>
              <div>
                <label htmlFor="tpl-photo-count" className="mb-1 block text-xs font-semibold text-ink/80">Suggested Photos (optional)</label>
                <input id="tpl-photo-count" type="number" min={0} max={20} step={1} value={form.item.photoCount} onChange={(event) => onUpdateField({ photoCount: Number(event.target.value) })} className={inputClass} />
                <p className="mt-1 text-[10px] text-ink/50">Hint only — customers can upload unlimited photos per page.</p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wider text-brand/75">3. Template Image / Design File *</p>
              {form.item.isTwoPageSpread && (
                <div className="inline-flex rounded-lg border border-sand bg-cream/60 p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => onUpdateField({ spreadImageMode: 'combined' })}
                    className={`rounded-md px-2.5 py-1 transition ${form.item.spreadImageMode !== 'split' ? 'bg-brand text-white' : 'text-ink/65 hover:text-brand'}`}
                  >
                    1 Wide Spread Image
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateField({ spreadImageMode: 'split' })}
                    className={`rounded-md px-2.5 py-1 transition ${form.item.spreadImageMode === 'split' ? 'bg-brand text-white' : 'text-ink/65 hover:text-brand'}`}
                  >
                    Separate Left + Right
                  </button>
                </div>
              )}
            </div>

            {form.item.isTwoPageSpread && form.item.spreadImageMode === 'split' ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <TemplateImagePicker inputId="tpl-left-image" label="Left Page Image (e.g. Page 2, 4, 6) *" value={form.item.leftImage} onChange={(val) => onUpdateField({ leftImage: val })} aspect="portrait" />
                <TemplateImagePicker inputId="tpl-right-image" label="Right Page Image (e.g. Page 3, 5, 7) *" value={form.item.rightImage} onChange={(val) => onUpdateField({ rightImage: val })} aspect="portrait" />
              </div>
            ) : (
              <TemplateImagePicker
                inputId="tpl-main-image"
                label={form.item.isTwoPageSpread ? 'Connected Two-Page Spread Artwork *' : 'Template Artwork Image *'}
                hint={form.item.isTwoPageSpread ? 'Landscape 2-page spread image (automatically splits seamlessly across Left & Right pages)' : 'A4 portrait template design (JPG, PNG, or WebP)'}
                value={form.item.image}
                onChange={(val) => onUpdateField({ image: val })}
                aspect={form.item.isTwoPageSpread ? 'spread' : 'portrait'}
                maxSize={form.item.isTwoPageSpread ? 2000 : 1600}
              />
            )}
          </div>

          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-brand/75">4. Visibility &amp; Customer Preview Fields</p>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-sand bg-cream/40 px-4 py-3">
              <div>
                <span className="block text-sm font-semibold text-ink">Active Status</span>
                <span className="block text-xs text-ink/55">Active templates appear in the customer magazine builder. Turn off to hide without deleting.</span>
              </div>
              <input type="checkbox" checked={Boolean(form.item.active)} onChange={(event) => onUpdateField({ active: event.target.checked })} className="size-5 accent-brand" />
            </label>

            <div className="rounded-xl border border-sand bg-white p-3.5">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <div>
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-ink"><Type size={14} className="text-brand" /> Enable Name Field</span>
                  <span className="block text-xs text-ink/55">Show a Name input field in the Preview Stage when a customer selects this template.</span>
                </div>
                <input type="checkbox" aria-label="Enable Name Field" checked={Boolean(form.item.enableNameField)} onChange={(event) => onUpdateField({ enableNameField: event.target.checked })} className="size-5 accent-brand" />
              </label>
              {form.item.enableNameField && (
                <div className="mt-3 grid gap-2.5 border-t border-sand/70 pt-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="tpl-name-field-label" className="mb-1 block text-[11px] font-semibold text-ink/70">Name Field Label (optional)</label>
                    <input id="tpl-name-field-label" type="text" placeholder="Default: Name" value={form.item.nameFieldLabel} onChange={(event) => onUpdateField({ nameFieldLabel: event.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="tpl-name-field-placeholder" className="mb-1 block text-[11px] font-semibold text-ink/70">Placeholder (optional)</label>
                    <input id="tpl-name-field-placeholder" type="text" placeholder="e.g. Couple's names" value={form.item.nameFieldPlaceholder} onChange={(event) => onUpdateField({ nameFieldPlaceholder: event.target.value })} className={inputClass} />
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-sand bg-white p-3.5">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <div>
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-ink"><FileText size={14} className="text-brand" /> Enable Notes Field</span>
                  <span className="block text-xs text-ink/55">Show a Notes / custom text field in the Preview Stage when a customer selects this template.</span>
                </div>
                <input type="checkbox" aria-label="Enable Notes Field" checked={Boolean(form.item.enableNotesField)} onChange={(event) => onUpdateField({ enableNotesField: event.target.checked })} className="size-5 accent-brand" />
              </label>
              {form.item.enableNotesField && (
                <div className="mt-3 grid gap-2.5 border-t border-sand/70 pt-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="tpl-notes-field-label" className="mb-1 block text-[11px] font-semibold text-ink/70">Notes Field Label (optional)</label>
                    <input id="tpl-notes-field-label" type="text" placeholder="Default: Notes" value={form.item.notesFieldLabel} onChange={(event) => onUpdateField({ notesFieldLabel: event.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label htmlFor="tpl-notes-field-placeholder" className="mb-1 block text-[11px] font-semibold text-ink/70">Placeholder (optional)</label>
                    <input id="tpl-notes-field-placeholder" type="text" placeholder="e.g. Write a quote or dedication…" value={form.item.notesFieldPlaceholder} onChange={(event) => onUpdateField({ notesFieldPlaceholder: event.target.value })} className={inputClass} />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-sand bg-cream/40 px-5 py-3.5">
          <button type="button" disabled={saving} onClick={onClose} className="min-h-10 rounded-xl border border-sand bg-white px-4 text-sm font-semibold text-ink/75 transition hover:bg-cream">
            Cancel
          </button>
          <Button type="submit" size="sm" disabled={saving} className="min-h-10 gap-1.5 rounded-xl px-5">
            <Check size={15} />
            <span>{saving ? 'Saving…' : form.isNew ? 'Upload Template' : 'Save Changes'}</span>
          </Button>
        </div>
      </form>
    </div>
  )
}
