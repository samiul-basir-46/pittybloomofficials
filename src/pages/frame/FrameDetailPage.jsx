import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, Ban, ShoppingCart, X } from 'lucide-react'
import Container from '../../shared/ui/Container'
import Button from '../../shared/ui/Button'
import SmartImage from '../../shared/ui/SmartImage'
import DesignThumbImage from '../../shared/ui/DesignThumbImage'
import { ProductDetailSkeleton } from '../../shared/ui/Skeletons'
import { StockOutBadge, StockOutBanner } from '../../shared/ui/StockOutNotice'
import useAsync from '../../shared/hooks/useAsync'
import useProductStock from '../../shared/hooks/useProductStock'
import { isItemInactive } from '../../shared/utils/productStock'
import { getFrameProduct } from '../../shared/services/contentService'
import { parseFrameBorderColors } from '../../shared/utils/frameSizeMapping'
import { formatPrice } from '../../shared/utils/format'
import ExpandableText from '../../shared/ui/ExpandableText'

export default function FrameDetailPage() {
  const [previewDesign, setPreviewDesign] = useState(null)
  const { id } = useParams()
  const navigate = useNavigate()
  const { data: frame, loading } = useAsync(() => getFrameProduct(id), [id])
  const borderColors = parseFrameBorderColors(frame?.borderColors)
  const { isStockOut, noteFor } = useProductStock()
  const categoryStockOut = isStockOut('frames')
  const stockOut = categoryStockOut || isItemInactive(frame)
  useEffect(() => {
    if (!previewDesign) return undefined
    const closeOnEscape = (event) => { if (event.key === 'Escape') setPreviewDesign(null) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [previewDesign])
  if (loading) return <ProductDetailSkeleton variant="standard" label="Loading frame" />
  if (!frame) return <p className="py-32 text-center text-ink/60">Frame not found.</p>
  const designs = (Array.isArray(frame.designs) ? frame.designs : []).filter((design) => design?.id && design.image)
  const startOrder = (cartMode = false) => {
    if (stockOut) return
    navigate(`/frame/order?frame=${encodeURIComponent(frame.id)}${cartMode ? '&mode=cart' : ''}`)
  }
  return <Container className="pb-20 pt-4">
    <div className="grid min-w-0 grid-cols-1 gap-5 sm:mt-8 sm:gap-8 lg:grid-cols-2 lg:gap-16"><div className="relative mx-auto aspect-[4/5] w-full min-w-0 max-w-[190px] overflow-hidden rounded-xl bg-cream sm:max-w-md sm:rounded-2xl"><SmartImage src={frame.image} alt={frame.title} className={`size-full object-cover ${stockOut ? 'opacity-75 grayscale-[30%]' : ''}`} />{stockOut && <StockOutBadge className="absolute left-3 top-3" />}</div>
      <div className="min-w-0 self-center"><p className="text-xs font-semibold uppercase tracking-[.18em] text-brand">Frame</p><h1 className="mt-2 font-serif text-2xl sm:text-5xl">{frame.title}</h1>{stockOut && <StockOutBanner title={categoryStockOut ? 'Frames are currently Out of Stock' : `${frame.title} is currently Out of Stock`} note={noteFor('frames')} className="mt-4" />}{frame.description && <ExpandableText text={frame.description} className="mt-3 text-sm leading-6 text-ink/70 sm:mt-5 sm:text-base sm:leading-7" />}{borderColors.length > 0 && <div className="mt-5"><p className="text-sm font-semibold">Available border colors</p><div className="mt-2 flex flex-wrap gap-2">{borderColors.map((color) => <span key={color.id} className="inline-flex items-center gap-2 rounded-full border border-sand bg-white px-3 py-1.5 text-xs font-medium text-ink"><span aria-hidden="true" className="size-3.5 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: color.hex }} />{color.name}</span>)}</div></div>}{designs.length > 0 && <div className="mt-6 min-w-0"><p className="text-sm font-semibold">{designs.length} design{designs.length === 1 ? '' : 's'} to choose from</p><div className="mt-2 flex min-w-0 max-w-full gap-2 overflow-x-auto pb-2">{designs.slice(0, 8).map((design, index) => <button key={design.id} type="button" aria-label={`View ${design.name || `design ${index + 1}`} larger`} onClick={() => setPreviewDesign(design)} className="size-14 shrink-0 overflow-hidden rounded-lg border border-sand bg-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand sm:size-16"><DesignThumbImage src={design.image} alt={design.name || 'Frame design'} width={64} height={64} wrapperClassName="size-full" className="size-full object-cover" /></button>)}{designs.length > 8 && <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-cream text-xs font-semibold text-ink/60 sm:size-16">+{designs.length - 8}</span>}</div></div>}<p className="mt-6 text-3xl font-bold text-brand">{formatPrice(frame.price)}</p><p className="mt-5 text-sm text-ink/60">Pick a design, or upload your own and we print it exactly as it is.</p><div className="mt-8 grid min-w-0 gap-4 sm:grid-cols-2">{stockOut ? <Button disabled className="col-span-full h-14 cursor-not-allowed gap-2 opacity-60"><Ban size={18} /> Currently Out of Stock</Button> : <><Button variant="outline" className="h-14 min-w-0 gap-2" onClick={() => startOrder(true)}><ShoppingCart size={18} /> Add to Cart</Button><Button className="h-14 min-w-0 gap-2" onClick={() => startOrder(false)}>Order this frame <ArrowRight size={17} /></Button></>}</div></div>
    </div>
    {previewDesign && <div role="dialog" aria-modal="true" aria-label={previewDesign.name || 'Frame design preview'} onClick={() => setPreviewDesign(null)} className="fixed inset-0 z-[90] grid place-items-center bg-black/75 p-4"><figure className="relative max-h-full max-w-lg" onClick={(event) => event.stopPropagation()}><SmartImage src={previewDesign.image} alt={previewDesign.name || 'Frame design'} className="max-h-[85vh] w-auto max-w-full rounded-2xl bg-white object-contain" />{previewDesign.name && <figcaption className="mt-2 text-center text-sm font-medium text-white">{previewDesign.name}</figcaption>}<button type="button" aria-label="Close preview" onClick={() => setPreviewDesign(null)} className="absolute -right-2 -top-2 grid size-9 place-items-center rounded-full bg-white text-ink shadow"><X size={18} /></button></figure></div>}
  </Container>
}
