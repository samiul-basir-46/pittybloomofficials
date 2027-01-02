import { useEffect, useRef, useState } from 'react'
import { catalogThumbUrl } from '../utils/imageUrl'

// Fast, iOS Safari-safe thumbnail renderer for design pickers and horizontal scrollers.
// Uses loading="eager" (avoiding WebKit's lazy-load stall inside overflow-x-auto & <details>)
// and requests the lightweight 320px Cloudflare R2 thumbnail (?w=thumb) with automatic fallback.
export default function DesignThumbImage({
  src,
  alt = '',
  className = '',
  wrapperClassName = '',
  width,
  height,
}) {
  const thumbSrc = catalogThumbUrl(src)
  const [activeSrc, setActiveSrc] = useState(thumbSrc)
  const [loaded, setLoaded] = useState(false)
  const imgRef = useRef(null)

  useEffect(() => {
    setActiveSrc(thumbSrc)
    const img = imgRef.current
    setLoaded(Boolean(img?.complete && img.naturalWidth > 0))
  }, [thumbSrc])

  return (
    <span className={`relative block overflow-hidden bg-sand/55 ${wrapperClassName}`}>
      {!loaded && <span aria-hidden="true" data-shimmer="true" className="pointer-events-none absolute inset-0 shimmer-surface" />}
      <img
        ref={imgRef}
        src={activeSrc}
        alt={alt}
        width={width}
        height={height}
        loading="eager"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (activeSrc !== src && src) setActiveSrc(src)
          else setLoaded(true)
        }}
        className={`${className} transition-opacity duration-300 ease-out ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </span>
  )
}
