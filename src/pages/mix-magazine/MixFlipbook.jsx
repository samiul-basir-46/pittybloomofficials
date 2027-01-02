import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import { PageFlip } from 'page-flip'
import PageArtwork from './PageArtwork'

const MAX_PAGE_WIDTH = 480

/**
 * Builds a real DOM page element for PageFlip.loadFromHTML().
 * Rendering genuine <img> elements avoids cross-origin canvas taint/CORS failures
 * (which previously produced blank white pages on localhost and Cloudflare R2 images),
 * opens instantaneously without re-encoding canvases, and splits 1-image wide Connected
 * 2-Page Spreads seamlessly across left & right facing pages.
 */
function createFlipbookPageNode(entry, pageNumber, totalPages) {
  const page = entry?.page || {}
  const palette = page.palette || { bg: '#FFFDFD', ink: '#2A1A1C', muted: '#7A5B60', border: '#EADCE0' }
  const isCover = pageNumber === 1 || pageNumber === totalPages

  const wrapper = document.createElement('div')
  wrapper.dataset.density = isCover ? 'hard' : 'soft'
  wrapper.style.position = 'relative'
  wrapper.style.width = '100%'
  wrapper.style.height = '100%'
  wrapper.style.overflow = 'hidden'
  wrapper.style.backgroundColor = palette.bg || '#FFFDFD'
  wrapper.style.userSelect = 'none'

  if (page.image) {
    const img = document.createElement('img')
    img.src = page.image
    img.alt = page.title || `Page ${pageNumber}`
    img.draggable = false
    img.decoding = 'async'
    img.style.position = 'absolute'
    img.style.height = '100%'
    img.style.maxWidth = 'none'
    img.style.objectFit = 'cover'
    img.style.pointerEvents = 'none'

    if (page.imageCropSide === 'left') {
      img.style.top = '0'
      img.style.left = '0'
      img.style.width = '200%'
      img.style.objectPosition = 'left center'
    } else if (page.imageCropSide === 'right') {
      img.style.top = '0'
      img.style.right = '0'
      img.style.width = '200%'
      img.style.objectPosition = 'right center'
    } else {
      img.style.inset = '0'
      img.style.width = '100%'
      img.style.objectPosition = 'center center'
    }
    wrapper.appendChild(img)
  } else {
    const placeholder = document.createElement('div')
    placeholder.style.position = 'absolute'
    placeholder.style.inset = '4%'
    placeholder.style.border = `1px solid ${palette.border || '#EADCE0'}`
    placeholder.style.display = 'flex'
    placeholder.style.flexDirection = 'column'
    placeholder.style.alignItems = 'center'
    placeholder.style.justifyContent = 'center'
    placeholder.style.padding = '16px'
    placeholder.style.textAlign = 'center'
    placeholder.style.color = palette.ink || '#2A1A1C'
    placeholder.innerHTML = `<div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;opacity:0.6;">Page ${pageNumber}</div><div style="margin-top:8px;font-family:Georgia,serif;font-size:18px;font-weight:600;">${String(page.title || '').replace(/</g, '&lt;')}</div>`
    wrapper.appendChild(placeholder)
  }

  // Subtle realistic book-gutter shadow on facing inside pages
  if (!isCover) {
    const gutter = document.createElement('span')
    gutter.setAttribute('aria-hidden', 'true')
    gutter.style.position = 'absolute'
    gutter.style.top = '0'
    gutter.style.bottom = '0'
    gutter.style.width = '18px'
    gutter.style.pointerEvents = 'none'
    if (pageNumber % 2 === 0) {
      gutter.style.right = '0'
      gutter.style.background = 'linear-gradient(to left, rgba(0,0,0,0.14), rgba(0,0,0,0.03) 45%, transparent)'
    } else {
      gutter.style.left = '0'
      gutter.style.background = 'linear-gradient(to right, rgba(0,0,0,0.14), rgba(0,0,0,0.03) 45%, transparent)'
    }
    wrapper.appendChild(gutter)
  }

  return wrapper
}

