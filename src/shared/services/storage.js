import { adminDb, db, firebaseConfigured } from './firebaseClient'
import { collection, doc, getDoc, getDocs, query, where, writeBatch } from 'firebase/firestore'

const PREFIX = 'pb:'
const CONTENT = 'contentData'
const CLOUD_CACHE_TTL_MS = 30 * 1000
const cloudCache = new Map()
const cloudInFlight = new Map()
const cloneShallow = (value) => (Array.isArray(value) ? [...value] : value)

const localRead = (key, seed) => {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw ? JSON.parse(raw) : seed
  } catch { return seed }
}

const chunk = (items, size) => Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size))

async function fetchCloudKey(key, seed) {
  if (Array.isArray(seed)) {
    const meta = await getDoc(doc(db, CONTENT, `${key}--meta`))
    if (!meta.exists()) {
      const legacy = localRead(key, null)
      if (legacy) {
        try {
          await cloudSet(key, legacy)
          localStorage.removeItem(PREFIX + key)
        } catch { /* visitors may lack write access; return local fallback safely */ }
        return legacy
      }
      return seed
    }
    const snapshot = await getDocs(query(collection(db, CONTENT), where('group', '==', key)))
    return snapshot.docs.filter((item) => item.data().recordType === 'item').map((item) => item.data().value)
  }
  const snapshot = await getDoc(doc(db, CONTENT, `${key}--singleton`))
  if (snapshot.exists()) return snapshot.data().value
  const legacy = localRead(key, null)
  if (legacy) {
    try {
      await cloudSet(key, legacy)
      localStorage.removeItem(PREFIX + key)
    } catch { /* visitors may lack write access; return local fallback safely */ }
    return legacy
  }
  return seed
}

// Deduplicates simultaneous reads of the same collection (e.g. frameProducts/products on order-form load)
// and keeps a brief memory cache so iPhone long-polling connections aren't flooded with redundant RPCs.
async function cloudGet(key, seed) {
  const cached = cloudCache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cloneShallow(cached.value)
  const pending = cloudInFlight.get(key)
  if (pending) return pending.then(cloneShallow)
  const request = fetchCloudKey(key, seed)
    .then((value) => {
      cloudCache.set(key, { value, expiresAt: Date.now() + CLOUD_CACHE_TTL_MS })
      return value
    })
    .finally(() => {
      cloudInFlight.delete(key)
    })
  cloudInFlight.set(key, request)
  return request.then(cloneShallow)
}

async function cloudSet(key, value) {
  const writeDb = adminDb ?? db
  if (!Array.isArray(value)) {
    const batch = writeBatch(writeDb)
    batch.set(doc(writeDb, CONTENT, `${key}--singleton`), { group: key, value })
    await batch.commit()
    cloudInFlight.delete(key)
    cloudCache.set(key, { value, expiresAt: Date.now() + CLOUD_CACHE_TTL_MS })
    return value
  }

  const groupRef = collection(writeDb, CONTENT)
  const existing = await getDocs(query(groupRef, where('group', '==', key)))
  const wanted = new Set(value.map((item) => `${key}--${encodeURIComponent(String(item.id ?? 'item'))}`))
  const writes = []
  value.forEach((item) => {
    const id = `${key}--${encodeURIComponent(String(item.id ?? 'item'))}`
    writes.push((batch) => batch.set(doc(writeDb, CONTENT, id), { group: key, recordType: 'item', value: item }))
  })
  existing.docs.forEach((item) => {
    if (item.data().recordType === 'item' && !wanted.has(item.id)) writes.push((batch) => batch.delete(item.ref))
  })
  writes.push((batch) => batch.set(doc(writeDb, CONTENT, `${key}--meta`), { group: key, recordType: 'meta', count: value.length }))
  for (const group of chunk(writes, 450)) {
    const batch = writeBatch(writeDb)
    group.forEach((write) => write(batch))
    await batch.commit()
  }
  cloudInFlight.delete(key)
  cloudCache.set(key, { value: [...value], expiresAt: Date.now() + CLOUD_CACHE_TTL_MS })
  return value
}

export const store = {
  get: (key, seed) => firebaseConfigured ? cloudGet(key, seed) : Promise.resolve(localRead(key, seed)),
  set: (key, value) => {
    if (firebaseConfigured) return cloudSet(key, value)
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value))
      return Promise.resolve(value)
    } catch (error) { return Promise.reject(error) }
  },
  clear: async () => {
    if (!firebaseConfigured) {
      Object.keys(localStorage).filter((key) => key.startsWith(PREFIX)).forEach((key) => localStorage.removeItem(key))
      return
    }
    cloudCache.clear()
    cloudInFlight.clear()
    const writeDb = adminDb ?? db
    const snapshot = await getDocs(collection(writeDb, CONTENT))
    for (const group of chunk(snapshot.docs, 450)) {
      const batch = writeBatch(writeDb)
      group.forEach((item) => batch.delete(item.ref))
      await batch.commit()
    }
    Object.keys(localStorage).filter((key) => key.startsWith(PREFIX)).forEach((key) => localStorage.removeItem(key))
  },
}
