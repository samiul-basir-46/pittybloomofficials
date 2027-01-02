import { FIELD_KEYS } from '../../shared/utils/magazineTemplates'
import {
  createInitialSlots,
  getAllowedPageCounts,
  normalizePageCount,
  spreadCountForPages,
} from './magazineStructure'
import { MIX_DEFAULT_PAGES, MIX_MAX_PAGES, MIX_MIN_PAGES, MIX_PAGE_STEP } from './mixCatalog'

export const DRAFT_STORAGE_KEY = 'pb_build_magazine_draft_v2'
export const LANG_STORAGE_KEY = 'pb_mix_magazine_lang_v1'
export const PAGE_TIERS = getAllowedPageCounts({
  min: MIX_MIN_PAGES,
  max: MIX_MAX_PAGES,
  step: MIX_PAGE_STEP,
})

export const makeUid = () => `slot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

export function readStoredJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

export function writeStoredJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

export function createPhotoEntry(file) {
  return {
    id: makeUid(),
    url: typeof URL?.createObjectURL === 'function' ? URL.createObjectURL(file) : '',
    file,
    name: file.name || 'photo.jpg',
    width: 0,
    height: 0,
    lowRes: false,
  }
}

export function normalizeSpreadSlot(raw) {
  return {
    uid: raw?.uid || makeUid(),
    mode: raw?.mode === 'single-pair' ? 'single-pair' : 'spread',
    templateId: typeof raw?.templateId === 'string' ? raw.templateId : '',
    leftTemplateId: typeof raw?.leftTemplateId === 'string' ? raw.leftTemplateId : '',
    rightTemplateId: typeof raw?.rightTemplateId === 'string' ? raw.rightTemplateId : '',
  }
}

export function loadInitialMixDraft() {
  const saved = readStoredJson(DRAFT_STORAGE_KEY, null)
  if (saved && saved.version === 2) {
    const count = normalizePageCount(saved.pageCount)
    const neededSpreads = spreadCountForPages(count)
    const rawSpreads = Array.isArray(saved.spreadSlots) ? saved.spreadSlots : []
    const spreadSlots = Array.from({ length: neededSpreads }, (_, idx) => normalizeSpreadSlot(rawSpreads[idx]))
    return {
      pageCount: count,
      frontSlot: {
        uid: saved.frontSlot?.uid || makeUid(),
        templateId: typeof saved.frontSlot?.templateId === 'string' ? saved.frontSlot.templateId : '',
      },
      spreadSlots,
      backSlot: {
        uid: saved.backSlot?.uid || makeUid(),
        templateId: typeof saved.backSlot?.templateId === 'string' ? saved.backSlot.templateId : '',
      },
      textsBySlot: saved.textsBySlot && typeof saved.textsBySlot === 'object' ? saved.textsBySlot : {},
      customer: {
        name: saved.customer?.name || '',
        whatsapp: saved.customer?.whatsapp || '',
        address: saved.customer?.address || '',
        area: saved.customer?.area === 'outside' ? 'outside' : 'inside',
        deliveryDate: saved.customer?.deliveryDate || '',
        notes: saved.customer?.notes || '',
      },
    }
  }
  const fresh = createInitialSlots(MIX_DEFAULT_PAGES, makeUid)
  return {
    ...fresh,
    spreadSlots: fresh.spreadSlots.map(normalizeSpreadSlot),
    textsBySlot: {},
    customer: { name: '', whatsapp: '', address: '', area: 'inside', deliveryDate: '', notes: '' },
  }
}

export function buildFlipbookPages({ frontSlot, spreadSlots, backSlot, textsBySlot, getTemplate }) {
  const out = []
  const frontTpl = getTemplate(frontSlot.templateId, 'front')
  if (frontTpl) {
    out.push({ uid: `${frontSlot.uid}-front`, page: frontTpl, texts: textsBySlot[frontSlot.uid] || {} })
  }
  spreadSlots.forEach((slot) => {
    if (slot.mode === 'single-pair') {
      const leftTpl = getTemplate(slot.leftTemplateId, 'single')
      const rightTpl = getTemplate(slot.rightTemplateId, 'single')
      if (leftTpl) out.push({ uid: `${slot.uid}-SL`, page: leftTpl, texts: textsBySlot[`${slot.uid}-L`] || {} })
      if (rightTpl) out.push({ uid: `${slot.uid}-SR`, page: rightTpl, texts: textsBySlot[`${slot.uid}-R`] || {} })
      return
    }
    const tpl = getTemplate(slot.templateId, 'spread')
    if (!tpl) return
    const slotTexts = textsBySlot[slot.uid] || {}
    out.push({ uid: `${slot.uid}-L`, page: tpl.leftPage, texts: slotTexts })
    out.push({ uid: `${slot.uid}-R`, page: tpl.rightPage, texts: slotTexts })
  })
  const backTpl = getTemplate(backSlot.templateId, 'back')
  if (backTpl) {
    out.push({ uid: `${backSlot.uid}-back`, page: backTpl, texts: textsBySlot[backSlot.uid] || {} })
  }
  return out
}

export function collectPreviewCustomFields({ frontSlot, spreadSlots, backSlot, spreads, pageCount, copy, getTemplate }) {
  const entries = []
  const frontTpl = getTemplate(frontSlot.templateId, 'front')
  if (frontTpl?.customFields?.length) {
    entries.push({ slotUid: frontSlot.uid, template: frontTpl, positionLabel: `${copy.frontCover} · ${copy.pageN(1)}` })
  }
  spreads.forEach((spec) => {
    const slot = spreadSlots[spec.spreadIndex]
    if (!slot) return
    if (slot.mode === 'single-pair') {
      const leftTpl = getTemplate(slot.leftTemplateId, 'single')
      if (leftTpl?.customFields?.length) {
        entries.push({ slotUid: `${slot.uid}-L`, template: leftTpl, positionLabel: copy.pageN(spec.leftPage) })
      }
      const rightTpl = getTemplate(slot.rightTemplateId, 'single')
      if (rightTpl?.customFields?.length) {
        entries.push({ slotUid: `${slot.uid}-R`, template: rightTpl, positionLabel: copy.pageN(spec.rightPage) })
      }
      return
    }
    const tpl = getTemplate(slot.templateId, 'spread')
    if (tpl?.customFields?.length) {
      entries.push({
        slotUid: slot.uid,
        template: tpl,
        positionLabel: copy.connectedSpreadTitle(spec.spreadNumber, spec.leftPage, spec.rightPage),
      })
    }
  })
  const backTpl = getTemplate(backSlot.templateId, 'back')
  if (backTpl?.customFields?.length) {
    entries.push({ slotUid: backSlot.uid, template: backTpl, positionLabel: `${copy.backCover} · ${copy.pageN(pageCount)}` })
  }
  return entries
}

export function buildCustomMagazineSections({ frontSlot, spreadSlots, backSlot, spreads, pageCount, textsBySlot, photosBySlot, getTemplate }) {
  const sections = []
  const readFields = (slotUid, tpl) => {
    const textMap = textsBySlot[slotUid] || {}
    const nameField = tpl?.customFields?.find((f) => f.id === FIELD_KEYS.NAME)
    const notesField = tpl?.customFields?.find((f) => f.id === FIELD_KEYS.NOTES)
    return {
      nameEnabled: Boolean(tpl?.enableNameField),
      nameLabel: nameField?.label || 'Name',
      nameValue: String(textMap[FIELD_KEYS.NAME] || '').trim(),
      notesEnabled: Boolean(tpl?.enableNotesField),
      notesLabel: notesField?.label || 'Notes',
      notesValue: String(textMap[FIELD_KEYS.NOTES] || '').trim(),
    }
  }
  const readPhotoNames = (slotUid) => (photosBySlot[slotUid] || []).map((p) => p?.name).filter(Boolean)

  const pushSingleLike = (slotUid, sectionType, positionLabel, pageNum, tpl, defaultCategory, defaultCategoryLabel) => {
    const photoNames = readPhotoNames(slotUid)
    sections.push({
      slotUid,
      sectionType,
      positionLabel,
      pageNumbers: [pageNum],
      isTwoPageSpread: false,
      templateId: tpl.id,
      templateName: tpl.title,
      category: tpl.category || defaultCategory,
      categoryLabel: tpl.categoryLabel || defaultCategoryLabel,
      image: tpl.image || '',
      photoCount: photoNames.length,
      photoNames,
      ...readFields(slotUid, tpl),
    })
  }

  const frontTpl = getTemplate(frontSlot.templateId, 'front')
  if (frontTpl) {
    pushSingleLike(frontSlot.uid, 'front', 'Page 1 · Front Cover', 1, frontTpl, 'front_cover', 'Front Cover')
  }

  spreads.forEach((spec) => {
    const slot = spreadSlots[spec.spreadIndex]
    if (!slot) return
    if (slot.mode === 'single-pair') {
      const leftTpl = getTemplate(slot.leftTemplateId, 'single')
      if (leftTpl) pushSingleLike(`${slot.uid}-L`, 'single', `Page ${spec.leftPage} · Single Page`, spec.leftPage, leftTpl, 'single_page', 'Single Page')
      const rightTpl = getTemplate(slot.rightTemplateId, 'single')
      if (rightTpl) pushSingleLike(`${slot.uid}-R`, 'single', `Page ${spec.rightPage} · Single Page`, spec.rightPage, rightTpl, 'single_page', 'Single Page')
      return
    }
    const spreadTpl = getTemplate(slot.templateId, 'spread')
    if (spreadTpl) {
      const photoNames = readPhotoNames(slot.uid)
      sections.push({
        slotUid: slot.uid,
        sectionType: 'connected_spread',
        positionLabel: `Pages ${spec.leftPage}–${spec.rightPage} · Connected 2-Page Spread`,
        pageNumbers: [spec.leftPage, spec.rightPage],
        isTwoPageSpread: true,
        templateId: spreadTpl.id,
        templateName: spreadTpl.title,
        category: spreadTpl.category || 'connected_spread',
        categoryLabel: spreadTpl.categoryLabel || 'Connected Two-Page Spread',
        spreadImageMode: spreadTpl.spreadImageMode || 'combined',
        image: spreadTpl.image || '',
        leftImage: spreadTpl.leftPage?.image || '',
        rightImage: spreadTpl.rightPage?.image || '',
        photoCount: photoNames.length,
        photoNames,
        ...readFields(slot.uid, spreadTpl),
      })
    }
  })

  const backTpl = getTemplate(backSlot.templateId, 'back')
  if (backTpl) {
    pushSingleLike(backSlot.uid, 'back', `Page ${pageCount} · Back Cover`, pageCount, backTpl, 'back_cover', 'Back Cover')
  }

  return sections
}
