import { useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import SmartImage from '../../shared/ui/SmartImage'
import { compressImage } from '../../shared/utils/compressImage'
import { inputClass } from '../classes'

export function TemplateImagePicker({
  label,
  hint,
  value,
  onChange,
  aspect = 'portrait',
  maxSize = 1600,
  inputId,
}) {
  const [busy, setBusy] = useState(false)
  const isUploaded = typeof value === 'string' && (value.startsWith('data:') || value.includes('/catalog-images/'))

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setBusy(true)
    try {
      const compressed = await compressImage(file, maxSize, 0.86)
      onChange(compressed)
    } catch {
      alert('Could not read this image. Please try a JPG, PNG, or WebP file.')
    } finally {
      setBusy(false)
      event.target.value = ''
    }
  }

  return (
    <div className="rounded-xl border border-sand bg-cream/35 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={inputId} className="text-xs font-semibold text-ink/85">{label}</label>
        {hint && <span className="text-[11px] text-ink/55">{hint}</span>}
      </div>

      <div className="mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-start">
        <div
          className={`relative shrink-0 overflow-hidden rounded-xl border border-sand bg-white ${
            aspect === 'spread' ? 'aspect-[2/1.4142] w-full sm:w-44' : 'aspect-[1/1.4142] w-24'
          }`}
        >
          {value ? (
            <>
              <SmartImage src={value} alt={label} className="size-full object-cover" />
              {aspect === 'spread' && (
                <>
                  <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 border-l border-dashed border-white/90 shadow-xs" />
                  <span className="pointer-events-none absolute bottom-1 left-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-semibold text-white">Left</span>
                  <span className="pointer-events-none absolute bottom-1 right-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-semibold text-white">Right</span>
                </>
              )}
            </>
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-1 p-2 text-center text-[10px] text-ink/45">
              <ImagePlus size={18} />
              <span>{aspect === 'spread' ? '2-Page Spread' : 'A4 Preview'}</span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <input
            id={inputId}
            type="text"
            className={inputClass}
            placeholder={isUploaded ? 'Uploaded design file' : 'Paste image URL or upload file below'}
            value={isUploaded ? '' : (value || '')}
            onChange={(event) => onChange(event.target.value)}
          />
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-brand/25 bg-white px-3 text-xs font-semibold text-brand transition hover:bg-cream">
              <ImagePlus size={14} />
              <span>{busy ? 'Processing…' : 'Upload design file'}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleFile} disabled={busy} />
            </label>
            {value && (
              <button type="button" onClick={() => onChange('')} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-red-600 transition hover:bg-red-50">
                <Trash2 size={13} /> Remove
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export function TemplatePreviewMedia({ template }) {
  if (template.isTwoPageSpread) {
    return (
      <div className="relative aspect-[2/1.4142] w-full overflow-hidden rounded-xl border border-sand bg-cream">
        {template.spreadImageMode === 'split' ? (
          <div className="grid size-full grid-cols-2">
            <div className="relative overflow-hidden bg-white">
              {template.leftImage && <SmartImage src={template.leftImage} alt={`${template.name} left`} className="size-full object-cover" />}
            </div>
            <div className="relative overflow-hidden bg-white">
              {template.rightImage && <SmartImage src={template.rightImage} alt={`${template.name} right`} className="size-full object-cover" />}
            </div>
          </div>
        ) : (
          template.image && <SmartImage src={template.image} alt={template.name} className="size-full object-cover" />
        )}
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-px -translate-x-1/2 bg-black/25" />
        <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-full bg-white/92 px-2 py-0.5 text-[10px] font-bold text-brand shadow-xs">
          Left · Right (2p)
        </span>
      </div>
    )
  }

  return (
    <div className="relative mx-auto aspect-[1/1.4142] w-full max-w-[165px] overflow-hidden rounded-xl border border-sand bg-cream">
      {template.image && <SmartImage src={template.image} alt={template.name} className="size-full object-cover" />}
      <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-full bg-white/92 px-2 py-0.5 text-[10px] font-bold text-brand shadow-xs">
        {template.role === 'front' ? 'Page 1' : template.role === 'back' ? 'Page N' : '1 Page'}
      </span>
    </div>
  )
}
