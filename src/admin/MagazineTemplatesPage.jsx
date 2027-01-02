import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Check, ExternalLink, Layers, Plus, Search } from 'lucide-react'
import Button from '../shared/ui/Button'
import ThumbnailOptimizerBanner from './ThumbnailOptimizerBanner'
import useAsync from '../shared/hooks/useAsync'
import { magazineBuilderConfigApi, magazineTemplatesApi } from '../shared/services/contentService'
import { uploadCatalogImage } from '../shared/services/catalogImageStore'
import { adminAuth } from '../shared/services/firebaseClient'
import { slugify } from '../shared/utils/text'
import {
  DEFAULT_MAGAZINE_BUILDER_CONFIG,
  TEMPLATE_CATEGORIES,
  TEMPLATE_CATEGORY_BY_ID,
  TEMPLATE_CATEGORY_IDS,
  categoryDisplayName,
  createBlankMagazineTemplate,
  normalizeMagazineTemplate,
  positionBadgeForTemplate,
  reorderTemplatesInGroup,
  resolveTemplateRole,
  validateMagazineTemplate,
} from '../shared/utils/magazineTemplates'
import TemplateCard from './magazine-templates/TemplateCard'
import TemplateEditorModal from './magazine-templates/TemplateEditorModal'

const MEDIA_API_CONFIGURED = Boolean(import.meta.env.VITE_MEDIA_API_URL?.trim())

async function uploadIfDataUrl(value) {
  if (typeof value !== 'string' || !value.startsWith('data:')) return value
  if (MEDIA_API_CONFIGURED && adminAuth?.currentUser) return uploadCatalogImage(value)
  return value
}

