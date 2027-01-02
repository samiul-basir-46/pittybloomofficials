import { Link } from 'react-router-dom'
import Container from '../../../shared/ui/Container'
import SmartImage from '../../../shared/ui/SmartImage'
import { MoreProductsSkeleton } from '../../../shared/ui/Skeletons'
import { StockOutBadge } from '../../../shared/ui/StockOutNotice'
import { useSettings } from '../../../shared/context/SettingsContext'
import useProductStock from '../../../shared/hooks/useProductStock'
import { stockKeyForRoute } from '../../../shared/utils/productStock'

function Tile({ item, stockOut }) {
  return (
    <Link
      to={item.to || `/products/${item.id}`}
      data-motion-item
      className="group block w-[calc((100%_-_1.25rem)/2)] transition-[transform] duration-300 hover:-translate-y-1 lg:w-[calc((100%_-_7.5rem)/4)]"
    >
      <div className="relative aspect-square overflow-hidden rounded-xl">
        <SmartImage src={item.image} alt={item.name} className={`transition-transform duration-500 group-hover:scale-105 ${stockOut ? 'opacity-70 grayscale-[35%]' : ''}`} />
        {stockOut && <StockOutBadge compact className="absolute left-2 top-2" />}
      </div>
      <p className="mt-4 text-center font-bold">{item.name}</p>
    </Link>
  )
}

export default function MoreProducts({ items, loading = false, inactiveKeys }) {
  const { settings } = useSettings()
  const { isStockOut } = useProductStock()
  const showSkeleton = loading && !items.length

  return (
    <section id="more-products" className="scroll-mt-6 bg-cream py-14 sm:py-20">
      <Container>
        <h2 className="text-center font-serif text-4xl sm:text-5xl">{settings.moreProductsTitle}</h2>
        <p className="mt-4 text-center text-sm uppercase tracking-wide text-ink/60">{settings.subtitle}</p>
        {showSkeleton ? (
          <MoreProductsSkeleton count={6} />
        ) : (
          <div className="mx-auto mt-14 flex max-w-[1400px] flex-wrap justify-center gap-x-5 gap-y-10 lg:gap-x-10 lg:gap-y-14">
            {items.map((i) => {
              const key = stockKeyForRoute(i.to || `/products/${i.id}`)
              return <Tile key={i.id} item={i} stockOut={isStockOut(key) || Boolean(inactiveKeys?.has?.(key))} />
            })}
          </div>
        )}
      </Container>
    </section>
  )
}
