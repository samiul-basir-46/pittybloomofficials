import { adminAuth } from './firebaseClient'
import { compressImageSrc } from '../utils/compressImage'
import { catalogImageIdFromUrl, catalogThumbUrl } from '../utils/imageUrl'

const MEDIA_API = import.meta.env.VITE_MEDIA_API_URL?.replace(/\/$/, '')
const THUMB_MAX_SIZE = 320
const THUMB_QUALITY = 0.78

const newImageId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID().replaceAll('-', '')
  if (globalThis.crypto?.getRandomValues) {
    return Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`.slice(0, 32)
}

async function uploadThumbnailDataUrl(id, thumbDataUrl, token) {
  if (!MEDIA_API || !id || !thumbDataUrl) return false
  const blob = await fetch(thumbDataUrl).then((response) => response.blob())
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(blob.type)) return false
  const response = await fetch(`${MEDIA_API}/catalog-images/${id}/thumb`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': blob.type },
    body: blob,
  })
  return response.ok
}

export async function uploadCatalogImage(dataUrl) {
  if (!MEDIA_API) throw new Error('Cloudflare image storage is not configured.')
  if (!adminAuth?.currentUser) throw new Error('Sign in to the admin account before uploading an image.')

  const blob = await fetch(dataUrl).then((response) => response.blob())
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(blob.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP image.')
  }

  const id = newImageId()
  const token = await adminAuth.currentUser.getIdToken()
  const mainUpload = fetch(`${MEDIA_API}/catalog-images/${id}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': blob.type },
    body: blob,
  })

  // Generate and store a tiny 320px thumbnail alongside the original so iPhone & mobile pickers load instantly.
  const thumbUpload = compressImageSrc(dataUrl, THUMB_MAX_SIZE, THUMB_QUALITY)
    .then((thumbDataUrl) => uploadThumbnailDataUrl(id, thumbDataUrl, token))
    .catch(() => false)

  const [response] = await Promise.all([mainUpload, thumbUpload])
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(result?.error || 'Could not upload the image to Cloudflare.')
  return `${MEDIA_API}/catalog-images/${id}`
}

export async function findUnoptimizedCatalogImages(urls = []) {
  if (!MEDIA_API) return []
  const unique = [...new Set(urls.filter((url) => catalogImageIdFromUrl(url)))]
  const missing = []
  const concurrency = 4
  let cursor = 0
  const worker = async () => {
    while (cursor < unique.length) {
      const url = unique[cursor++]
      try {
        const response = await fetch(catalogThumbUrl(url), { method: 'HEAD' })
        if (response.ok && response.headers.get('X-Image-Variant') !== 'thumb') {
          missing.push(url)
        }
      } catch {
        // Ignore transient probe errors so the admin page stays responsive.
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, unique.length) }, worker))
  return missing
}

export async function optimizeCatalogThumbnails(urls = [], { onProgress } = {}) {
  if (!MEDIA_API) throw new Error('Cloudflare image storage is not configured.')
  if (!adminAuth?.currentUser) throw new Error('Sign in to the admin account first.')
  const token = await adminAuth.currentUser.getIdToken()
  const unique = [...new Set(urls.filter((url) => catalogImageIdFromUrl(url)))]
  let completed = 0
  let optimized = 0
  let failed = 0
  for (const url of unique) {
    const id = catalogImageIdFromUrl(url)
    let objectUrl = ''
    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error('Image fetch failed')
      const blob = await response.blob()
      objectUrl = URL.createObjectURL(blob)
      const thumbDataUrl = await compressImageSrc(objectUrl, THUMB_MAX_SIZE, THUMB_QUALITY)
      const ok = await uploadThumbnailDataUrl(id, thumbDataUrl, token)
      if (ok) optimized += 1
      else failed += 1
    } catch {
      failed += 1
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      completed += 1
      onProgress?.({ completed, total: unique.length, optimized, failed })
    }
  }
  return { total: unique.length, optimized, failed }
}

export async function deleteCatalogImage(imageUrl) {
  if (!MEDIA_API || !imageUrl) return
  const id = catalogImageIdFromUrl(imageUrl)
  if (!id) return
  if (!adminAuth?.currentUser) throw new Error('Sign in to the admin account before removing an image.')
  const token = await adminAuth.currentUser.getIdToken()
  const response = await fetch(`${MEDIA_API}/catalog-images/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } })
  if (!response.ok && response.status !== 404) {
    const result = await response.json().catch(() => null)
    throw new Error(result?.error || 'Could not remove the image from Cloudflare.')
  }
}
