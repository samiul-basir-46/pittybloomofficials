import { useEffect, useRef, useState } from 'react'

const fallback = (text, size) =>
  `https://placehold.co/${size}/f0e4e7/6b3f45?text=${encodeURIComponent(text)}`

export default function SmartImage({
  src,
  alt = '',
  className = '',
  wrapperClassName = '',
  placeholder = '600x750',
  loading = 'lazy',
  dark = false,
}) {
  const [activeSrc, setActiveSrc] = useState(src || '')
  const [loaded, setLoaded] = useState(!src)
  const imgRef = useRef(null)

  useEffect(() => {
    setActiveSrc(src || '')
    if (!src) {
      setLoaded(true)
      return
    }
    const img = imgRef.current
    setLoaded(Boolean(img?.complete && img.naturalWidth > 0))
  }, [src])

  return (
    <span className={`relative block h-full w-full overflow-hidden ${dark ? 'bg-brand-dark/35' : 'bg-sand/55'} ${wrapperClassName}`}>
      {!loaded && (
        <span
          aria-hidden="true"
          data-shimmer="true"
          className={`pointer-events-none absolute inset-0 ${dark ? 'shimmer-surface-brand' : 'shimmer-surface'}`}
        />
      )}
      <span className={`block h-full w-full transition-opacity duration-300 ease-out ${loaded ? 'opacity-100' : 'opacity-0'}`}>
        <img
          ref={imgRef}
          src={activeSrc || undefined}
          alt={alt}
          loading={loading}
          decoding="async"
          onLoad={() => setLoaded(true)}
          onError={() => {
            const next = fallback(alt, placeholder)
            if (activeSrc !== next) setActiveSrc(next)
            else setLoaded(true)
          }}
          className={`h-full w-full object-cover ${className}`}
        />
      </span>
    </span>
  )
}
