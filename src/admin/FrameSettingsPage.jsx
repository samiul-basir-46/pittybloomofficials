import { useEffect, useState } from 'react'
import ItemManager from './ItemManager'
import FrameSizesEditor from './FrameSizesEditor'
import ThumbnailOptimizerBanner from './ThumbnailOptimizerBanner'
import { frameProductsApi, getProduct } from '../shared/services/contentService'
import useAsync from '../shared/hooks/useAsync'
import { parseOptions } from '../shared/utils/options'
import { frameSizeIdFor, parseFrameBorderColors } from '../shared/utils/frameSizeMapping'

const tabClass = (active) => `min-h-10 rounded-full px-5 text-sm font-semibold transition ${active ? 'bg-brand text-white shadow-sm' : 'border border-sand bg-white text-ink/70 hover:bg-cream'}`

const borderColorValidationError = (raw) => {
  if (!Array.isArray(raw) || !raw.length) return ''
  if (raw.some((row) => !String(typeof row === 'string' ? row : (row?.name ?? '')).trim())) {
    return 'Every border color option needs a name (or remove the empty row).'
  }
  const names = raw.map((row) => String(typeof row === 'string' ? row : row.name).trim().toLowerCase())
  if (new Set(names).size !== names.length) {
    return 'Each border color on this frame must have a different name.'
  }
  return ''
}

export default function FrameSettingsPage() {
  const [tab, setTab] = useState('frames')
  const { data: loadedProduct, loading } = useAsync(() => getProduct('frame'))
  const { data: frameListData } = useAsync(frameProductsApi.list)
  const frameList = Array.isArray(frameListData) ? frameListData : []
  const [frameProduct, setFrameProduct] = useState(null)
  useEffect(() => { if (loadedProduct) setFrameProduct(loadedProduct) }, [loadedProduct])
  const frameSizes = parseOptions(frameProduct?.options)
  const designImageUrls = frameList.flatMap((item) => [item?.image, ...(Array.isArray(item?.designs) ? item.designs.map((design) => design?.image) : [])]).filter(Boolean)
  if (loading) return <p className="py-10 text-center text-ink/60">Loading frame sizes…</p>
  return <><div role="tablist" aria-label="Frame settings" className="mb-4 flex flex-wrap gap-2">
    <button type="button" role="tab" aria-selected={tab === 'frames'} onClick={() => setTab('frames')} className={tabClass(tab === 'frames')}>Frames</button>
    <button type="button" role="tab" aria-selected={tab === 'sizes'} onClick={() => setTab('sizes')} className={tabClass(tab === 'sizes')}>Sizes &amp; prices</button>
  </div>
  <div role="tabpanel" hidden={tab !== 'sizes'}><FrameSizesEditor product={frameProduct} onSaved={setFrameProduct} /></div>
  <div role="tabpanel" hidden={tab !== 'frames'}>
    <ThumbnailOptimizerBanner urls={designImageUrls} label="frame design images" />
    <ItemManager key={frameProduct?.options} title="Frames" note="Each frame has its own designs and optional border colors. Design galleries match sizes from dimensions in the title or description." api={frameProductsApi} fields={[
    { name: 'title', label: 'Frame title', required: true },
    { name: 'sizeId', label: 'Frame size for this gallery', type: 'select', options: ['', ...frameSizes.map((size) => size.id)] },
    { name: 'image', label: 'Frame cover', type: 'image', required: true },
    { name: 'price', label: 'Price (BDT)', type: 'number', required: true },
    { name: 'description', label: 'Description', type: 'textarea', rows: 3 },
    { name: 'borderColors', label: 'Border colors for this frame (optional — customers choose one)', type: 'borderColors' },
    { name: 'designs', label: 'Frame designs (customers choose one for each frame)', type: 'gallery' },
    { name: 'status', label: 'Availability', type: 'select', options: ['Available', 'Inactive'] },
    { name: 'order', label: 'List position', type: 'number' },
  ]} blank={{ title: '', sizeId: '', image: '', price: 0, description: '', borderColors: [], designs: [], status: 'Available', order: 10 }} label={(item) => item.title} columns={[{ key: 'price', label: 'Price', format: (value) => `৳${value}` }, { key: 'borderColors', label: 'Border colors', format: (value) => { const list = parseFrameBorderColors(value); return list.length ? list.map((c) => c.name).join(', ') : '—' } }, { key: 'status', label: 'Availability' }]} validate={(item) => !item.title?.trim() || !item.image ? 'Add a frame title and cover image.' : !frameSizeIdFor(item, frameSizes) ? 'Add the frame dimensions to its title or description, or choose a size for this gallery.' : !Number.isFinite(Number(item.price)) || Number(item.price) < 1 ? 'Set a price of at least ৳1.' : borderColorValidationError(item.borderColors) || (!Array.isArray(item.designs) || !item.designs.some((design) => design?.id && design.image) ? 'Upload at least one frame design for customers to choose.' : '')} /></div></>
}
