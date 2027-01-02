import { Link } from 'react-router-dom'
import Container from '../../shared/ui/Container'
import SmartImage from '../../shared/ui/SmartImage'
import ProductGrid from '../../shared/ui/ProductGrid'
import { ProductGridSkeleton } from '../../shared/ui/Skeletons'
import { StockOutBadge, StockOutBanner } from '../../shared/ui/StockOutNotice'
import useAsync from '../../shared/hooks/useAsync'
import useProductStock from '../../shared/hooks/useProductStock'
import { isItemInactive } from '../../shared/utils/productStock'
import { getMiniMagazines } from '../../shared/services/contentService'
import { formatPrice } from '../../shared/utils/format'

export default function MiniMagazinePage() {
  const { data = [], loading } = useAsync(getMiniMagazines)
  const { isStockOut, noteFor } = useProductStock()
  const stockOut = isStockOut('miniMagazines')
  return <div className="bg-cream py-12 sm:py-16"><Container>
    <h1 className="mb-3 text-center font-serif text-4xl sm:text-5xl">Mini Pocket Magazines</h1>
    <p className="mb-12 text-center text-sm text-ink/60">Choose a design to see its details and place an order. Each pocket magazine has 8 pages.</p>
    {stockOut && <StockOutBanner title="Mini Pocket Magazines are currently Out of Stock" note={noteFor('miniMagazines')} className="mx-auto mb-8 max-w-2xl" />}
    {loading ? <ProductGridSkeleton count={6} showPrice /> : data.length ? <ProductGrid items={data} renderItem={(item) => { const out = stockOut || isItemInactive(item); return <Link to={`/mini-magazines/${item.id}`} className="group mx-auto block w-full max-w-[280px] text-center transition-transform duration-300 hover:-translate-y-1"><div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-sand"><SmartImage src={item.image} alt={item.title} className={`transition-transform duration-500 group-hover:scale-105 ${out ? 'opacity-70 grayscale-[35%]' : ''}`} />{out && <StockOutBadge className="absolute left-2.5 top-2.5" />}</div><h2 className="mt-3 text-base font-semibold leading-snug">{item.title}</h2><p className="mt-1 text-sm text-ink/65">{formatPrice(item.price)}</p></Link> }} /> : <p className="py-20 text-center text-ink/60">Mini Pocket Magazines are coming soon.</p>}
  </Container></div>
}
