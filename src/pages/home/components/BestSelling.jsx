import { Link } from 'react-router-dom'
import Container from '../../../shared/ui/Container'
import SmartImage from '../../../shared/ui/SmartImage'
import { BestSellingSkeleton } from '../../../shared/ui/Skeletons'
import { StockOutBadge } from '../../../shared/ui/StockOutNotice'
import { useSettings } from '../../../shared/context/SettingsContext'
import useProductStock from '../../../shared/hooks/useProductStock'
import { stockKeyForRoute } from '../../../shared/utils/productStock'

// Phone: 3 compact cards per row (like a product strip). Tablet/desktop: the original big 320px cards.
function Card({ item, stockOut }) {
  return (
    <Link
      to={item.to || `/products/${item.id}`}
      data-motion-item
      className="group flex w-[calc((100%_-_1.5rem)/3)] flex-col rounded-lg bg-linear-to-b from-white to-sand p-2 shadow-lg transition-[transform,box-shadow] duration-300 hover:-translate-y-1 hover:shadow-2xl sm:w-[320px] sm:rounded-xl sm:p-5 sm:shadow-xl"
    >
      <div className="relative aspect-[4/5] overflow-hidden rounded-md shadow-md sm:rounded-lg">
        <SmartImage src={item.image} alt={item.name} className={`transition-transform duration-500 group-hover:scale-105 ${stockOut ? 'opacity-70 grayscale-[35%]' : ''}`} />
        {stockOut && <StockOutBadge compact className="absolute left-1.5 top-1.5 sm:left-2.5 sm:top-2.5" />}
      </div>
      <p className="px-1 py-2.5 text-center text-xs font-bold leading-tight text-warm sm:py-5 sm:text-xl">{item.name}</p>
    </Link>
  )
}

export default function BestSelling({ items, loading = false, inactiveKeys }) {
  const { settings } = useSettings()
  const { isStockOut } = useProductStock()
  const showSkeleton = loading && !items.length

  return (
    <section className="bg-brand py-12 sm:py-24">
      <h2 className="text-center font-script text-5xl text-accent sm:text-8xl">{settings.bestSellingTitle}</h2>
      <Container className="mt-8 sm:mt-20">
        {showSkeleton ? (
          <BestSellingSkeleton count={3} />
        ) : (
          <div className="mx-auto flex max-w-[1040px] flex-wrap justify-center gap-3 sm:gap-10">
            {items.map((i) => {
              const key = stockKeyForRoute(i.to || `/products/${i.id}`)
              return <Card key={i.id} item={i} stockOut={isStockOut(key) || Boolean(inactiveKeys?.has?.(key))} />
            })}
          </div>
        )}
      </Container>
    </section>
  )
}
