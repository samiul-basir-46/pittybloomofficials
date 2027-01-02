import { memo } from 'react'

// Renders an A4 portrait (0.7071) magazine template page for cards, picker tiles, and previews.
const PageArtwork = memo(function PageArtwork({ page }) {
  if (!page) return null
  const { palette, image, imageCropSide, magazineName, role, connectedSide } = page
  const bg = palette?.bg || '#FFFDFD'
  const ink = palette?.ink || '#2A1A1C'
  const border = palette?.border || '#EADCE0'
  const accent = palette?.accent || '#512E30'
  const muted = palette?.muted || '#7A5B60'

  return (
    <div
      className="relative aspect-[1/1.4142] w-full select-none overflow-hidden"
      style={{ backgroundColor: bg, color: ink }}
    >
      {image ? (
        <img
          src={image}
          alt={page.title}
          loading="lazy"
          decoding="async"
          className={
            imageCropSide === 'left'
              ? 'absolute inset-y-0 left-0 h-full w-[200%] max-w-none object-cover object-left'
              : imageCropSide === 'right'
                ? 'absolute inset-y-0 right-0 h-full w-[200%] max-w-none object-cover object-right'
                : 'absolute inset-0 size-full object-cover'
          }
        />
      ) : (
        <>
          <div
            className={`pointer-events-none absolute top-[3.5%] bottom-[3.5%] rounded-[2px] border ${
              connectedSide === 'left'
                ? 'left-[3.5%] right-0 rounded-r-none border-r-0'
                : connectedSide === 'right'
                  ? 'left-0 right-[3.5%] rounded-l-none border-l-0'
                  : 'inset-[3.5%]'
            }`}
            style={{ borderColor: border }}
          />
          {connectedSide && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-[4.5%] h-[2px] opacity-35"
              style={{ backgroundColor: accent }}
            />
          )}
          {role === 'front' && (
            <div
              className="pointer-events-none absolute inset-x-[9%] top-[4.5%] flex items-center justify-between text-[6px] font-semibold uppercase tracking-[0.18em] sm:text-[7px]"
              style={{ color: muted }}
            >
              <span>PITTYBLOOM</span>
              <span>{magazineName}</span>
            </div>
          )}
        </>
      )}

      {connectedSide === 'left' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-10 w-3 bg-gradient-to-l from-black/14 via-black/4 to-transparent"
        />
      )}
      {connectedSide === 'right' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 z-10 w-3 bg-gradient-to-r from-black/14 via-black/4 to-transparent"
        />
      )}
    </div>
  )
})

export default PageArtwork

// Seamless 2-page facing spread preview (Left + Right connected seamlessly at the center fold).
export const SpreadArtwork = memo(function SpreadArtwork({ spread }) {
  if (!spread?.leftPage || !spread?.rightPage) return null
  return (
    <div className="relative grid w-full grid-cols-2 overflow-hidden">
      <PageArtwork page={spread.leftPage} />
      <PageArtwork page={spread.rightPage} />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-px -translate-x-1/2 bg-black/15"
      />
    </div>
  )
})
