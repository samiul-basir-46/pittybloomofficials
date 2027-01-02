const DRAFT_KEY = 'pb:guest-order-draft:v1'
const DRAFT_TTL_MS = 24 * 60 * 60 * 1000

const serializePhoto = (entry) => {
  if (!entry?.id) return null
  return {
    id: entry.id,
    name: entry.file?.name || entry.name || 'photo.jpg',
    type: entry.type || entry.file?.type || 'image/jpeg',
    lastModified: Number(entry.file?.lastModified ?? entry.lastModified) || 0,
  }
}

const serializePhotos = (list) => (Array.isArray(list) ? list.map(serializePhoto).filter(Boolean) : [])

const stripItemPhotos = (item) => ({
  ...item,
  photos: [],
  photoRefs: serializePhotos(item.photos),
  reference: null,
  referenceRef: serializePhoto(item.reference),
})

const stripFrameGroup = (group) => ({
  ...group,
  configurations: Array.isArray(group.configurations)
    ? group.configurations.map(stripItemPhotos)
    : [],
})

const hasNonEmptyString = (obj) => Object.values(obj || {}).some((value) => String(value ?? '').trim() !== '')

export function hasGuestOrderProgress({
  step = 0,
  selected = {},
  delivery = {},
  customer = {},
  polaroid = {},
} = {}) {
  if (step > 0) return true
  if (Object.values(selected || {}).some(Boolean)) return true
  if (hasNonEmptyString(delivery) || hasNonEmptyString(customer)) return true
  if ((polaroid?.photos?.length || 0) > 0 || Boolean(polaroid?.reference) || String(polaroid?.notes || '').trim()) return true
  return false
}

export function buildGuestOrderSnapshot(state) {
  return {
    version: 1,
    savedAt: Date.now(),
    step: Number(state.step) || 0,
    expandedProduct: state.expandedProduct ?? null,
    expandedFrameKey: state.expandedFrameKey || '',
    selected: state.selected || {},
    polaroid: {
      productId: state.polaroid?.productId || '',
      quantity: state.polaroid?.quantity ?? 9,
      notes: state.polaroid?.notes || '',
      photos: [],
      photoRefs: serializePhotos(state.polaroid?.photos),
      reference: null,
      referenceRef: serializePhoto(state.polaroid?.reference),
    },
    photoStrips: (state.photoStrips || []).map(stripItemPhotos),
    frames: (state.frames || []).map(stripFrameGroup),
    miniBooks: (state.miniBooks || []).map(stripItemPhotos),
    magazines: (state.magazines || []).map(stripItemPhotos),
    songBooks: (state.songBooks || []).map(stripItemPhotos),
    giftCards: (state.giftCards || []).map((item) => ({ ...item })),
    wishCards: (state.wishCards || []).map(stripItemPhotos),
    catalogAddons: (state.catalogAddons || []).map(stripItemPhotos),
    delivery: {
      recipient: state.delivery?.recipient || '',
      phone: state.delivery?.phone || '',
      address: state.delivery?.address || '',
      city: state.delivery?.city || '',
      area: state.delivery?.area || '',
      date: state.delivery?.date || '',
    },
    customer: {
      name: state.customer?.name || '',
      instagram: state.customer?.instagram || '',
      whatsapp: state.customer?.whatsapp || '',
    },
  }
}

export function draftHasPhotoRefs(draft) {
  if (!draft) return false
  if ((draft.polaroid?.photoRefs?.length || 0) > 0 || draft.polaroid?.referenceRef) return true
  const flatLists = [draft.photoStrips, draft.miniBooks, draft.magazines, draft.songBooks, draft.wishCards, draft.catalogAddons]
  if (flatLists.some((list) => Array.isArray(list) && list.some((item) => (item?.photoRefs?.length || 0) > 0 || item?.referenceRef))) return true
  if (Array.isArray(draft.frames) && draft.frames.some((group) => (group?.configurations || []).some((cfg) => (cfg?.photoRefs?.length || 0) > 0))) return true
  return false
}

const restoreListPhotos = async (refs, vault) => {
  if (!Array.isArray(refs) || !refs.length || !vault?.restore) return []
  const restored = await Promise.all(refs.map((ref) => vault.restore(ref.id, ref)))
  return restored.filter(Boolean)
}

const restoreItemMedia = async (item, vault) => {
  const photos = await restoreListPhotos(item?.photoRefs, vault)
  const reference = item?.referenceRef && vault?.restore ? await vault.restore(item.referenceRef.id, item.referenceRef) : null
  const { photoRefs: _pr, referenceRef: _rr, ...rest } = item
  return {
    ...rest,
    photos,
    reference,
    ...(typeof rest.frontId === 'string' ? { frontId: photos.some((p) => p.id === rest.frontId) ? rest.frontId : '' } : {}),
    ...(typeof rest.backId === 'string' ? { backId: photos.some((p) => p.id === rest.backId) ? rest.backId : '' } : {}),
  }
}

export async function rehydrateDraftPhotos(draft, vault) {
  if (!draft || !vault?.restore) return null
  const [polaroid, photoStrips, frames, miniBooks, magazines, songBooks, wishCards, catalogAddons] = await Promise.all([
    restoreItemMedia(draft.polaroid || { productId: '', quantity: 9 }, vault),
    Promise.all((draft.photoStrips || []).map((item) => restoreItemMedia(item, vault))),
    Promise.all((draft.frames || []).map(async (group) => ({
      ...group,
      configurations: await Promise.all((group.configurations || []).map((cfg) => restoreItemMedia(cfg, vault))),
    }))),
    Promise.all((draft.miniBooks || []).map((item) => restoreItemMedia(item, vault))),
    Promise.all((draft.magazines || []).map((item) => restoreItemMedia(item, vault))),
    Promise.all((draft.songBooks || []).map((item) => restoreItemMedia(item, vault))),
    Promise.all((draft.wishCards || []).map((item) => restoreItemMedia(item, vault))),
    Promise.all((draft.catalogAddons || []).map((item) => restoreItemMedia(item, vault))),
  ])
  return { polaroid, photoStrips, frames, miniBooks, magazines, songBooks, wishCards, catalogAddons }
}

export const guestOrderDraft = {
  load() {
    try {
      const raw = window.sessionStorage.getItem(DRAFT_KEY)
      if (!raw) return null
      const parsed = JSON.parse(raw)
      if (!parsed || parsed.version !== 1) return null
      if (parsed.savedAt && Date.now() - Number(parsed.savedAt) > DRAFT_TTL_MS) {
        window.sessionStorage.removeItem(DRAFT_KEY)
        return null
      }
      return parsed
    } catch {
      return null
    }
  },
  save(state) {
    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(buildGuestOrderSnapshot(state)))
    } catch {
      // sessionStorage may be blocked in restricted private browsing; form still works in memory
    }
  },
  clear() {
    try {
      window.sessionStorage.removeItem(DRAFT_KEY)
    } catch {
      // ignore
    }
  },
}
