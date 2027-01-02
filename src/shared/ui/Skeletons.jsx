import Container from './Container'

export function ShimmerBox({ className = '', dark = false }) {
  return (
    <span
      aria-hidden="true"
      data-shimmer="true"
      className={`block ${dark ? 'shimmer-surface-brand' : 'shimmer-surface'} ${className}`}
    />
  )
}

export function BestSellingSkeleton({ count = 3 }) {
  return (
    <div
      role="status"
      aria-label="Loading best selling products"
      className="mx-auto flex max-w-[1040px] flex-wrap justify-center gap-3 sm:gap-10"
    >
      <span className="sr-only">Loading best selling products…</span>
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="flex w-[calc((100%_-_1.5rem)/3)] flex-col rounded-lg bg-linear-to-b from-white/95 to-sand/95 p-2 shadow-lg sm:w-[320px] sm:rounded-xl sm:p-5 sm:shadow-xl"
        >
          <ShimmerBox className="aspect-[4/5] w-full rounded-md sm:rounded-lg" />
          <div className="flex justify-center px-1 py-3 sm:py-6">
            <ShimmerBox className="h-3.5 w-3/4 rounded-full sm:h-5 sm:w-2/3" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function MoreProductsSkeleton({ count = 6 }) {
  return (
    <div
      role="status"
      aria-label="Loading products"
      className="mx-auto mt-14 flex max-w-[1400px] flex-wrap justify-center gap-x-5 gap-y-10 lg:gap-x-10 lg:gap-y-14"
    >
      <span className="sr-only">Loading products…</span>
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="w-[calc((100%_-_1.25rem)/2)] lg:w-[calc((100%_-_7.5rem)/4)]"
        >
          <ShimmerBox className="aspect-square w-full rounded-xl" />
          <div className="mt-4 flex justify-center">
            <ShimmerBox className="h-4 w-2/3 rounded-full sm:h-5" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function ProductGridSkeleton({ count = 6, showPrice = true, showFilters = false }) {
  return (
    <div role="status" aria-label="Loading products">
      <span className="sr-only">Loading…</span>
      {showFilters && (
        <div className="-mt-6 mb-10 flex justify-center gap-2 overflow-hidden">
          {['w-16', 'w-24', 'w-20', 'w-28', 'w-20'].map((widthClass, index) => (
            <ShimmerBox
              key={index}
              className={`h-9 shrink-0 rounded-full sm:h-10 ${widthClass}`}
            />
          ))}
        </div>
      )}
      <div className="mx-auto grid min-w-0 max-w-[1100px] grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 lg:gap-x-8 lg:gap-y-14">
        {Array.from({ length: count }).map((_, index) => (
          <div key={index} className="mx-auto w-full max-w-[280px]">
            <ShimmerBox className="aspect-[4/5] w-full rounded-xl" />
            <div className="mt-3 flex flex-col items-center gap-2">
              <ShimmerBox className="h-4 w-3/4 rounded-full" />
              {showPrice && <ShimmerBox className="h-3.5 w-1/3 rounded-full" />}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function ProductDetailSkeleton({ variant = 'standard', label = 'Loading product' }) {
  const isBook = variant === 'magazine'
  const isCard = variant === 'card'
  const isSquare = variant === 'square'

  return (
    <Container className="pb-20 pt-4">
      <div role="status" aria-label={label}>
        <span className="sr-only">{label}…</span>
        <div
          className={`mt-4 grid min-w-0 grid-cols-1 gap-6 sm:mt-8 sm:gap-10 ${
            isBook
              ? 'lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-14'
              : isCard
                ? 'lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:items-center lg:gap-14'
                : 'lg:grid-cols-2 lg:gap-16'
          }`}
        >
          <div className={`mx-auto w-full min-w-0 ${isCard ? 'max-w-[300px] sm:max-w-[360px] lg:max-w-[420px]' : isSquare ? 'max-w-xl' : 'max-w-[240px] sm:max-w-md'}`}>
            <ShimmerBox className={`w-full rounded-2xl ${isSquare ? 'aspect-square' : 'aspect-[4/5]'}`} />
            {isCard && (
              <div className="mt-3 flex gap-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <ShimmerBox key={index} className="aspect-[4/5] w-11 rounded-lg sm:w-12" />
                ))}
              </div>
            )}
          </div>

          <div className={`mx-auto w-full min-w-0 max-w-xl self-center ${isBook ? 'text-center' : ''}`}>
            <ShimmerBox className={`h-3.5 w-24 rounded-full ${isBook ? 'mx-auto' : ''}`} />
            <ShimmerBox className={`mt-3 h-9 w-3/4 rounded-xl sm:h-11 ${isBook ? 'mx-auto' : ''}`} />
            <ShimmerBox className={`mt-4 h-7 w-28 rounded-lg ${isBook ? 'mx-auto' : ''}`} />

            <div className="mt-6 space-y-2.5">
              <ShimmerBox className={`h-3.5 w-full rounded-full ${isBook ? 'mx-auto max-w-md' : ''}`} />
              <ShimmerBox className={`h-3.5 w-5/6 rounded-full ${isBook ? 'mx-auto max-w-sm' : ''}`} />
              <ShimmerBox className={`h-3.5 w-2/3 rounded-full ${isBook ? 'mx-auto max-w-xs' : ''}`} />
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {Array.from({ length: isCard ? 2 : 3 }).map((_, index) => (
                <ShimmerBox key={index} className="h-20 rounded-xl" />
              ))}
            </div>

            <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4">
              <ShimmerBox className="h-12 rounded-xl sm:h-14" />
              <ShimmerBox className="h-12 rounded-xl sm:h-14" />
            </div>
          </div>
        </div>
      </div>
    </Container>
  )
}

export function OrderFormSkeleton() {
  return (
    <Container className="pb-16 pt-4 sm:pt-8">
      <div role="status" aria-label="Loading your order options" className="mx-auto max-w-6xl space-y-5">
        <span className="sr-only">Loading your order options…</span>
        <div className="flex flex-col items-center gap-2">
          <ShimmerBox className="h-5 w-16 rounded-full" />
          <ShimmerBox className="h-8 w-44 rounded-xl sm:h-10 sm:w-56" />
        </div>

        <div className="grid grid-cols-5 gap-1.5 rounded-2xl border border-sand bg-white p-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <ShimmerBox key={index} className="h-10 rounded-xl sm:h-11" />
          ))}
        </div>

        <div className="rounded-3xl border border-sand bg-white p-4 shadow-sm sm:p-5">
          <div className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[176px_minmax(0,1fr)]">
            <ShimmerBox className="size-24 rounded-xl sm:h-32 sm:w-44 sm:rounded-2xl" />
            <div className="space-y-2.5">
              <ShimmerBox className="h-4 w-24 rounded-full" />
              <ShimmerBox className="h-7 w-40 rounded-lg sm:h-8 sm:w-52" />
              <ShimmerBox className="h-4 w-36 rounded-full" />
              <div className="flex gap-2 pt-1">
                <ShimmerBox className="h-11 flex-1 rounded-xl sm:w-44 sm:flex-none" />
                <ShimmerBox className="h-11 w-20 rounded-xl" />
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-sand bg-white p-4 shadow-sm sm:p-6">
          <ShimmerBox className="mb-4 h-6 w-36 rounded-lg" />
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="overflow-hidden rounded-2xl border border-sand bg-white">
                <ShimmerBox className="h-24 w-full sm:h-36" />
                <div className="space-y-2 p-3">
                  <ShimmerBox className="h-4 w-3/4 rounded-full" />
                  <ShimmerBox className="h-3 w-1/2 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Container>
  )
}

export function FaqSkeleton({ count = 5 }) {
  return (
    <div role="status" aria-label="Loading frequently asked questions" className="divide-y divide-sand">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="space-y-2.5 py-5">
          <ShimmerBox className="h-5 w-3/4 rounded-full" />
          <ShimmerBox className="h-3.5 w-1/2 rounded-full" />
        </div>
      ))}
    </div>
  )
}

export function RoutePageSkeleton() {
  return (
    <div role="status" aria-label="Loading page" className="min-h-screen bg-cream/60 py-14">
      <span className="sr-only">Loading…</span>
      <Container>
        <div className="mx-auto max-w-4xl space-y-6">
          <ShimmerBox className="mx-auto h-9 w-56 rounded-xl" />
          <ShimmerBox className="mx-auto h-4 w-72 rounded-full" />
          <div className="grid grid-cols-2 gap-4 pt-4 sm:grid-cols-3 sm:gap-6">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="space-y-3">
                <ShimmerBox className="aspect-[4/5] w-full rounded-xl" />
                <ShimmerBox className="mx-auto h-4 w-2/3 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </Container>
    </div>
  )
}
