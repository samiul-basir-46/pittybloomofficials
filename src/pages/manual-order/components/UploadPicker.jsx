import { useEffect, useRef, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { detectOrderImageType, orderImageType, validUpload } from '../../../shared/utils/manualOrderRules'
import { photoVault } from '../photoVault'
import { canRead, newId } from '../manualOrderConfig'

export function UploadPicker({ title, files = [], onChange, multiple = true, max = Infinity, help = '', error = '', frontId, backId, onCoverChange }) {
  const [uploadError, setUploadError] = useState('')
  const urlCacheRef = useRef(new Map())
  const [previews, setPreviews] = useState([])

  useEffect(() => {
    const cache = urlCacheRef.current
    const activeIds = new Set(files.map((entry) => entry.id))
    for (const [id, url] of cache.entries()) {
      if (!activeIds.has(id)) {
        URL.revokeObjectURL?.(url)
        cache.delete(id)
      }
    }
    const next = files.map((entry) => {
      let url = cache.get(entry.id)
      if (!url) {
        url = URL.createObjectURL(new Blob([entry.file], { type: entry.type || orderImageType(entry.file) }))
        cache.set(entry.id, url)
      }
      return { ...entry, url }
    })
    setPreviews(next)
  }, [files])

  useEffect(() => () => {
    for (const url of urlCacheRef.current.values()) URL.revokeObjectURL?.(url)
    urlCacheRef.current.clear()
  }, [])

  const acceptFiles = async (incoming) => {
    const room = multiple ? Math.max(0, max - files.length) : 1
    const fresh = []
    let invalid = false
    let unreadable = ''
    for (const original of Array.from(incoming || [])) {
      if (fresh.length >= room) break
      const type = await detectOrderImageType(original).catch(() => '')
      if (!validUpload(original, 100 * 1024 * 1024, type) || !type) { invalid = true; continue }
      const id = newId()
      try {
        let file
        try { file = await photoVault.keep(id, original, type) }
        catch { file = typeof original.arrayBuffer === 'function' ? new File([await original.arrayBuffer()], original.name, { type: original.type, lastModified: original.lastModified }) : original }
        await canRead(file)
        fresh.push({ id, file, type })
      } catch { unreadable = unreadable || original.name }
    }
    const overLimit = multiple && Number.isFinite(max) && Array.from(incoming || []).length > room
    setUploadError(unreadable ? `Could not read ${unreadable}. Please choose it again from your gallery.` : invalid ? 'Choose a supported image format up to 100 MB.' : overLimit ? `You can add up to ${max} images here.` : '')
    if (!fresh.length) return
    onChange(multiple ? [...files, ...fresh] : fresh.slice(0, 1))
  }

  return <div>
    <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
      <div><p className="text-sm font-semibold">{title}</p>{help && <p className="mt-0.5 text-xs leading-5 text-ink/55">{help}</p>}</div>
      {multiple && <span className="text-xs text-ink/55">{files.length}{Number.isFinite(max) ? ` of ${max}` : ''} selected</span>}
    </div>
    <div className="flex flex-wrap gap-2.5">
      {previews.map((preview) => <div key={preview.id} className={`relative ${onCoverChange ? 'w-28 shrink-0' : 'size-[76px]'} overflow-hidden rounded-xl border border-sand bg-white`}>
        <div className={`${onCoverChange ? 'mx-auto' : ''} relative size-[76px] overflow-hidden rounded-xl bg-cream`}>
          <img src={preview.url} alt={preview.file.name} onError={(event) => { event.currentTarget.hidden = true; event.currentTarget.nextElementSibling.hidden = false }} className="h-full w-full object-cover" />
          <span hidden className="absolute inset-0 grid place-items-center px-2 text-center text-[10px] text-ink/50">Preview unavailable</span>
          <button type="button" aria-label={`Remove ${preview.file.name}`} onClick={() => onChange(files.filter((item) => item.id !== preview.id))} className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-white/95 text-ink shadow"><Trash2 size={13} /></button>
        </div>
        {onCoverChange && <div className="flex gap-1 p-1.5">
          {['frontId', 'backId'].map((coverKey) => {
            const selectedCover = (coverKey === 'frontId' ? frontId : backId) === preview.id
            const label = coverKey === 'frontId' ? 'Front' : 'Back'
            return <button key={coverKey} type="button" aria-label={`Use ${preview.file.name} for ${label.toLowerCase()} cover`} aria-pressed={selectedCover} onClick={() => onCoverChange(coverKey, selectedCover ? '' : preview.id)} className={`min-h-8 min-w-0 flex-1 rounded-md border px-1 text-[11px] font-semibold transition ${selectedCover ? 'border-brand bg-brand text-white' : 'border-sand text-ink hover:border-brand hover:text-brand'}`}>{label}</button>
          })}
        </div>}
      </div>)}
      {(multiple ? files.length < max : files.length === 0) && <label className="grid size-[76px] cursor-pointer place-items-center rounded-xl border border-dashed border-brand/35 bg-[#FFFAF8] text-brand transition hover:bg-cream">
        <span className="grid justify-items-center gap-1"><Plus size={20} /><span className="text-[10px] font-semibold">Add photo</span></span>
        <input type="file" accept="image/*,.heic,.heif,.avif,.tif,.tiff,.bmp,.gif" multiple={multiple} className="sr-only" onChange={(event) => { acceptFiles(event.target.files); event.target.value = '' }} />
      </label>}
    </div>
    {(uploadError || error) && <p className="mt-2 text-xs text-red-700">{error || uploadError}</p>}
  </div>
}

export function ReviewPhotoGallery({ photos = [], frontId, backId }) {
  const [previews, setPreviews] = useState([])
  useEffect(() => {
    const next = photos.map((photo) => ({ id: photo.id, name: photo.file.name, url: URL.createObjectURL(new Blob([photo.file], { type: photo.type || orderImageType(photo.file) })) }))
    setPreviews(next)
    return () => next.forEach((preview) => URL.revokeObjectURL(preview.url))
  }, [photos])
  if (!previews.length) return null
  return <div className="mt-3 flex flex-wrap gap-3">
    {previews.map((photo) => {
      const labels = [photo.id === frontId && 'Front cover', photo.id === backId && 'Back cover'].filter(Boolean)
      return <figure key={photo.id} className="w-28 overflow-hidden rounded-xl border border-sand bg-white">
        <img src={photo.url} alt={photo.name} onError={(event) => { event.currentTarget.hidden = true; event.currentTarget.nextElementSibling.hidden = false }} className="aspect-square w-full object-cover" />
        <div hidden className="grid aspect-square place-items-center bg-cream px-2 text-center text-xs text-ink/55">Preview unavailable</div>
        <figcaption className="p-2">
          <p className="truncate text-[11px] text-ink/55" title={photo.name}>{photo.name}</p>
          <p className={`mt-1 text-[11px] font-semibold ${labels.length ? 'text-brand' : 'text-ink/45'}`}>{labels.join(' · ') || 'Uploaded photo'}</p>
        </figcaption>
      </figure>
    })}
  </div>
}