export default function MixFlipbook({ pages = [], copy }) {
  const hostRef = useRef(null)
  const flipRef = useRef(null)
  const [status, setStatus] = useState('loading')
  const [pageIndex, setPageIndex] = useState(0)
  const [fallbackIndex, setFallbackIndex] = useState(0)
  const pageCount = pages.length
  const lastPage = Math.max(0, pageCount - 1)

  useEffect(() => {
    let cancelled = false
    let instance = null
    const mount = hostRef.current
    if (!mount || !pageCount) return undefined

    setStatus('loading')
    setPageIndex(0)

    const holder = document.createElement('div')
    holder.style.width = '100%'
    holder.style.margin = '0 auto'
    const element = document.createElement('div')
    element.style.touchAction = 'pan-y'
    element.style.webkitTapHighlightColor = 'transparent'
    holder.appendChild(element)
    mount.appendChild(holder)

    try {
      const ratio = 1 / 1.4142
      const pageNodes = pages.map((entry, idx) => createFlipbookPageNode(entry, idx + 1, pageCount))
      instance = new PageFlip(element, {
        width: MAX_PAGE_WIDTH,
        height: Math.round(MAX_PAGE_WIDTH / ratio),
        size: 'stretch',
        minWidth: 120,
        maxWidth: MAX_PAGE_WIDTH,
        minHeight: Math.round(145 / ratio),
        maxHeight: Math.round(MAX_PAGE_WIDTH / ratio),
        showCover: true,
        usePortrait: false,
        flippingTime: 780,
        maxShadowOpacity: 0.45,
        mobileScrollSupport: true,
        drawShadow: true,
        startPage: 0,
      })

      if (typeof instance.loadFromHTML === 'function') {
        instance.loadFromHTML(pageNodes)
      } else if (typeof instance.loadFromImages === 'function') {
        instance.loadFromImages(pages.map((entry) => entry?.page?.image || ''))
      }

      instance.on('flip', ({ data }) => {
        if (!cancelled) setPageIndex(data)
      })
      flipRef.current = instance
      setStatus('ready')
    } catch {
      if (!cancelled) setStatus('fallback')
    }

    return () => {
      cancelled = true
      flipRef.current = null
      try {
        const render = instance?.getRender?.()
        if (render) render.drawFrame = () => {}
        instance?.destroy()
      } catch {
        // Ignore teardown errors on rapid unmount.
      }
      holder.remove()
    }
  }, [pages, pageCount])

  const arrow =
    'grid size-9 place-items-center rounded-full border border-brand/50 bg-white text-brand transition hover:bg-cream disabled:opacity-30 sm:size-10'

  if (status === 'fallback') {
    const current = pages[fallbackIndex]
    return (
      <div className="flex flex-col items-center">
        <div className="w-full max-w-[320px] overflow-hidden rounded-xl border border-sand shadow-md">
          <PageArtwork
            page={current?.page}
            photos={{}}
            texts={current?.texts || {}}
          />
        </div>
        <div className="mt-4 flex items-center gap-4 text-xs font-medium text-ink/65">
          <button
            type="button"
            disabled={fallbackIndex <= 0}
            onClick={() => setFallbackIndex((i) => Math.max(0, i - 1))}
            aria-label={copy.previousPages}
            className={arrow}
          >
            <ChevronLeft size={18} />
          </button>
          <span>
            {fallbackIndex === 0
              ? copy.frontCover
              : fallbackIndex === lastPage
                ? copy.backCover
                : copy.pageN(fallbackIndex + 1)}{' '}
            · {pageCount}
          </span>
          <button
            type="button"
            disabled={fallbackIndex >= lastPage}
            onClick={() => setFallbackIndex((i) => Math.min(lastPage, i + 1))}
            aria-label={copy.nextPages}
            className={arrow}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    )
  }

  const ready = status === 'ready'
  const statusLabel =
    pageIndex === 0
      ? copy.frontCover
      : pageIndex >= lastPage
        ? copy.backCover
        : copy.spreadLabel(pageIndex + 1, Math.min(pageIndex + 2, pageCount))

  return (
    <div className="flex min-w-0 flex-col items-center">
      <div className="relative w-full overflow-hidden rounded-2xl bg-[#FBF7F7] px-1 py-3 sm:rounded-none sm:bg-transparent sm:px-0 sm:py-0">
        <div
          ref={hostRef}
          role="img"
          aria-label="Custom Magazine flipbook preview"
          className="mx-auto min-h-[260px] w-full max-w-[1040px] sm:min-h-[340px]"
        />
        {!ready && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#FBF7F7]/92 p-6 text-xs font-medium text-ink/65 backdrop-blur-xs">
            <div className="grid w-full max-w-[340px] grid-cols-2 gap-2">
              <span aria-hidden="true" className="shimmer-surface aspect-[1/1.4142] w-full rounded-xl" />
              <span aria-hidden="true" className="shimmer-surface aspect-[1/1.4142] w-full rounded-xl" />
            </div>
            <span className="inline-flex items-center gap-1.5 text-brand">
              <Loader2 size={15} className="animate-spin" />
              Rendering preview…
            </span>
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center gap-3 text-xs text-ink/60 sm:mt-5 sm:gap-5 sm:uppercase sm:tracking-widest">
        <button
          type="button"
          onClick={() => flipRef.current?.flipPrev()}
          disabled={!ready || pageIndex <= 0}
          aria-label={copy.previousPages}
          className={arrow}
        >
          <ChevronLeft size={18} />
        </button>
        <span aria-live="polite" className="min-w-28 text-center font-medium">
          {statusLabel} · {pageCount}
        </span>
        <button
          type="button"
          onClick={() => flipRef.current?.flipNext()}
          disabled={!ready || pageIndex >= lastPage}
          aria-label={copy.nextPages}
          className={arrow}
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  )
}
