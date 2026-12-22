import {
  Timestamp,
  collection,
  doc,
  getCountFromServer,
  getDocFromServer,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore'
import { adminDb, db, firebaseConfigured } from './firebaseClient'

const PRESENCE_COLLECTION = 'visitorPresence'
const VISITS_COLLECTION = 'visitorVisits'
const META_COLLECTION = 'visitorPresenceMeta'
const SESSION_KEY = 'pittybloom-visit-session'
const VISIT_RECORDED_KEY = 'pittybloom-visit-recorded'

export const HEARTBEAT_MS = 20_000
export const ONLINE_WINDOW_MS = 75_000
const QUERY_LOOKBACK_MS = 15 * 60_000
const QUERY_REFRESH_MS = 10 * 60_000
const MIN_TOUCH_GAP_MS = 4_000
const COUNT_THROTTLE_MS = 15_000

const generateId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  if (globalThis.crypto?.getRandomValues) {
    return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`.padEnd(16, '0')
}

function sessionId() {
  try {
    let id = sessionStorage.getItem(SESSION_KEY)
    if (!id || id.length < 8) {
      id = generateId()
      sessionStorage.setItem(SESSION_KEY, id)
    }
    return id
  } catch {
    return generateId()
  }
}

export function isAdminPath(pathname = '') {
  const clean = String(pathname || '').trim().toLowerCase()
  return clean === '/admin' || clean.startsWith('/admin/')
}

export function normalizeVisitorPath(pathname = '/') {
  const raw = String(pathname || '/').trim() || '/'
  return raw.startsWith('/') ? raw.slice(0, 120) : `/${raw}`.slice(0, 120)
}

export function classifyVisitorPath(pathname = '/') {
  const path = normalizeVisitorPath(pathname).toLowerCase()
  if (
    path === '/order-form'
    || path === '/custom-order'
    || path === '/cart'
    || path.startsWith('/advance-payment')
    || path.endsWith('/order')
    || path.includes('/order/')
  ) {
    return 'ordering'
  }
  return 'browsing'
}

function toTimestampMillis(value) {
  if (!value) return NaN
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN
  if (typeof value?.toMillis === 'function') return value.toMillis()
  if (typeof value?.seconds === 'number') {
    return value.seconds * 1000 + Math.floor((Number(value.nanoseconds) || 0) / 1e6)
  }
  if (typeof value === 'string') return Date.parse(value)
  return NaN
}

export function computeLiveStats(rows = [], serverNowMs = Date.now(), localNowMs = Date.now(), windowMs = ONLINE_WINDOW_MS) {
  let online = 0
  let ordering = 0
  let browsing = 0

  for (const row of rows) {
    if (!row || row.active === false) continue
    if (row.path && isAdminPath(row.path)) continue

    const serverTs = toTimestampMillis(row.lastSeenAt)
    let isOnline = false
    if (Number.isFinite(serverTs)) {
      const age = serverNowMs - serverTs
      // Allow slight positive clock drift (+60s) from server sync jitter while rejecting stale sessions.
      isOnline = age <= windowMs && age >= -60_000
    } else {
      const legacyTs = toTimestampMillis(row.lastSeen)
      if (Number.isFinite(legacyTs)) {
        const age = localNowMs - legacyTs
        isOnline = age <= windowMs && age >= -60_000
      }
    }

    if (!isOnline) continue
    online += 1
    if (classifyVisitorPath(row.path) === 'ordering') ordering += 1
    else browsing += 1
  }

  return { online, ordering, browsing }
}

let activeTracker = null

export function notifyVisitorRoute(pathname) {
  activeTracker?.onRoute(pathname)
}

export function startVisitorTracking(initialPathname) {
  if (!firebaseConfigured || !db || typeof window === 'undefined') return () => {}

  const id = sessionId()
  const presenceRef = doc(db, PRESENCE_COLLECTION, id)
  const visitRef = doc(db, VISITS_COLLECTION, id)
  let stopped = false
  let hasMarkedActive = false
  let lastTouchAt = 0
  let currentPath = normalizeVisitorPath(initialPathname ?? window.location.pathname)
  let visitRecorded = false
  try { visitRecorded = sessionStorage.getItem(VISIT_RECORDED_KEY) === id } catch { /* ignore */ }

  const markInactive = () => {
    if (!hasMarkedActive) return
    hasMarkedActive = false
    void setDoc(presenceRef, {
      active: false,
      lastSeenAt: serverTimestamp(),
      lastSeen: new Date().toISOString(),
    }, { merge: true }).catch(() => {})
  }

  const touch = ({ force = false, pathOverride } = {}) => {
    if (stopped) return
    if (pathOverride != null) currentPath = normalizeVisitorPath(pathOverride)
    else currentPath = normalizeVisitorPath(window.location.pathname)

    if (isAdminPath(currentPath)) {
      markInactive()
      return
    }
    if (!force && document.visibilityState === 'hidden') return

    const now = Date.now()
    if (!force && now - lastTouchAt < MIN_TOUCH_GAP_MS) return
    lastTouchAt = now
    hasMarkedActive = true

    const isoNow = new Date(now).toISOString()
    void setDoc(presenceRef, {
      lastSeen: isoNow,
      lastSeenAt: serverTimestamp(),
      path: currentPath,
      active: true,
    }, { merge: true }).catch(() => {})

    if (!visitRecorded) {
      visitRecorded = true
      try { sessionStorage.setItem(VISIT_RECORDED_KEY, id) } catch { /* ignore */ }
      void setDoc(visitRef, {
        visitedAt: isoNow,
        visitedAtTs: serverTimestamp(),
      }, { merge: true }).catch(() => {
        visitRecorded = false
      })
    }
  }

  const tracker = {
    onRoute(nextPath) {
      const normalized = normalizeVisitorPath(nextPath)
      if (isAdminPath(normalized)) {
        currentPath = normalized
        markInactive()
        return
      }
      if (normalized !== currentPath || !hasMarkedActive) {
        touch({ force: true, pathOverride: normalized })
      }
    },
  }
  activeTracker = tracker

  touch({ force: true })
  const timer = window.setInterval(() => touch(), HEARTBEAT_MS)
  const onVisibility = () => {
    if (document.visibilityState === 'visible') touch({ force: true })
  }
  const onFocus = () => touch()
  const onOnline = () => touch({ force: true })
  const onPageShow = () => touch({ force: true })
  const onPageHide = () => markInactive()

  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('focus', onFocus)
  window.addEventListener('online', onOnline)
  window.addEventListener('pageshow', onPageShow)
  window.addEventListener('pagehide', onPageHide)

  return () => {
    stopped = true
    if (activeTracker === tracker) activeTracker = null
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('focus', onFocus)
    window.removeEventListener('online', onOnline)
    window.removeEventListener('pageshow', onPageShow)
    window.removeEventListener('pagehide', onPageHide)
    markInactive()
  }
}

async function resolveServerClockOffset(firestore) {
  // 1. Primary: write & read back a Firestore serverTimestamp() on an admin-only doc so we match
  //    Google's exact request.time even if the admin's PC clock is hours or months off.
  try {
    const clockRef = doc(firestore, META_COLLECTION, 'clock')
    await setDoc(clockRef, { at: serverTimestamp() }, { merge: true })
    const snap = await getDocFromServer(clockRef)
    const serverMs = toTimestampMillis(snap.data()?.at)
    if (Number.isFinite(serverMs)) return serverMs - Date.now()
  } catch {
    // Fall back to HTTP Date header below.
  }

  // 2. Fallback: same-origin HEAD request Date header from Firebase Hosting.
  try {
    if (typeof window !== 'undefined' && typeof fetch === 'function') {
      const res = await fetch(`${window.location.origin}/`, { method: 'HEAD', cache: 'no-store' })
      const dateHeader = res.headers.get('date')
      const serverMs = dateHeader ? Date.parse(dateHeader) : NaN
      if (Number.isFinite(serverMs)) return serverMs - Date.now()
    }
  } catch {
    // Fall back to local clock.
  }

  return 0
}

export function watchVisitorStats(onChange, onError) {
  const firestore = adminDb || db
  if (!firebaseConfigured || !firestore) {
    onChange({ online: 0, ordering: 0, browsing: 0, total: 0, unavailable: true })
    return () => {}
  }

  let closed = false
  let serverOffsetMs = 0
  let presenceRows = []
  let seenIds = new Set()
  let total = null
  let activeReady = false
  let lastCountFetchAt = 0
  let unsubscribePresence = null
  let queryRefreshTimer = null
  let countTimer = null

  const serverNow = () => Date.now() + serverOffsetMs

  const publish = () => {
    if (closed || !activeReady) return
    const stats = computeLiveStats(presenceRows, serverNow(), Date.now(), ONLINE_WINDOW_MS)
    onChange({ ...stats, total })
  }

  const refreshTotalCount = async (force = false) => {
    if (closed) return
    const now = Date.now()
    if (!force && now - lastCountFetchAt < COUNT_THROTTLE_MS) return
    lastCountFetchAt = now
    try {
      const aggregate = await getCountFromServer(collection(firestore, VISITS_COLLECTION))
      if (closed) return
      total = aggregate.data().count
      publish()
    } catch (error) {
      onError?.(error)
    }
  }

  const attachPresenceListener = () => {
    unsubscribePresence?.()
    const since = Timestamp.fromMillis(serverNow() - QUERY_LOOKBACK_MS)
    const q = query(collection(firestore, PRESENCE_COLLECTION), where('lastSeenAt', '>=', since))
    unsubscribePresence = onSnapshot(
      q,
      (snapshot) => {
        if (closed) return
        // Refine server clock offset whenever a live non-cached heartbeat arrives ahead of our estimate.
        if (!snapshot.metadata?.fromCache) {
          let freshestServerMs = -Infinity
          for (const change of snapshot.docChanges()) {
            if (change.type === 'removed' || change.doc.metadata?.hasPendingWrites) continue
            const ts = toTimestampMillis(change.doc.data()?.lastSeenAt)
            if (Number.isFinite(ts) && ts > freshestServerMs) freshestServerMs = ts
          }
          if (freshestServerMs > serverNow()) {
            serverOffsetMs = freshestServerMs - Date.now()
          }
        }

        let discoveredNewVisitor = false
        const nextRows = []
        for (const entry of snapshot.docs) {
          if (!seenIds.has(entry.id)) {
            seenIds.add(entry.id)
            discoveredNewVisitor = true
          }
          nextRows.push(entry.data())
        }
        presenceRows = nextRows
        activeReady = true
        publish()
        if (discoveredNewVisitor) void refreshTotalCount(false)
      },
      (error) => {
        onError?.(error)
      },
    )
  }

  void (async () => {
    serverOffsetMs = await resolveServerClockOffset(firestore)
    if (closed) return
    attachPresenceListener()
    void refreshTotalCount(true)
    queryRefreshTimer = window.setInterval(attachPresenceListener, QUERY_REFRESH_MS)
    countTimer = window.setInterval(() => void refreshTotalCount(true), 60_000)
  })()

  const tickTimer = window.setInterval(publish, 5_000)

  return () => {
    closed = true
    unsubscribePresence?.()
    window.clearInterval(tickTimer)
    if (queryRefreshTimer) window.clearInterval(queryRefreshTimer)
    if (countTimer) window.clearInterval(countTimer)
  }
}
