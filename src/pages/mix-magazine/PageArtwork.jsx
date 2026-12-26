import { memo } from 'react'
import { AlertTriangle, Camera } from 'lucide-react'

// Renders an A4 portrait (0.7071) magazine template page in thumbnail, picker, or interactive editor mode.
// When `page.image` is later provided with real artwork, it renders automatically behind/over the slots.
const PageArtwork = memo(function PageArtwork({
  page,
  photos = {},
  texts = {},
  interactive = false,
  selectedPhotoSlotId = '',
  movingFrom = null,
  slotKey = '',
  onPhotoSlotClick,
  tapHint = 'Tap to add',
  lowResLabel = 'Low res',
  compact = false,
}) {
  if (!page) return null
  const { palette, photoSlots = [], textSlots = [], layoutKind, image, magazineName, role } = page
  const isFullBleed = layoutKind === 'front-full'
  const isPolaroid = layoutKind === 'inner-polaroid-2'

  return (
    <div
      className="relative aspect-[1/1.4142] w-full select-none overflow-hidden"
      style={{ backgroundColor: palette.bg, color: palette.ink }}
    >
      {image ? (
        <img src={image} alt={page.title} loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
      ) : (
        <>
          {/* Subtle editorial frame / background accents */}
          {!isFullBleed && (
            <div
              className="pointer-events-none absolute inset-[3.5%] rounded-[2px] border"
              style={{ borderColor: palette.border }}
            />
          )}
          {role === 'front' && !isFullBleed && (
            <div
              className="pointer-events-none absolute inset-x-[9%] top-[4.5%] flex items-center justify-between text-[6px] font-semibold uppercase tracking-[0.18em] sm:text-[7px]"
              style={{ color: palette.muted }}
            >
              <span>PITTYBLOOM</span>
              <span>{magazineName}</span>
            </div>
          )}
          {layoutKind === 'inner-text-only' && (
            <div
              className="pointer-events-none absolute inset-[9%] rounded-sm border border-dashed"
              style={{ borderColor: palette.border, backgroundColor: `${palette.surface}80` }}
            />
          )}
          {layoutKind === 'back-quote' && (
            <div
              className="pointer-events-none absolute inset-[8%] rounded-sm"
              style={{ backgroundColor: palette.surface }}
            />
          )}
        </>
      )}

      {/* Photo slots positioned by percentage coordinates */}
      {photoSlots.map((slot) => {
        const photo = photos[slot.id]
        const isSelected = interactive && selectedPhotoSlotId === slot.id
        const isMovingSource = interactive && movingFrom?.slotKey === slotKey && movingFrom?.photoSlotId === slot.id
        const isMoveTarget = interactive && Boolean(movingFrom) && !isMovingSource

        const frameStyle = {
          left: `${slot.x}%`,
          top: `${slot.y}%`,
          width: `${slot.w}%`,
          height: `${slot.h}%`,
          borderRadius: `${slot.radius ?? 2}%`,
        }

        const inner = (
          <div
            className={`relative size-full overflow-hidden transition ${
              photo
                ? ''
                : isMoveTarget
                  ? 'border-2 border-dashed border-brand bg-cream'
                  : 'border border-dashed'
            } ${isPolaroid ? 'bg-white p-[5%] pb-[13%] shadow-sm' : ''} ${
              isSelected ? 'ring-2 ring-brand ring-offset-1' : ''
            } ${isMovingSource ? 'opacity-65 ring-2 ring-amber-500' : ''}`}
            style={{
              borderRadius: `${slot.radius ?? 2}%`,
              borderColor: photo ? 'transparent' : isMoveTarget ? '#512e30' : `${palette.accent}66`,
              backgroundColor: photo ? palette.surface : isPolaroid ? '#FFFFFF' : `${palette.surface}CC`,
            }}
          >
            {photo ? (
              <img
                src={photo.url}
                alt={slot.label || 'Uploaded photo'}
                className="size-full object-cover"
              />
            ) : (
              <div className="flex size-full flex-col items-center justify-center gap-1 p-1 text-center" style={{ color: palette.accent }}>
                <Camera size={compact ? 11 : interactive ? 18 : 13} strokeWidth={1.8} className="opacity-75" />
                {interactive && (
                  <span className="line-clamp-1 text-[9px] font-semibold leading-tight sm:text-[10px]">
                    {isMoveTarget ? 'Drop here' : tapHint}
                  </span>
                )}
              </div>
            )}

            {interactive && photo?.lowRes && (
              <span
                title={lowResLabel}
                className="absolute left-1 top-1 inline-flex items-center gap-0.5 rounded bg-amber-500/95 px-1 py-0.5 text-[8px] font-bold text-white shadow-sm sm:text-[9px]"
              >
                <AlertTriangle size={9} /> {lowResLabel}
              </span>
            )}
          </div>
        )

        if (!interactive) {
          return (
            <div key={slot.id} className="pointer-events-none absolute" style={frameStyle}>
              {inner}
            </div>
          )
        }

        return (
          <button
            key={slot.id}
            type="button"
            aria-label={`${slot.label || 'Photo slot'} ${photo ? '(filled)' : '(empty)'}`}
            onClick={() => onPhotoSlotClick?.(slot.id)}
            className="absolute cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            style={frameStyle}
          >
            {inner}
          </button>
        )
      })}

      {/* Text slots positioned over the page */}
      {textSlots.map((slot) => {
        const value = (texts[slot.id] || '').trim() || slot.placeholder
        const isLight = slot.style === 'display-light' || slot.style === 'caption-light'
        const sizeClass = compact
          ? slot.style === 'display' || slot.style === 'display-light'
            ? 'text-[7px] font-serif font-bold tracking-[0.12em] uppercase'
            : slot.style === 'heading'
              ? 'text-[6px] font-serif font-semibold'
              : slot.style === 'letter'
                ? 'text-[4.5px] leading-[1.35] line-clamp-5'
                : 'text-[4.5px] leading-tight line-clamp-2'
          : slot.style === 'display' || slot.style === 'display-light'
            ? 'text-[14px] sm:text-[18px] font-serif font-bold tracking-[0.12em] uppercase'
            : slot.style === 'heading'
              ? 'text-[11px] sm:text-[14px] font-serif font-semibold'
              : slot.style === 'subtitle'
                ? 'text-[9px] sm:text-[11px] font-medium tracking-wide'
                : slot.style === 'eyebrow'
                  ? 'text-[8px] sm:text-[9px] font-semibold uppercase tracking-[0.2em]'
                  : slot.style === 'letter'
                    ? 'text-[8.5px] sm:text-[10.5px] leading-relaxed whitespace-pre-line line-clamp-7'
                    : 'text-[8px] sm:text-[10px] leading-snug line-clamp-2'

        return (
          <div
            key={slot.id}
            className={`pointer-events-none absolute overflow-hidden ${sizeClass}`}
            style={{
              left: `${slot.x}%`,
              top: `${slot.y}%`,
              width: `${slot.w}%`,
              textAlign: slot.align || 'center',
              color: isLight ? '#FFFFFF' : slot.style === 'eyebrow' || slot.style === 'caption' || slot.style === 'body' ? palette.muted : palette.ink,
              textShadow: isLight ? '0 1px 6px rgba(0,0,0,0.55)' : 'none',
            }}
          >
            {value}
          </div>
        )
      })}
    </div>
  )
})

