import { useEffect, useRef, useState } from 'react'

const TEXT_INPUT_TYPES = new Set(['text', 'tel', 'number', 'email', 'search', 'url', 'password'])

export function isTextEntryElement(element) {
  if (!element || typeof element.tagName !== 'string') return false
  const tag = element.tagName.toUpperCase()
  if (tag === 'TEXTAREA') return !element.readOnly && !element.disabled
  if (tag === 'INPUT') {
    const type = String(element.type || 'text').toLowerCase()
    return TEXT_INPUT_TYPES.has(type) && !element.readOnly && !element.disabled
  }
  return Boolean(element.isContentEditable)
}

// Detects when the mobile virtual keyboard is likely open so fixed bottom bars
// don't get trapped behind the keyboard or block the active field.
export default function useSoftKeyboardOpen(resetKey) {
  const [inputFocused, setInputFocused] = useState(false)
  const [viewportShrunk, setViewportShrunk] = useState(false)
  const blurTimerRef = useRef(null)
  const baselineHeightRef = useRef(typeof window !== 'undefined' ? window.innerHeight : 0)
  const sawViewportShrinkRef = useRef(false)

  useEffect(() => {
    if (typeof document === 'undefined') return
    clearTimeout(blurTimerRef.current)
    setInputFocused(isTextEntryElement(document.activeElement))
  }, [resetKey])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return undefined

    const handleFocusIn = (event) => {
      if (!isTextEntryElement(event.target)) return
      clearTimeout(blurTimerRef.current)
      setInputFocused(true)
    }

    const handleFocusOut = (event) => {
      clearTimeout(blurTimerRef.current)
      if (isTextEntryElement(event.relatedTarget)) return
      if (event.relatedTarget) {
        setInputFocused(false)
        return
      }
      blurTimerRef.current = setTimeout(() => {
        setInputFocused(isTextEntryElement(document.activeElement))
      }, 60)
    }

    document.addEventListener('focusin', handleFocusIn)
    document.addEventListener('focusout', handleFocusOut)

    const vv = window.visualViewport
    const handleViewportResize = () => {
      if (!vv) return
      if (window.innerHeight > baselineHeightRef.current) baselineHeightRef.current = window.innerHeight
      const diffFromInner = window.innerHeight - vv.height
      const diffFromBaseline = baselineHeightRef.current - vv.height
      const shrunk = diffFromInner > 120 || diffFromBaseline > 150
      setViewportShrunk(shrunk)
      if (shrunk) {
        sawViewportShrinkRef.current = true
      } else if (sawViewportShrinkRef.current && diffFromInner <= 80) {
        // Android lets users close the keyboard with the down-arrow without blurring the input.
        sawViewportShrinkRef.current = false
        setInputFocused(false)
      }
    }

    const handleOrientationChange = () => {
      setTimeout(() => {
        baselineHeightRef.current = window.innerHeight
        sawViewportShrinkRef.current = false
        handleViewportResize()
      }, 250)
    }

    vv?.addEventListener('resize', handleViewportResize)
    window.addEventListener('orientationchange', handleOrientationChange)

    return () => {
      clearTimeout(blurTimerRef.current)
      document.removeEventListener('focusin', handleFocusIn)
      document.removeEventListener('focusout', handleFocusOut)
      vv?.removeEventListener('resize', handleViewportResize)
      window.removeEventListener('orientationchange', handleOrientationChange)
    }
  }, [])

  return inputFocused || viewportShrunk
}
