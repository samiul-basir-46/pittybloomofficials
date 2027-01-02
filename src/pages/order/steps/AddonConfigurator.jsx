import { Eye, ImagePlus, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import QtyStepper from '../../../shared/ui/QtyStepper'
import DesignThumbImage from '../../../shared/ui/DesignThumbImage'
import { formatPrice } from '../../../shared/utils/format'
import { parseOptions } from '../../../shared/utils/options'
import { findFrameBorderColor } from '../../../shared/utils/frameSizeMapping'
import { photoStore } from '../lib/photoStore'
import { photoStripPricing, polaroidPricing, validPacks } from '../../polaroids/packs'

const newKey = (label) => `${label}-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`

export function createAddonDetails(addon, product) {
  const options = parseOptions(product?.options)
  const minQuantity = addon.id === 'polaroids' ? Math.max(1, Number(product?.minQuantity) || 9) : 1
  return {
    qty: minQuantity,
    optionId: options[0]?.id ?? '',
    borderColorId: '',
    designId: '',
    photoKey: newKey(`magazine-addon-${addon.id}-photos`),
    referenceKey: newKey(`magazine-addon-${addon.id}-reference`),
  }
}

export default function AddonConfigurator({ addon, product, details, designs = [], borderColors: frameBorderColors = [], onChange, error }) {
  const [photos, setPhotos] = useState(() => photoStore.list(details.photoKey))
  const [reference, setReference] = useState(() => photoStore.list(details.referenceKey)[0] ?? null)
  const [previewDesign, setPreviewDesign] = useState(null)
  const photosInput = useRef(null)
  const referenceInput = useRef(null)
  const options = parseOptions(product?.options)
  const selectedOption = options.find((option) => option.id === details.optionId) ?? options[0]
  const isPolaroids = addon.id === 'polaroids'
  const isPhotoStrip = addon.id === 'photo-strip'
  const isFrame = addon.id === 'frame'
  const borderColors = isFrame ? frameBorderColors : []
  const hasQuantityPricing = isPolaroids || isPhotoStrip
  const needsOnePhotoPerItem = isPolaroids
  const minimumQty = isPolaroids ? Math.max(1, Number(product?.minQuantity) || 9) : 1
  const price = hasQuantityPricing ? Number(product?.unitPrice) || 0 : (selectedOption?.price ?? Number(addon.price)) || 0
  const packs = hasQuantityPricing ? validPacks(product) : []
  const pricing = hasQuantityPricing
    ? (isPhotoStrip ? photoStripPricing({ ...product, unitPrice: price }, Number(details.qty) || minimumQty) : polaroidPricing({ ...product, unitPrice: price }, Number(details.qty) || minimumQty))
    : null
  const productDesigns = isPhotoStrip ? (Array.isArray(product?.designs) ? product.designs : []).filter((design) => design?.id && design.image) : designs
  const photoMetadata = (key) => photoStore.list(key).map(({ id, name, size, type, storageKey }) => ({ id, name, size, type, storageKey }))

  useEffect(() => {
    if (!previewDesign) return undefined
    const closeOnEscape = (event) => { if (event.key === 'Escape') setPreviewDesign(null) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [previewDesign])

  const addPhotos = (event) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    const result = photoStore.add(details.photoKey, files, { allowDuplicates: true })
    setPhotos(photoStore.list(details.photoKey))
    onChange({ files: photoMetadata(details.photoKey) })
    if (result.rejected || result.tooLarge) onChange({ uploadMessage: `${result.rejected + result.tooLarge} file${result.rejected + result.tooLarge === 1 ? '' : 's'} skipped. Use image files under 100 MB.` })
    else onChange({ uploadMessage: '' })
  }
  const addReference = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const previous = photoStore.list(details.referenceKey)[0]
    if (previous) photoStore.remove(details.referenceKey, previous.id)
    const result = photoStore.add(details.referenceKey, [file], { allowDuplicates: true })
    if (!result.added.length) { onChange({ uploadMessage: 'Choose an image under 100 MB for the reference.' }); return }
    setReference(result.added[0])
    onChange({ referenceFile: photoMetadata(details.referenceKey)[0] })
    onChange({ uploadMessage: '' })
  }

  return <div data-field={`addon.${addon.id}`} className="mt-4 rounded-2xl border border-sand bg-white p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><h3 className="font-semibold">{addon.name} details</h3><p className="mt-1 text-sm text-ink/60">{formatPrice(price)}{isPolaroids ? ' per Polaroid' : isPhotoStrip ? ' per strip' : selectedOption ? ` · ${selectedOption.label}` : ''}{hasQuantityPricing && pricing && <span> · Subtotal {formatPrice(pricing.total)}{pricing.saving > 0 ? ` (save ${formatPrice(pricing.saving)})` : ''}</span>}</p></div>
      <div className="flex shrink-0 items-center gap-2"><span className="text-sm font-medium">Qty</span><QtyStepper value={Math.max(Number(details.qty) || minimumQty, minimumQty)} min={minimumQty} max={999} onChange={(qty) => onChange({ qty })} /></div>
    </div>
    {options.length > 0 && !hasQuantityPricing && <label className="mt-4 block text-sm font-medium">{addon.id === 'frame' ? 'Frame size' : 'Choose option'}<select className="mt-1 w-full rounded-lg border border-sand bg-white px-3 py-2 text-base sm:text-sm" value={selectedOption?.id ?? ''} onChange={(event) => onChange({ optionId: event.target.value, ...(isFrame ? { designId: '', borderColorId: '' } : {}) })}>{options.map((option) => <option key={option.id} value={option.id}>{option.label} · {formatPrice(option.price)}</option>)}</select></label>}
    {isFrame && borderColors.length > 0 && <fieldset className="mt-4 min-w-0"><legend className="text-sm font-semibold">Choose border color <span className="text-red-600">*</span></legend><div role="radiogroup" aria-label={`${addon.name} border colors`} className="mt-2 flex flex-wrap gap-2">{borderColors.map((color) => { const selected = findFrameBorderColor(borderColors, details.borderColorId)?.id === color.id; return <button key={color.id} type="button" role="radio" aria-checked={selected} onClick={() => onChange({ borderColorId: color.id })} className={`inline-flex min-h-9 items-center gap-2 rounded-xl border-2 px-3 py-1.5 text-xs font-medium transition sm:text-sm ${selected ? 'border-brand bg-cream text-brand shadow-xs' : 'border-sand bg-white text-ink hover:border-brand/40'}`}><span aria-hidden="true" className="size-3.5 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: color.hex }} /><span>{color.name}</span></button> })}</div></fieldset>}
    {productDesigns.length > 0 && <fieldset className="mt-4 min-w-0"><legend className="text-sm font-semibold">Choose a {isPhotoStrip ? 'Photo Strip' : 'frame'} design <span className="text-red-600">*</span></legend><div role="radiogroup" aria-label={`${addon.name} designs`} className="mt-2 flex min-w-0 gap-2 overflow-x-auto pb-2">{productDesigns.map((design, index) => <div key={design.id} className={`relative w-[4.5rem] shrink-0 overflow-hidden rounded-lg border-2 bg-white sm:w-20 ${details.designId === design.id ? 'border-brand shadow-sm' : 'border-sand'}`}><button type="button" role="radio" aria-checked={details.designId === design.id} aria-label={design.name || `${addon.name} design ${index + 1}`} onClick={() => { const nextColors = Array.isArray(design.borderColors) ? design.borderColors : borderColors; const keepColor = isFrame && findFrameBorderColor(nextColors, details.borderColorId); onChange({ designId: design.id, ...(isFrame && !keepColor ? { borderColorId: '' } : {}) }) }} className="block w-full text-left"><DesignThumbImage src={design.image} alt={design.name || `${addon.name} design ${index + 1}`} width={80} height={80} wrapperClassName="aspect-square w-full" className="size-full object-cover" /><span className="block truncate px-1.5 py-1 text-[10px] font-medium">{design.name || `${index + 1}`}</span></button>{details.designId === design.id && <span className="absolute left-1 top-1 grid size-5 place-items-center rounded-full bg-brand text-white">✓</span>}<button type="button" aria-label={`View ${design.name || `design ${index + 1}`} larger`} onClick={() => setPreviewDesign(design)} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white/90 text-ink shadow-sm hover:bg-white"><Eye size={13} /></button></div>)}</div></fieldset>}
    {hasQuantityPricing && packs.length > 0 && <div className="mt-4"><p className="text-sm font-semibold">Combo offers</p><div className="mt-2 flex flex-wrap gap-2">{packs.map((pack) => <button key={pack.id} type="button" onClick={() => onChange({ qty: Math.max(minimumQty, pack.pieces) })} className={`rounded-lg border px-3 py-2 text-xs font-medium ${pricing?.applied?.pieces === pack.pieces ? 'border-brand bg-cream' : 'border-sand bg-white'}`}>{pack.pieces} {isPhotoStrip ? 'strips' : 'pieces'} · {formatPrice(pack.price)}{pack.tag ? ` · ${pack.tag}` : ''}</button>)}</div></div>}
    <input ref={photosInput} type="file" accept="image/*,.heic,.heif" multiple className="sr-only" onChange={addPhotos} />
    <section className="mt-4 rounded-xl bg-cream/70 p-3 sm:p-4" aria-label={`${addon.name} print photos`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h4 className="text-sm font-semibold">Print photos <span className="text-red-600">*</span></h4><p className="mt-1 text-xs leading-5 text-ink/60">{isPolaroids ? `Add one photo for each Polaroid (${minimumQty} pieces minimum).` : isFrame ? 'Upload all the pictures you want us to print and place in your frame. There is no photo count limit.' : isPhotoStrip ? 'Upload the pictures to use with the selected Photo Strip design.' : 'Add the photos you want us to use for this item.'}</p></div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${needsOnePhotoPerItem && photos.length !== Number(details.qty || minimumQty) ? 'bg-amber-100 text-amber-900' : 'bg-white text-ink/65'}`}>
          {needsOnePhotoPerItem ? `${photos.length} / ${Number(details.qty || minimumQty)} added` : `${photos.length} added`}
        </span>
      </div>
      {photos.length > 0 && <div className="mt-3 flex gap-2 overflow-x-auto pb-1">{photos.map((photo, index) => <div key={photo.id} className="relative w-24 shrink-0 overflow-hidden rounded-lg border border-sand bg-white sm:w-28"><div className="aspect-square bg-sand">{photo.url ? <img src={photo.url} alt={photo.name} className="size-full object-cover" /> : <div className="grid size-full place-items-center p-2 text-center text-[10px] text-ink/50">{photo.name}</div>}</div><span className="block truncate px-2 py-1 text-[10px] text-ink/65">{index + 1}. {photo.name}</span><button type="button" aria-label={`Remove ${photo.name}`} onClick={() => { photoStore.remove(details.photoKey, photo.id); setPhotos(photoStore.list(details.photoKey)); onChange({ files: photoMetadata(details.photoKey) }) }} className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-white/95 text-red-600 shadow"><Trash2 size={13} /></button></div>)}</div>}
      <button type="button" onClick={() => photosInput.current?.click()} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-brand/35 bg-white px-3 text-sm font-semibold text-brand transition hover:border-brand hover:bg-cream"><ImagePlus size={16} /> {photos.length ? 'Add more print photos' : 'Choose print photos'}</button>
    </section>
    {!isFrame && <><input ref={referenceInput} type="file" accept="image/*,.heic,.heif" className="sr-only" onChange={addReference} />
      <section className="mt-3 flex flex-col gap-3 rounded-xl border border-sand p-3 sm:flex-row sm:items-center sm:p-4" aria-label={`${addon.name} reference picture`}>
        {reference ? <div className="flex min-w-0 flex-1 items-center gap-3"><div className="size-16 shrink-0 overflow-hidden rounded-lg bg-sand">{reference.url && <img src={reference.url} alt={reference.name} className="size-full object-cover" />}</div><div className="min-w-0"><p className="text-sm font-semibold">Reference picture</p><p className="truncate text-xs text-ink/55">{reference.name}</p></div><button type="button" onClick={() => { photoStore.remove(details.referenceKey, reference.id); setReference(null); onChange({ referenceFile: null }) }} className="ml-auto rounded-lg px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50">Remove</button></div> : <><div className="min-w-0 flex-1"><p className="text-sm font-semibold">Reference picture <span className="font-normal text-ink/50">(optional)</span></p><p className="mt-1 text-xs text-ink/55">Share an example for the style, layout, or finish.</p></div><button type="button" onClick={() => referenceInput.current?.click()} className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-sand bg-white px-3 text-sm font-semibold text-brand hover:bg-cream"><ImagePlus size={15} /> Add reference</button></>}
      </section></>}
    {details.uploadMessage && <p className="mt-2 text-xs text-red-600">{details.uploadMessage}</p>}
    {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
    {previewDesign && <div role="dialog" aria-modal="true" aria-label={previewDesign.name || `${addon.name} design`} onClick={() => setPreviewDesign(null)} className="fixed inset-0 z-[90] grid place-items-center bg-black/75 p-4"><figure className="relative max-h-full max-w-lg" onClick={(event) => event.stopPropagation()}><img src={previewDesign.image} alt={previewDesign.name || `${addon.name} design`} className="max-h-[80vh] w-full rounded-2xl bg-white object-contain" />{previewDesign.name && <figcaption className="mt-2 text-center text-sm font-medium text-white">{previewDesign.name}</figcaption>}<button type="button" aria-label="Close preview" onClick={() => setPreviewDesign(null)} className="absolute -right-2 -top-2 grid size-9 place-items-center rounded-full bg-white text-ink shadow"><X size={18} /></button></figure></div>}
  </div>
}
