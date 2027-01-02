import { Link } from 'react-router-dom'
import Container from '../../shared/ui/Container'
import SmartImage from '../../shared/ui/SmartImage'
import { StockOutBadge, StockOutBanner } from '../../shared/ui/StockOutNotice'
import useAsync from '../../shared/hooks/useAsync'
import useProductStock from '../../shared/hooks/useProductStock'
import { isItemInactive } from '../../shared/utils/productStock'
import { getSongBooks } from '../../shared/services/contentService'
import ProductGrid from '../../shared/ui/ProductGrid'
import { ProductGridSkeleton } from '../../shared/ui/Skeletons'

function SongBookCard({ book, stockOut }) {
  return (
    <Link to={`/song-books/${book.id}`} data-motion-item className="group mx-auto block w-full max-w-[280px] text-center transition-transform duration-300 hover:-translate-y-1">
      <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-sand">
        <SmartImage src={book.image} alt={book.title} className={`transition-transform duration-500 group-hover:scale-105 ${stockOut ? 'opacity-70 grayscale-[35%]' : ''}`} />
        {stockOut ? (
          <StockOutBadge className="absolute left-2.5 top-2.5" />
        ) : book.badge && <span className="absolute left-1/2 top-5 -translate-x-1/2 whitespace-nowrap rounded-full bg-heart px-4 py-1.5 text-sm font-bold uppercase text-white">{book.badge}</span>}
      </div>
      <h2 className="mt-3 text-base font-semibold leading-snug">{book.title}</h2>
    </Link>
  )
}

export default function SongBookPage() {
  const { data = [], loading, error, reload } = useAsync(getSongBooks)
  const { isStockOut, noteFor } = useProductStock()
  const stockOut = isStockOut('songBooks')

  return (
    <div className="bg-cream py-12 sm:py-16">
      <Container>
        <h1 className="mb-12 text-center font-serif text-4xl sm:text-5xl">Song Books</h1>
        {stockOut && <StockOutBanner title="Song Books are currently Out of Stock" note={noteFor('songBooks')} className="mx-auto mb-8 max-w-2xl" />}
        {loading ? (
          <ProductGridSkeleton count={6} showPrice={false} />
        ) : error ? (
          <div className="py-20 text-center text-ink/60">
            <p>Song Books could not be loaded.</p>
            <button type="button" onClick={reload} className="mt-2 text-brand underline">Try again</button>
          </div>
        ) : data.length === 0 ? (
          <p className="py-20 text-center text-ink/60">There are no Song Books available right now.</p>
        ) : (
          <ProductGrid items={data} renderItem={(book) => <SongBookCard book={book} stockOut={stockOut || isItemInactive(book)} />} />
        )}
      </Container>
    </div>
  )
}