export default PageArtwork

// --- Offscreen HiDPI Canvas Renderer for Interactive 3D PageFlip Preview ---

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

function drawCoverImage(ctx, img, x, y, w, h, radiusPx = 0) {
  ctx.save()
  ctx.beginPath()
  if (radiusPx > 0 && typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, radiusPx)
  } else {
    ctx.rect(x, y, w, h)
  }
  ctx.clip()

  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight)
  const boxRatio = w / Math.max(1, h)
  let drawW = w
  let drawH = h
  let offsetX = x
  let offsetY = y

  if (imgRatio > boxRatio) {
    drawH = h
    drawW = h * imgRatio
    offsetX = x - (drawW - w) / 2
  } else {
    drawW = w
    drawH = w / imgRatio
    offsetY = y - (drawH - h) / 2
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH)
  ctx.restore()
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, align, maxLines = 8) {
  const paragraphs = String(text || '').split('\n')
  const lines = []
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean)
    if (!words.length) {
      lines.push('')
      continue
    }
    let current = words[0]
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate
      } else {
        lines.push(current)
        current = words[i]
      }
    }
    lines.push(current)
  }

  const clipped = lines.slice(0, maxLines)
  ctx.textAlign = align === 'left' ? 'left' : align === 'right' ? 'right' : 'center'
  const anchorX = align === 'left' ? x : align === 'right' ? x + maxWidth : x + maxWidth / 2
  clipped.forEach((line, index) => {
    ctx.fillText(line, anchorX, y + index * lineHeight, maxWidth)
  })
}

