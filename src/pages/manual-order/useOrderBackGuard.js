import { useCallback, useEffect, useRef } from 'react'

const makeGuardId = () => `pb-order-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`

// Intercepts browser/phone Back presses while an order is in progress:
// - Steps back through the multi-step wizard without leaving the page or losing inputs.
// - At Step 0 (root of the form), asks for confirmation before leaving.
// - Warns on tab close / refresh via beforeunload.
export default function useOrderBackGuard({
  enabled,
  locked = false,
  onStepBack,
  onRequestLeave,
  onExitToHome,
}) {
  const guardIdRef = useRef(makeGuardId())
  const guardPushedRef = useRef(false)
  const allowingExitRef = useRef(false)
  const mountedRef = useRef(true)
  const fallbackTimerRef = useRef(null)
  const canGoBackRef = useRef(
    typeof window !== 'undefined'
      && Boolean((window.history.state && Number(window.history.state.idx) > 0) || window.history.length > 1)
  )

  const enabledRef = useRef(enabled)
  const lockedRef = useRef(locked)
  const onStepBackRef = useRef(onStepBack)
  const onRequestLeaveRef = useRef(onRequestLeave)
  const onExitToHomeRef = useRef(onExitToHome)
  enabledRef.current = enabled
  lockedRef.current = locked
  onStepBackRef.current = onStepBack
  onRequestLeaveRef.current = onRequestLeave
  onExitToHomeRef.current = onExitToHome

  const pushGuard = useCallback(() => {
    if (typeof window === 'undefined' || !window.history?.pushState) return
    const current = window.history.state && typeof window.history.state === 'object' ? window.history.state : {}
    if (current.pbOrderGuard === guardIdRef.current) {
      guardPushedRef.current = true
      return
    }
    window.history.pushState({ ...current, pbOrderGuard: guardIdRef.current }, '', window.location.href)
    guardPushedRef.current = true
  }, [])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      clearTimeout(fallbackTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!enabled || allowingExitRef.current) return
    pushGuard()
  }, [enabled, pushGuard])

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    const handlePopState = (event) => {
      if (allowingExitRef.current) return
      if (event.state?.pbOrderGuard === guardIdRef.current) return

      if (!enabledRef.current && !lockedRef.current) {
        if (guardPushedRef.current) {
          guardPushedRef.current = false
          allowingExitRef.current = true
          if (canGoBackRef.current) window.history.back()
        }
        return
      }

      // Immediately re-arm the guard so rapid double-taps on Android Back cannot bypass protection.
      pushGuard()

      if (lockedRef.current) return
      if (onStepBackRef.current?.()) return
      onRequestLeaveRef.current?.()
    }
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [pushGuard])

  useEffect(() => {
    if (typeof window === 'undefined' || (!enabled && !locked)) return undefined
    const warnBeforeLeave = (event) => {
      if (allowingExitRef.current) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warnBeforeLeave)
    return () => window.removeEventListener('beforeunload', warnBeforeLeave)
  }, [enabled, locked])

  const leave = useCallback((mode = 'back') => {
    allowingExitRef.current = true
    const hadGuard = guardPushedRef.current
    guardPushedRef.current = false
    if (mode === 'home') {
      onExitToHomeRef.current?.()
      return
    }
    if (typeof window !== 'undefined' && canGoBackRef.current && typeof window.history?.go === 'function') {
      window.history.go(hadGuard ? -2 : -1)
      clearTimeout(fallbackTimerRef.current)
      fallbackTimerRef.current = setTimeout(() => {
        if (mountedRef.current) onExitToHomeRef.current?.()
      }, 260)
      return
    }
    onExitToHomeRef.current?.()
  }, [])

  return { leave }
}
