import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import { PageFlip } from 'page-flip'
import { isIOS } from '../../shared/services/firebaseClient'
import PageArtwork, { renderMixPageToDataUrl } from './PageArtwork'

const MAX_PAGE_WIDTH = 460
const renderScale = () => Math.min(Math.max(window.devicePixelRatio || 1, 2), isIOS ? 2 : 3)

export default function MixFlipbook({ slots, pageById, photosBySlot, textsBySlot, copy }) {
  const hostRef = useRef(null)
  const flipRef = useRef(null)
  const [status, setStatus] = useState('loading')
  const [pageIndex, setPageIndex] = useState(0)
  const [fallbackIndex, setFallbackIndex] = useState(0)
  const pageCount = slots.length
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

    Promise.all(
      slots.map((slot) =>
        renderMixPageToDataUrl(
          pageById[slot.templateId],
          photosBySlot[slot.uid] || {},
          textsBySlot[slot.uid] || {},
        ),
      ),
    )
      .then((urls) => {
        if (cancelled) return
        if (!urls.length || urls.some((u) => !u)) {
          setStatus('fallback')
          return
        }
        const ratio = 1 / 1.4142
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
        instance.loadFromImages(urls)
        try {
          const ui = instance.getUI()
          if (ui) {
            const resizeCanvas = ui.resizeCanvas.bind(ui)
            ui.resizeCanvas = () => {
              resizeCanvas()
              const canvas = ui.getCanvas()
              const bounds = canvas.getBoundingClientRect()
              const dpr = renderScale()
              canvas.width = Math.max(1, Math.round(bounds.width * dpr))
              canvas.height = Math.max(1, Math.round(bounds.height * dpr))
              const ctx = canvas.getContext('2d')
              ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
              if (ctx) ctx.imageSmoothingQuality = 'high'
            }
            ui.resizeCanvas()
            instance.update?.()
          }
        } catch {
          // Use default PageFlip canvas sizing if HiDPI override is unsupported.
        }
        instance.on('flip', ({ data }) => {
          setPageIndex(data)
        })
        flipRef.current = instance
        setStatus('ready')
      })
      .catch(() => {
        if (!cancelled) setStatus('fallback')
      })

    return () => {
      cancelled = true
      flipRef.current = null
      try {
        const render = instance?.getRender?.()
        if (render) render.drawFrame = () => {}
        const canvas = instance?.getUI?.()?.getCanvas?.()
        if (canvas) {
          canvas.width = 0
          canvas.height = 0
        }
        instance?.destroy()
      } catch {
        // Ignore teardown errors on rapid unmount.
      }
      holder.remove()
    }
  }, [slots, pageById, photosBySlot, textsBySlot, pageCount])

  if (status === 'fallback') {
    const current = slots[fallbackIndex]
    const page = current ? pageById[current.templateId] : null
    return (
      <div className="flex flex-col items-center">
        <div className="w-full max-w-[320px] overflow-hidden rounded-xl border border-sand shadow-md">
          <PageArtwork
            page={page}
            photos={photosBySlot[current?.uid] || {}}
            texts={textsBySlot[current?.uid] || {}}
          />
        </div>
        <div className="mt-4 flex items-center gap-4 text-xs font-medium text-ink/65">
          <button
            type="button"
            disabled={fallbackIndex <= 0}
            onClick={() => setFallbackIndex((i) => Math.max(0, i - 1))}
            aria-label={copy.previousPages}
            className="grid size-9 place-items-center rounded-full border border-brand/40 bg-white text-brand transition hover:bg-cream disabled:opacity-35"
          >
            <ChevronLeft size={18} />
          </button>
          <span>{fallbackIndex === 0 ? copy.frontCover : fallbackIndex === lastPage ? copy.backCover : copy.pageN(fallbackIndex + 1)} · {pageCount}</span>
          <button
            type="button"
            disabled={fallbackIndex >= lastPage}
            onClick={() => setFallbackIndex((i) => Math.min(lastPage, i + 1))}
            aria-label={copy.nextPages}
            className="grid size-9 place-items-center rounded-full border border-brand/40 bg-white text-brand transition hover:bg-cream disabled:opacity-35"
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
      <div className="relative w-full overflow-hidden rounded-2xl border border-sand bg-white px-2 py-4 shadow-sm sm:px-6 sm:py-6">
        <div
          ref={hostRef}
          role="img"
          aria-label="Mix Magazine flipbook preview"
          className="mx-auto min-h-[250px] w-full max-w-[900px] sm:min-h-[340px]"
        />
        {!ready && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-cream/90 text-xs font-medium text-ink/60">
            <Loader2 size={22} className="animate-spin text-brand" />
            <span>Rendering preview…</span>
          </div>
        )}
      </div>

      <div className="mt-4 flex items-center gap-4 text-xs font-medium text-ink/65 sm:text-sm">
        <button
          type="button"
          onClick={() => flipRef.current?.flipPrev()}
          disabled={!ready || pageIndex <= 0}
          aria-label={copy.previousPages}
          className="grid size-10 place-items-center rounded-full border border-brand/40 bg-white text-brand shadow-xs transition hover:bg-cream disabled:opacity-35"
        >
          <ChevronLeft size={18} />
        </button>
        <span aria-live="polite" className="min-w-28 text-center">
          {statusLabel} · {pageCount}
        </span>
        <button
          type="button"
          onClick={() => flipRef.current?.flipNext()}
          disabled={!ready || pageIndex >= lastPage}
          aria-label={copy.nextPages}
          className="grid size-10 place-items-center rounded-full border border-brand/40 bg-white text-brand shadow-xs transition hover:bg-cream disabled:opacity-35"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  )
}
