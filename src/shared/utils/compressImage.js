const readAsDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result)
    r.onerror = reject
    r.readAsDataURL(file)
  })

const load = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

const MAX_CANVAS_PIXELS = 8_000_000 // Stay well under iOS Safari's 16.7MP canvas cap

export async function compressImageSrc(src, maxSize = 1600, quality = 0.85) {
  const canvas = document.createElement('canvas')
  try {
    const img = await load(src)
    let scale = Math.min(1, maxSize / Math.max(1, img.width, img.height))
    const targetPixels = (img.width * scale) * (img.height * scale)
    if (targetPixels > MAX_CANVAS_PIXELS) {
      scale *= Math.sqrt(MAX_CANVAS_PIXELS / targetPixels)
    }
    canvas.width = Math.max(1, Math.round(img.width * scale))
    canvas.height = Math.max(1, Math.round(img.height * scale))
    const context = canvas.getContext('2d')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(img, 0, 0, canvas.width, canvas.height)
    // iOS Safari does not encode WebP on canvas and silently falls back to huge lossless PNG.
    const webp = canvas.toDataURL('image/webp', quality)
    return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/jpeg', quality)
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}

export async function compressImage(file, maxSize = 1600, quality = 0.85) {
  if (file.type === 'image/svg+xml' || file.type === 'image/gif') return readAsDataUrl(file)
  const objectUrl = typeof URL?.createObjectURL === 'function' ? URL.createObjectURL(file) : ''
  const src = objectUrl || await readAsDataUrl(file)
  try {
    return await compressImageSrc(src, maxSize, quality)
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl)
  }
}