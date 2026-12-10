import { useEffect, useId, useRef, useState } from 'react'

// Smooth ease-out count-up for KPI figures; skips animation when prefers-reduced-motion is enabled.
export function useCountUp(target, duration = 620) {
  const numeric = Number(target)
  const valid = Number.isFinite(numeric)
  const [display, setDisplay] = useState(valid ? numeric : 0)
  const prevRef = useRef(valid ? numeric : 0)

  useEffect(() => {
    if (!valid) return undefined
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    if (reduced || typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      prevRef.current = numeric
      setDisplay(numeric)
      return undefined
    }
    const from = prevRef.current
    const start = from === numeric ? 0 : from
    if (start === numeric) {
      setDisplay(numeric)
      return undefined
    }
    let rafId = 0
    const startedAt = performance.now()
    const step = (now) => {
      const progress = Math.min(1, (now - startedAt) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = Math.round(start + (numeric - start) * eased)
      setDisplay(current)
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step)
      } else {
        prevRef.current = numeric
        setDisplay(numeric)
      }
    }
    rafId = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(rafId)
  }, [numeric, valid, duration])

  return valid ? display : target
}

// Smooth cubic Catmull-Rom-style SVG path helper for crisp curved sparklines & trend charts.
export function smoothSvgPath(coords) {
  if (!coords.length) return ''
  if (coords.length === 1) return `M ${coords[0][0]},${coords[0][1]}`
  let path = `M ${coords[0][0].toFixed(1)},${coords[0][1].toFixed(1)}`
  for (let i = 0; i < coords.length - 1; i += 1) {
    const p0 = coords[Math.max(0, i - 1)]
    const p1 = coords[i]
    const p2 = coords[i + 1]
    const p3 = coords[Math.min(coords.length - 1, i + 2)]
    const cp1x = p1[0] + (p2[0] - p0[0]) / 6
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6
    path += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`
  }
  return path
}

// Compact inline SVG sparkline for KPI cards (brightens cleanly on card hover).
export function InlineSparkline({ values = [], color = '#532F30', className = '' }) {
  const gradId = useId()
  const safeValues = values.length >= 2 ? values : [0, 0]
  const max = Math.max(...safeValues, 1)
  const min = Math.min(...safeValues, 0)
  const span = Math.max(1, max - min)
  const width = 88
  const height = 30
  const padX = 3
  const padY = 4
  const coords = safeValues.map((value, index) => [
    padX + ((width - padX * 2) * index) / Math.max(1, safeValues.length - 1),
    height - padY - ((value - min) / span) * (height - padY * 2),
  ])
  const line = smoothSvgPath(coords)
  const area = `${line} L ${coords[coords.length - 1][0].toFixed(1)},${height} L ${coords[0][0].toFixed(1)},${height} Z`
  const last = coords[coords.length - 1]

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={`h-7 w-[72px] shrink-0 overflow-visible opacity-85 transition-opacity duration-300 group-hover:opacity-100 ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradId})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last[0]} cy={last[1]} r="2.6" fill={color} />
    </svg>
  )
}

// Ignara-inspired segmented radial tick gauge rendered in PittyBloom's burgundy & warm stone palette.
export function RadialTickGauge({ percent = 0, centerTop = '0%', centerBottom = '', subLabel = '', ticks = 36 }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0))
  const filledTicks = Math.round((clamped / 100) * ticks)
  const cx = 100
  const cy = 100
  const innerR = 67
  const outerR = 82
  // 260-degree open-bottom arc from 140deg to 400deg
  const startDeg = 140
  const sweepDeg = 260

  return (
    <div className="relative mx-auto flex w-full max-w-[230px] flex-col items-center">
      <svg viewBox="0 0 200 178" className="h-auto w-full overflow-visible" role="img" aria-label={`${Math.round(clamped)}% ${subLabel || 'progress'}`}>
        {Array.from({ length: ticks }, (_, index) => {
          const angle = ((startDeg + (sweepDeg * index) / (ticks - 1)) * Math.PI) / 180
          const x1 = cx + innerR * Math.cos(angle)
          const y1 = cy + innerR * Math.sin(angle)
          const x2 = cx + outerR * Math.cos(angle)
          const y2 = cy + outerR * Math.sin(angle)
          const filled = index < filledTicks
          const ratio = index / Math.max(1, ticks - 1)
          const stroke = filled
            ? (ratio > 0.72 ? '#7C4346' : '#532F30')
            : '#E4DFD4'
          return (
            <line
              key={index}
              x1={x1.toFixed(1)}
              y1={y1.toFixed(1)}
              x2={x2.toFixed(1)}
              y2={y2.toFixed(1)}
              stroke={stroke}
              strokeWidth={filled ? '3.5' : '2.6'}
              strokeLinecap="round"
              className="admin-tick-line"
              style={{
                transition: 'stroke 0.35s ease, stroke-width 0.3s ease',
                animationDelay: `${Math.min(index, 24) * 14}ms`,
              }}
            />
          )
        })}
        <text x={cx} y={cy - 4} textAnchor="middle" fontSize="32" fontWeight="600" fill="#2A2824" style={{ fontFamily: 'var(--font-serif)', fontVariantNumeric: 'tabular-nums' }}>
          {centerTop}
        </text>
        {centerBottom && (
          <text x={cx} y={cy + 20} textAnchor="middle" fontSize="13" fontWeight="500" fill="#5E584F" style={{ fontVariantNumeric: 'tabular-nums' }}>
            {centerBottom}
          </text>
        )}
        {subLabel && (
          <text x={cx} y={cy + 43} textAnchor="middle" fontSize="11" fontWeight="600" letterSpacing="0.08em" fill="#7D766B">
            {subLabel.toUpperCase()}
          </text>
        )}
      </svg>
    </div>
  )
}

export function relativeTime(iso, now = new Date()) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const diffSec = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000))
  if (diffSec < 60) return 'Just now'
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDay = Math.floor(diffHr / 24)
  if (diffDay === 1) return 'Yesterday'
  if (diffDay < 7) return `${diffDay}d ago`
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
}