export async function renderMixPageToDataUrl(page, photos = {}, texts = {}) {
  const W = 680
  const H = 962
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx || !page) return ''

  const { palette, photoSlots = [], textSlots = [], layoutKind, image, magazineName, role } = page
  const isFullBleed = layoutKind === 'front-full'
  const isPolaroid = layoutKind === 'inner-polaroid-2'

  ctx.fillStyle = palette.bg
  ctx.fillRect(0, 0, W, H)

  if (image) {
    try {
      const bgImg = await loadImage(image)
      drawCoverImage(ctx, bgImg, 0, 0, W, H, 0)
    } catch {
      // Fall back to editorial vector background if artwork fails to load.
    }
  } else {
    if (!isFullBleed) {
      ctx.strokeStyle = palette.border
      ctx.lineWidth = 2
      ctx.strokeRect(W * 0.035, H * 0.035, W * 0.93, H * 0.93)
    }
    if (role === 'front' && !isFullBleed) {
      ctx.fillStyle = palette.muted
      ctx.font = '600 13px Inter, sans-serif'
      ctx.textAlign = 'left'
      ctx.fillText('PITTYBLOOM', W * 0.09, H * 0.068)
      ctx.textAlign = 'right'
      ctx.fillText(magazineName.toUpperCase(), W * 0.91, H * 0.068)
    }
    if (layoutKind === 'inner-text-only') {
      ctx.fillStyle = `${palette.surface}99`
      ctx.fillRect(W * 0.09, H * 0.09, W * 0.82, H * 0.82)
      ctx.strokeStyle = palette.border
      ctx.setLineDash([6, 6])
      ctx.strokeRect(W * 0.09, H * 0.09, W * 0.82, H * 0.82)
      ctx.setLineDash([])
    }
    if (layoutKind === 'back-quote') {
      ctx.fillStyle = palette.surface
      ctx.fillRect(W * 0.08, H * 0.08, W * 0.84, H * 0.84)
    }
  }

  for (const slot of photoSlots) {
    const x = (slot.x / 100) * W
    const y = (slot.y / 100) * H
    const w = (slot.w / 100) * W
    const h = (slot.h / 100) * H
    const radius = ((slot.radius ?? 2) / 100) * Math.min(w, h)
    const photo = photos[slot.id]

    let imgX = x
    let imgY = y
    let imgW = w
    let imgH = h

    if (isPolaroid) {
      ctx.fillStyle = '#FFFFFF'
      ctx.shadowColor = 'rgba(0,0,0,0.08)'
      ctx.shadowBlur = 12
      ctx.fillRect(x, y, w, h)
      ctx.shadowBlur = 0
      imgX = x + w * 0.05
      imgY = y + h * 0.05
      imgW = w * 0.9
      imgH = h * 0.82
    }

    if (photo?.url) {
      try {
        const img = await loadImage(photo.url)
        drawCoverImage(ctx, img, imgX, imgY, imgW, imgH, radius)
        continue
      } catch {
        // Fall through to clean placeholder box if image cannot be decoded.
      }
    }

    ctx.fillStyle = palette.surface
    ctx.fillRect(imgX, imgY, imgW, imgH)
    ctx.strokeStyle = `${palette.accent}66`
    ctx.lineWidth = 2
    ctx.setLineDash([8, 6])
    ctx.strokeRect(imgX, imgY, imgW, imgH)
    ctx.setLineDash([])
    ctx.fillStyle = `${palette.accent}AA`
    ctx.font = '600 18px Inter, sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(slot.label || 'Photo', imgX + imgW / 2, imgY + imgH / 2 + 6)
  }

  for (const slot of textSlots) {
    const value = (texts[slot.id] || '').trim() || slot.placeholder
    const isLight = slot.style === 'display-light' || slot.style === 'caption-light'
    const x = (slot.x / 100) * W
    const y = (slot.y / 100) * H
    const w = (slot.w / 100) * W

    let font = '500 20px Inter, sans-serif'
    let lineHeight = 28
    let maxLines = 3
    if (slot.style === 'display' || slot.style === 'display-light') {
      font = '700 44px "Crimson Text", Georgia, serif'
      lineHeight = 48
      maxLines = 2
    } else if (slot.style === 'heading') {
      font = '600 32px "Crimson Text", Georgia, serif'
      lineHeight = 38
      maxLines = 2
    } else if (slot.style === 'subtitle') {
      font = '500 22px Inter, sans-serif'
      lineHeight = 28
    } else if (slot.style === 'eyebrow') {
      font = '600 16px Inter, sans-serif'
      lineHeight = 22
      maxLines = 1
    } else if (slot.style === 'letter') {
      font = '400 21px "Crimson Text", Georgia, serif'
      lineHeight = 32
      maxLines = 12
    }

    ctx.save()
    ctx.font = font
    ctx.fillStyle = isLight
      ? '#FFFFFF'
      : slot.style === 'eyebrow' || slot.style === 'caption' || slot.style === 'body'
        ? palette.muted
        : palette.ink
    if (isLight) {
      ctx.shadowColor = 'rgba(0,0,0,0.5)'
      ctx.shadowBlur = 10
    }
    drawWrappedText(ctx, value, x, y + lineHeight * 0.85, w, lineHeight, slot.align || 'center', maxLines)
    ctx.restore()
  }

  return canvas.toDataURL('image/jpeg', 0.9)
}
