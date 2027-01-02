import { Link } from 'react-router-dom'
import Container from '../../shared/ui/Container'
import SmartImage from '../../shared/ui/SmartImage'
import ProductGrid from '../../shared/ui/ProductGrid'
import { ProductGridSkeleton } from '../../shared/ui/Skeletons'
import { StockOutBadge, StockOutBanner } from '../../shared/ui/StockOutNotice'
import useAsync from '../../shared/hooks/useAsync'
import useProductStock from '../../shared/hooks/useProductStock'
import { isItemInactive } from '../../shared/utils/productStock'
import { getPolaroidProducts } from '../../shared/services/contentService'
import { formatPrice } from '../../shared/utils/format'
import ComingSoon from '../../shared/ui/ComingSoon'

// /polaroids lists every Polaroid added in Admin > Polaroid settings. Until one is added, the older single Polaroid page is shown.
export default function PolaroidsPage() {
  const { data, loading } = useAsync(getPolaroidProducts)
  const { isStockOut, noteFor } = useProductStock()
  const stockOut = isStockOut('polaroids')
  if (loading) return <div className="bg-cream py-12 sm:py-16"><Container><h1 className="mb-12 text-center font-serif text-4xl sm:text-5xl">Polaroids</h1><ProductGridSkeleton count={6} showPrice /></Container></div>
  if (!data?.length) return <ComingSoon title="Polaroids" />
  return <div className="bg-cream py-12 sm:py-16"><Container>
    <h1 className="mb-12 text-center font-serif text-4xl sm:text-5xl">Polaroids</h1>
    {stockOut && <StockOutBanner title="Polaroids are currently Out of Stock" note={noteFor('polaroids')} className="mx-auto mb-8 max-w-2xl" />}
    <ProductGrid items={data} renderItem={(item) => { const out = stockOut || isItemInactive(item); return <Link to={`/polaroids/${item.id}`} className="group mx-auto block w-full max-w-[280px] text-center transition-transform duration-300 hover:-translate-y-1"><div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-sand"><SmartImage src={item.image} alt={item.title} className={`transition-transform duration-500 group-hover:scale-105 ${out ? 'opacity-70 grayscale-[35%]' : ''}`} />{out && <StockOutBadge className="absolute left-2.5 top-2.5" />}</div><h2 className="mt-3 text-base font-semibold leading-snug">{item.title}</h2><p className="mt-1 text-sm text-ink/65">{formatPrice(Number(item.unitPrice))} per piece</p></Link> }} />
  </Container></div>
}
