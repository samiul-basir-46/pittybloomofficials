import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore'
import { db, firebaseConfigured } from './firebaseClient'

const PRESENCE_COLLECTION = 'visitorPresence'
const VISITS_COLLECTION = 'visitorVisits'
const SESSION_KEY = 'pittybloom-visit-session'
const HEARTBEAT_MS = 30_000
const ONLINE_WINDOW_MS = 90_000

const generateId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  if (globalThis.crypto?.getRandomValues) {
    return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

function sessionId() {
  try {
    let id = sessionStorage.getItem(SESSION_KEY)
    if (!id) {
      id = generateId()
      sessionStorage.setItem(SESSION_KEY, id)
    }
    return id
  } catch { return generateId() }
}

export function startVisitorTracking() {
  if (!firebaseConfigured || !db || typeof window === 'undefined') return () => {}
  const id = sessionId()
  const presenceRef = doc(db, PRESENCE_COLLECTION, id)
  const visitRef = doc(db, VISITS_COLLECTION, id)
  let stopped = false
  const touch = () => {
    if (stopped || document.visibilityState === 'hidden') return
    const lastSeen = new Date().toISOString()
    void setDoc(presenceRef, { lastSeen }, { merge: true }).catch(() => {})
    void setDoc(visitRef, { visitedAt: lastSeen }, { merge: true }).catch(() => {})
  }
  touch()
  const timer = window.setInterval(touch, HEARTBEAT_MS)
  const onVisibility = () => { if (document.visibilityState === 'visible') touch() }
  document.addEventListener('visibilitychange', onVisibility)
  return () => {
    stopped = true
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}

export function watchVisitorStats(onChange, onError) {
  if (!firebaseConfigured || !db) {
    onChange({ online: 0, total: 0, unavailable: true })
    return () => {}
  }
  let presenceRows = []
  let online = 0
  let total = 0
  let activeReady = false
  let totalReady = false
  let closed = false
  const refreshOnline = () => {
    const cutoff = Date.now() - ONLINE_WINDOW_MS
    online = presenceRows.filter((row) => {
      const lastSeen = Date.parse(row.lastSeen)
      return Number.isFinite(lastSeen) && lastSeen > cutoff
    }).length
    publish()
  }
  function publish() { if (!closed && activeReady && totalReady) onChange({ online, total }) }
  const unsubscribePresence = onSnapshot(collection(db, PRESENCE_COLLECTION), (snapshot) => {
    presenceRows = snapshot.docs.map((entry) => entry.data())
    activeReady = true
    refreshOnline()
  }, onError)
  const unsubscribeVisits = onSnapshot(collection(db, VISITS_COLLECTION), (snapshot) => {
    total = snapshot.size
    totalReady = true
    publish()
  }, onError)
  refreshOnline()
  const timer = window.setInterval(refreshOnline, 10_000)
  return () => {
    closed = true
    unsubscribePresence()
    unsubscribeVisits()
    window.clearInterval(timer)
  }
}