export default function MagazineTemplatesPage() {
  const { data, loading, reload } = useAsync(magazineTemplatesApi.list)
  const templates = useMemo(() => (Array.isArray(data) ? data : []), [data])
  const [builderConfig, setBuilderConfig] = useState(DEFAULT_MAGAZINE_BUILDER_CONFIG)
  const [configBusy, setConfigBusy] = useState(false)
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [form, setForm] = useState(null)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState('')
  const [problem, setProblem] = useState('')
  const [toast, setToast] = useState('')

  useEffect(() => {
    let mounted = true
    magazineBuilderConfigApi.get().then((cfg) => { if (mounted && cfg) setBuilderConfig(cfg) }).catch(() => {})
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(''), 2600)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!form) return undefined
    const onKey = (event) => { if (event.key === 'Escape' && !saving) setForm(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [form, saving])

  const handleToggleAllowDuplicates = async (checked) => {
    if (configBusy) return
    setConfigBusy(true)
    try {
      const saved = await magazineBuilderConfigApi.save({ ...builderConfig, allowDuplicateTemplates: checked })
      setBuilderConfig(saved)
      setToast(
        saved.allowDuplicateTemplates
          ? 'Customers can now reuse the same template across multiple sections.'
          : 'Duplicate template reuse blocked — each section must use a unique template.',
      )
    } catch (err) {
      setToast(err instanceof Error ? err.message : 'Could not update builder configuration.')
    } finally {
      setConfigBusy(false)
    }
  }

  const existingCustomCategories = useMemo(() => {
    const names = new Set()
    templates.forEach((tpl) => {
      if (tpl.category === TEMPLATE_CATEGORY_IDS.OTHER && tpl.customCategoryName) names.add(tpl.customCategoryName)
    })
    return [...names]
  }, [templates])

  const allImageUrls = useMemo(
    () => templates.flatMap((tpl) => [tpl.image, tpl.leftImage, tpl.rightImage]).filter(Boolean),
    [templates],
  )

  const stats = useMemo(() => {
    const byCategory = Object.fromEntries(TEMPLATE_CATEGORIES.map((cat) => [cat.id, 0]))
    let active = 0
    let inactive = 0
    templates.forEach((tpl) => {
      if (byCategory[tpl.category] !== undefined) byCategory[tpl.category] += 1
      if (tpl.active) active += 1
      else inactive += 1
    })
    return { total: templates.length, active, inactive, byCategory }
  }, [templates])

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return templates.filter((tpl) => {
      if (categoryFilter !== 'all' && tpl.category !== categoryFilter) return false
      if (statusFilter === 'active' && !tpl.active) return false
      if (statusFilter === 'inactive' && tpl.active) return false
      if (!q) return true
      return [tpl.name, tpl.nameBn, tpl.themeTag, tpl.customCategoryName, categoryDisplayName(tpl), positionBadgeForTemplate(tpl)]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [templates, categoryFilter, statusFilter, searchQuery])

  const groupedSections = useMemo(() => {
    const categoriesToShow = categoryFilter === 'all' ? TEMPLATE_CATEGORIES : TEMPLATE_CATEGORIES.filter((cat) => cat.id === categoryFilter)
    return categoriesToShow.map((cat) => ({ ...cat, items: filteredTemplates.filter((tpl) => tpl.category === cat.id) }))
  }, [categoryFilter, filteredTemplates])

  const nextSortOrderFor = (category) => {
    const inCategory = templates.filter((tpl) => tpl.category === category)
    return inCategory.length ? Math.max(...inCategory.map((tpl) => Number(tpl.sortOrder) || 0)) + 10 : 10
  }

  const openCreateModal = (presetCategory = TEMPLATE_CATEGORY_IDS.FRONT_COVER) => {
    setProblem('')
    setForm({ isNew: true, item: createBlankMagazineTemplate(presetCategory, nextSortOrderFor(presetCategory)) })
  }

  const openEditModal = (tpl) => {
    setProblem('')
    setForm({ isNew: false, item: normalizeMagazineTemplate(tpl) })
  }

  const updateFormField = (patch) => {
    setForm((current) => {
      if (!current) return current
      const next = { ...current.item, ...patch }
      const role = resolveTemplateRole(next.category, next.targetRole)
      const isTwoPageSpread = role === 'spread'
      return { ...current, item: { ...next, role, targetRole: role, isTwoPageSpread, pageSpan: isTwoPageSpread ? 2 : 1 } }
    })
  }

  const handleCategoryChange = (nextCategory) => {
    const catMeta = TEMPLATE_CATEGORY_BY_ID[nextCategory]
    const nextRole = resolveTemplateRole(
      nextCategory,
      nextCategory === TEMPLATE_CATEGORY_IDS.OTHER ? form?.item?.targetRole || 'spread' : catMeta?.defaultRole,
    )
    const isSpread = nextRole === 'spread'
    updateFormField({
      category: nextCategory,
      targetRole: nextRole,
      role: nextRole,
      isTwoPageSpread: isSpread,
      pageSpan: isSpread ? 2 : 1,
      photoCount: form?.isNew ? (isSpread ? 2 : 1) : form?.item?.photoCount,
      sortOrder: form?.isNew ? nextSortOrderFor(nextCategory) : form?.item?.sortOrder,
    })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!form || saving) return
    const error = validateMagazineTemplate(form.item)
    if (error) { setProblem(error); return }
    setProblem('')
    setSaving(true)
    try {
      let item = normalizeMagazineTemplate(form.item)
      if (form.isNew) {
        const baseId = slugify(`${item.category}-${item.name}`) || `tpl-${Date.now()}`
        item = { ...item, id: templates.some((existing) => existing.id === baseId) ? `${baseId}-${Date.now().toString(36)}` : baseId }
      }
      const [image, leftImage, rightImage] = await Promise.all([
        uploadIfDataUrl(item.image),
        uploadIfDataUrl(item.leftImage),
        uploadIfDataUrl(item.rightImage),
      ])
      await magazineTemplatesApi.save({ ...item, image, leftImage, rightImage })
      setForm(null)
      setToast(form.isNew ? 'Template uploaded' : 'Template updated')
      reload()
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'Could not save this template.')
    } finally { setSaving(false) }
  }

  const handleToggleActive = async (tpl) => {
    if (busyId) return
    setBusyId(tpl.id)
    try {
      await magazineTemplatesApi.save({ ...tpl, active: !tpl.active })
      setToast(tpl.active ? `"${tpl.name}" marked Inactive` : `"${tpl.name}" marked Active`)
      reload()
    } catch (err) { setToast(err instanceof Error ? err.message : 'Could not update status.') }
    finally { setBusyId('') }
  }

  const handleReorder = async (tpl, direction) => {
    if (busyId) return
    setBusyId(tpl.id)
    try {
      await magazineTemplatesApi.saveAll(reorderTemplatesInGroup(templates, tpl.id, direction))
      setToast('Sorting updated')
      reload()
    } catch (err) { setToast(err instanceof Error ? err.message : 'Could not update sort order.') }
    finally { setBusyId('') }
  }

  const handleDelete = async (tpl) => {
    if (busyId || !window.confirm(`Delete template "${tpl.name}"? This cannot be undone.`)) return
    setBusyId(tpl.id)
    try {
      await magazineTemplatesApi.remove(tpl.id)
      setToast(`Deleted "${tpl.name}"`)
      reload()
    } catch (err) { setToast(err instanceof Error ? err.message : 'Could not delete template.') }
    finally { setBusyId('') }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-brand">
            <Layers size={12} /> Build Your Own Magazine
          </span>
          <h1 className="mt-2 font-serif text-3xl font-semibold text-ink">Magazine Templates</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink/65">
            Upload, organize, sort, and configure templates by page position. Changes appear dynamically in the customer magazine builder.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/build-own-magazine" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-sand bg-white px-4 text-sm font-semibold text-brand transition hover:bg-cream">
            <ExternalLink size={15} /> Preview Builder
          </Link>
          <Button size="sm" className="min-h-10 gap-1.5 rounded-xl" onClick={() => openCreateModal(categoryFilter === 'all' ? TEMPLATE_CATEGORY_IDS.FRONT_COVER : categoryFilter)}>
            <Plus size={16} /> Upload Template
          </Button>
        </div>
      </div>

      <ThumbnailOptimizerBanner urls={allImageUrls} label="magazine template images" />

      <section aria-label="Magazine builder rules" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sand bg-white px-4 py-3.5 shadow-xs">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-brand/70">Builder Configuration</p>
          <p className="mt-0.5 text-sm font-semibold text-ink">Allow same template in multiple sections</p>
          <p className="text-xs text-ink/60">
            {builderConfig.allowDuplicateTemplates
              ? 'Enabled — customers can select the same template on more than one page or spread.'
              : 'Disabled — once a template is selected in one section, it cannot be reused in another section.'}
          </p>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-sand bg-cream/60 px-3.5 py-2 text-xs font-semibold text-ink">
          <span>{builderConfig.allowDuplicateTemplates ? 'Allowed' : 'Unique only'}</span>
          <input
            type="checkbox"
            aria-label="Allow same template in multiple sections"
            disabled={configBusy}
            checked={Boolean(builderConfig.allowDuplicateTemplates)}
            onChange={(event) => handleToggleAllowDuplicates(event.target.checked)}
            className="size-4 accent-brand"
          />
        </label>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-sand bg-white p-4"><p className="text-xs font-medium text-ink/55">Total Templates</p><p className="mt-1 font-serif text-2xl font-bold text-ink">{stats.total}</p></div>
        <div className="rounded-2xl border border-sand bg-white p-4"><p className="text-xs font-medium text-emerald-700">Active (Live)</p><p className="mt-1 font-serif text-2xl font-bold text-emerald-700">{stats.active}</p></div>
        <div className="rounded-2xl border border-sand bg-white p-4"><p className="text-xs font-medium text-ink/55">Inactive (Hidden)</p><p className="mt-1 font-serif text-2xl font-bold text-ink/65">{stats.inactive}</p></div>
        <div className="rounded-2xl border border-sand bg-white p-4"><p className="text-xs font-medium text-brand">Connected Spreads (2p)</p><p className="mt-1 font-serif text-2xl font-bold text-brand">{stats.byCategory[TEMPLATE_CATEGORY_IDS.CONNECTED_SPREAD] || 0}</p></div>
      </div>

      <div className="space-y-3 rounded-2xl border border-sand bg-white p-4">
        <div role="tablist" aria-label="Template categories" className="flex flex-wrap gap-2">
          <button type="button" role="tab" aria-selected={categoryFilter === 'all'} onClick={() => setCategoryFilter('all')} className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition ${categoryFilter === 'all' ? 'bg-brand text-white shadow-xs' : 'border border-sand bg-cream/60 text-ink/75 hover:border-brand/40 hover:text-brand'}`}>
            All Categories ({stats.total})
          </button>
          {TEMPLATE_CATEGORIES.map((cat) => (
            <button key={cat.id} type="button" role="tab" aria-selected={categoryFilter === cat.id} onClick={() => setCategoryFilter(cat.id)} className={`min-h-9 rounded-full px-3.5 text-xs font-semibold transition ${categoryFilter === cat.id ? 'bg-brand text-white shadow-xs' : 'border border-sand bg-cream/60 text-ink/75 hover:border-brand/40 hover:text-brand'}`}>
              {cat.shortLabel} ({stats.byCategory[cat.id] || 0})
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 border-t border-sand/70 pt-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink/40" />
            <input type="search" aria-label="Search templates" placeholder="Search template name, category, theme…" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} className="w-full rounded-xl border border-sand bg-cream/40 py-2 pl-9 pr-3 text-sm outline-none focus:border-brand focus:bg-white" />
          </div>

          <div className="flex items-center gap-1.5" role="group" aria-label="Status filter">
            {[{ id: 'all', label: `All (${stats.total})` }, { id: 'active', label: `Active (${stats.active})` }, { id: 'inactive', label: `Inactive (${stats.inactive})` }].map((opt) => (
              <button key={opt.id} type="button" onClick={() => setStatusFilter(opt.id)} className={`min-h-9 rounded-xl px-3 text-xs font-semibold transition ${statusFilter === opt.id ? 'bg-brand text-white' : 'border border-sand bg-white text-ink/70 hover:bg-cream'}`}>
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => <div key={idx} className="shimmer-surface h-64 rounded-2xl border border-sand" />)}
        </div>
      ) : (
        <div className="space-y-6">
          {groupedSections.map((section) => {
            const categoryTotal = stats.byCategory[section.id] || 0
            return (
              <section key={section.id} aria-label={section.label} className="rounded-2xl border border-sand bg-white p-4 shadow-xs sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-sand/80 pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif text-xl font-semibold text-ink">{section.label}</h2>
                      <span className="rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-bold text-brand ring-1 ring-sand">
                        {section.items.length}{section.items.length !== categoryTotal ? ` / ${categoryTotal}` : ''}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-ink/60"><strong className="font-semibold text-brand">{section.positionLabel}</strong> — {section.description}</p>
                  </div>
                  <button type="button" onClick={() => openCreateModal(section.id)} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl border border-brand/25 bg-cream/70 px-3 text-xs font-semibold text-brand transition hover:border-brand hover:bg-cream">
                    <Plus size={14} /> Add to {section.shortLabel}
                  </button>
                </div>

                {section.items.length === 0 ? (
                  <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-dashed border-sand bg-cream/35 px-4 py-8 text-center">
                    <BookOpen size={22} className="text-brand/45" />
                    <p className="mt-2 text-sm font-medium text-ink/70">
                      {categoryTotal === 0 ? `No ${section.label.toLowerCase()} uploaded yet.` : 'No templates match your current filter.'}
                    </p>
                    {categoryTotal === 0 && (
                      <button type="button" onClick={() => openCreateModal(section.id)} className="mt-3 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-brand px-4 text-xs font-semibold text-white transition hover:bg-brand-dark">
                        <Plus size={14} /> Upload first {section.shortLabel}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className={`mt-4 grid gap-4 ${section.id === TEMPLATE_CATEGORY_IDS.CONNECTED_SPREAD ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
                    {section.items.map((tpl, idx) => (
                      <TemplateCard
                        key={tpl.id}
                        template={tpl}
                        isFirst={idx === 0}
                        isLast={idx === section.items.length - 1}
                        busyId={busyId}
                        onReorder={handleReorder}
                        onToggleActive={handleToggleActive}
                        onEdit={openEditModal}
                        onDelete={handleDelete}
                      />
                    ))}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}

      <TemplateEditorModal
        form={form}
        saving={saving}
        problem={problem}
        existingCustomCategories={existingCustomCategories}
        onCategoryChange={handleCategoryChange}
        onUpdateField={updateFormField}
        onSubmit={handleSubmit}
        onClose={() => setForm(null)}
      />

      {toast && (
        <div role="status" aria-live="polite" className="pointer-events-none fixed bottom-6 right-6 z-[70]">
          <span className="animate-snackbar-in inline-flex items-center gap-2 rounded-full bg-brand-dark px-4 py-2.5 text-xs font-semibold text-white shadow-xl sm:text-sm">
            <Check size={14} /> {toast}
          </span>
        </div>
      )}
    </div>
  )
}
