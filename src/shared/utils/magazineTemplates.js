// Shared dynamic schema, categories, sorting, and builder-adapter helpers for
// Build Your Own Magazine templates managed from Admin → Magazine templates.
//
// Categories:
//   - front_cover       -> Page 1 ONLY (role: 'front', pageSpan: 1)
//   - connected_spread  -> Valid Connected Spreads 2–3, 4–5, 6–7, ... ONLY (role: 'spread', pageSpan: 2)
//   - back_cover        -> Final Page N ONLY (role: 'back', pageSpan: 1)
//   - single_page       -> Single interior page 2..N-1 (role: 'single', pageSpan: 1)
//   - other             -> Custom admin-named category mapped to an explicit valid page position

export const TEMPLATE_CATEGORY_IDS = {
  FRONT_COVER: 'front_cover',
  CONNECTED_SPREAD: 'connected_spread',
  BACK_COVER: 'back_cover',
  SINGLE_PAGE: 'single_page',
  OTHER: 'other',
}

export const TEMPLATE_CATEGORIES = [
  {
    id: TEMPLATE_CATEGORY_IDS.FRONT_COVER,
    label: 'Front Cover Template',
    labelBn: 'ফ্রন্ট কভার টেমপ্লেট',
    shortLabel: 'Front Cover',
    positionLabel: 'Page 1 · Front Cover Only',
    positionLabelBn: 'পেজ ১ · শুধুমাত্র ফ্রন্ট কভার',
    defaultRole: 'front',
    pageSpan: 1,
    isTwoPageSpread: false,
    description: 'Appears exclusively for Page 1 (Front Cover).',
  },
  {
    id: TEMPLATE_CATEGORY_IDS.CONNECTED_SPREAD,
    label: 'Connected Two-Page Spread Template',
    labelBn: 'কানেক্টেড ২-পৃষ্ঠা স্প্রেড টেমপ্লেট',
    shortLabel: 'Connected Spread (2p)',
    positionLabel: 'Pages 2–3, 4–5, 6–7… · Connected 2-Page Spread',
    positionLabelBn: 'পেজ ২–৩, ৪–৫, ৬–৭… · কানেক্টেড স্প্রেড',
    defaultRole: 'spread',
    pageSpan: 2,
    isTwoPageSpread: true,
    description: 'Locked across two facing pages (2–3, 4–5, 6–7…). Never placed on split positions like 3–4.',
  },
  {
    id: TEMPLATE_CATEGORY_IDS.BACK_COVER,
    label: 'Back Cover / End Page Template',
    labelBn: 'ব্যাক কভার / শেষ পৃষ্ঠা টেমপ্লেট',
    shortLabel: 'Back Cover',
    positionLabel: 'Final Page N · Back Cover Only',
    positionLabelBn: 'শেষ পৃষ্ঠা · শুধুমাত্র ব্যাক কভার',
    defaultRole: 'back',
    pageSpan: 1,
    isTwoPageSpread: false,
    description: 'Appears exclusively for the final page (Page 4, 8, 12, …).',
  },
  {
    id: TEMPLATE_CATEGORY_IDS.SINGLE_PAGE,
    label: 'Single Page Template',
    labelBn: 'সিঙ্গেল পেজ টেমপ্লেট',
    shortLabel: 'Single Page',
    positionLabel: 'Inside Single Page (Left or Right)',
    positionLabelBn: 'ভেতরের সিঙ্গেল পেজ (বাম বা ডান)',
    defaultRole: 'single',
    pageSpan: 1,
    isTwoPageSpread: false,
    description: 'Optional single interior page used when a customer chooses two separate single pages inside a spread.',
  },
  {
    id: TEMPLATE_CATEGORY_IDS.OTHER,
    label: 'Other Category',
    labelBn: 'অন্যান্য ক্যাটাগরি',
    shortLabel: 'Other Category',
    positionLabel: 'Custom Category · Admin-Defined Position',
    positionLabelBn: 'কাস্টম ক্যাটাগরি · নির্ধারিত পজিশন',
    defaultRole: 'spread',
    pageSpan: 2,
    isTwoPageSpread: true,
    description: 'Create any custom template category (e.g. Dedication, Timeline, Collage) and assign its exact page position.',
  },
]

export const TEMPLATE_CATEGORY_BY_ID = Object.fromEntries(
  TEMPLATE_CATEGORIES.map((category) => [category.id, category]),
)

export const TARGET_POSITION_OPTIONS = [
  { role: 'front', label: 'Front Cover (Page 1)', pageSpan: 1 },
  { role: 'spread', label: 'Connected 2-Page Spread (Pages 2–3, 4–5…)', pageSpan: 2 },
  { role: 'back', label: 'Back Cover / End Page (Final Page N)', pageSpan: 1 },
  { role: 'single', label: 'Inside Single Page (Left or Right)', pageSpan: 1 },
]

const VALID_ROLES = new Set(['front', 'spread', 'back', 'single'])

export const DEFAULT_TEMPLATE_PALETTE = {
  bg: '#FFFDFD',
  surface: '#FBF3F5',
  accent: '#512E30',
  ink: '#2A1A1C',
  muted: '#7A5B60',
  border: '#EADCE0',
}

export const FIELD_KEYS = {
  NAME: 'custom_name',
  NOTES: 'custom_notes',
}

export const DEFAULT_MAGAZINE_BUILDER_CONFIG = {
  allowDuplicateTemplates: true,
}

export function normalizeMagazineBuilderConfig(raw = {}) {
  return {
    allowDuplicateTemplates: raw?.allowDuplicateTemplates !== false,
  }
}

export function resolveTemplateRole(category, targetRole) {
  if (category === TEMPLATE_CATEGORY_IDS.FRONT_COVER) return 'front'
  if (category === TEMPLATE_CATEGORY_IDS.CONNECTED_SPREAD) return 'spread'
  if (category === TEMPLATE_CATEGORY_IDS.BACK_COVER) return 'back'
  if (category === TEMPLATE_CATEGORY_IDS.SINGLE_PAGE) return 'single'
  return VALID_ROLES.has(targetRole) ? targetRole : 'spread'
}

export function positionBadgeForTemplate(template) {
  const role = resolveTemplateRole(template?.category, template?.targetRole || template?.role)
  if (role === 'front') return 'Page 1 · Front Cover'
  if (role === 'spread') return 'Pages 2–3, 4–5, 6–7… · Connected 2-Page Spread'
  if (role === 'back') return 'Final Page N · Back Cover'
  return 'Inside Single Page (Left or Right)'
}

export function categoryDisplayName(template) {
  if (template?.category === TEMPLATE_CATEGORY_IDS.OTHER) {
    return String(template?.customCategoryName || '').trim() || 'Other Category'
  }
  return TEMPLATE_CATEGORY_BY_ID[template?.category]?.label || 'Template'
}

function clampInt(raw, min, max, fallback) {
  const n = Number(raw)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, Math.round(n)))
}

export function createBlankMagazineTemplate(category = TEMPLATE_CATEGORY_IDS.FRONT_COVER, sortOrder = 10) {
  const role = resolveTemplateRole(category, category === TEMPLATE_CATEGORY_IDS.OTHER ? 'spread' : undefined)
  const isSpread = role === 'spread'
  return {
    id: '',
    name: '',
    nameBn: '',
    category,
    customCategoryName: '',
    targetRole: role,
    role,
    isTwoPageSpread: isSpread,
    pageSpan: isSpread ? 2 : 1,
    spreadImageMode: 'combined', // 'combined' (1 wide spread image) | 'split' (leftImage + rightImage)
    image: '',
    leftImage: '',
    rightImage: '',
    themeTag: '',
    photoCount: isSpread ? 2 : 1,
    enableNameField: false,
    nameFieldLabel: '',
    nameFieldPlaceholder: '',
    enableNotesField: false,
    notesFieldLabel: '',
    notesFieldPlaceholder: '',
    active: true,
    sortOrder,
    createdAt: '',
    updatedAt: '',
  }
}

export function normalizeMagazineTemplate(raw = {}, fallbackIndex = 0) {
  const category = TEMPLATE_CATEGORY_BY_ID[raw.category]
    ? raw.category
    : raw.role === 'front'
      ? TEMPLATE_CATEGORY_IDS.FRONT_COVER
      : raw.role === 'back'
        ? TEMPLATE_CATEGORY_IDS.BACK_COVER
        : raw.role === 'single'
          ? TEMPLATE_CATEGORY_IDS.SINGLE_PAGE
          : TEMPLATE_CATEGORY_IDS.CONNECTED_SPREAD

  const role = resolveTemplateRole(category, raw.targetRole || raw.role)
  const isSpread = role === 'spread'
  const spreadImageMode = isSpread && raw.spreadImageMode === 'split' ? 'split' : 'combined'
  const sortOrder = Number.isFinite(Number(raw.sortOrder))
    ? Number(raw.sortOrder)
    : (fallbackIndex + 1) * 10

  const photoCount = clampInt(raw.photoCount, 0, 12, isSpread ? 2 : 1)

  return {
    id: String(raw.id || '').trim(),
    name: String(raw.name || '').trim(),
    nameBn: String(raw.nameBn || '').trim(),
    category,
    customCategoryName: category === TEMPLATE_CATEGORY_IDS.OTHER ? String(raw.customCategoryName || '').trim() : '',
    targetRole: role,
    role,
    isTwoPageSpread: isSpread,
    pageSpan: isSpread ? 2 : 1,
    spreadImageMode,
    image: String(raw.image || '').trim(),
    leftImage: spreadImageMode === 'split' ? String(raw.leftImage || '').trim() : '',
    rightImage: spreadImageMode === 'split' ? String(raw.rightImage || '').trim() : '',
    themeTag: String(raw.themeTag || '').trim(),
    photoCount,
    enableNameField: Boolean(raw.enableNameField),
    nameFieldLabel: String(raw.nameFieldLabel || '').trim(),
    nameFieldPlaceholder: String(raw.nameFieldPlaceholder || '').trim(),
    enableNotesField: Boolean(raw.enableNotesField),
    notesFieldLabel: String(raw.notesFieldLabel || '').trim(),
    notesFieldPlaceholder: String(raw.notesFieldPlaceholder || '').trim(),
    active: raw.active !== false,
    sortOrder,
    createdAt: raw.createdAt || '',
    updatedAt: raw.updatedAt || '',
  }
}

export function sortMagazineTemplates(items = []) {
  return [...items]
    .map((item, idx) => normalizeMagazineTemplate(item, idx))
    .sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder
      return String(a.createdAt || a.name).localeCompare(String(b.createdAt || b.name))
    })
}

export function validateMagazineTemplate(raw) {
  const tpl = normalizeMagazineTemplate(raw)
  if (!tpl.name) return 'Enter a template name.'
  if (tpl.category === TEMPLATE_CATEGORY_IDS.OTHER && !tpl.customCategoryName) {
    return 'Enter a custom category name for this template.'
  }
  if (tpl.isTwoPageSpread && tpl.spreadImageMode === 'split') {
    if (!tpl.leftImage || !tpl.rightImage) {
      return 'Upload both Left Page and Right Page images for this connected spread.'
    }
  } else if (!tpl.image) {
    return 'Upload a template image or design file.'
  }
  if (!Number.isFinite(Number(tpl.sortOrder)) || Number(tpl.sortOrder) < 0) {
    return 'Sorting position must be 0 or greater.'
  }
  return ''
}

function buildPhotoSlotsForCustom(count, prefix = '') {
  return Array.from({ length: Math.max(0, count) }, (_, i) => ({
    id: `${prefix}p${i + 1}`,
    label: `Photo ${i + 1}`,
    labelBn: `ছবি ${i + 1}`,
  }))
}

function buildCustomInputFields(tpl) {
  const fields = []
  if (tpl.enableNameField) {
    fields.push({
      id: FIELD_KEYS.NAME,
      kind: 'name',
      label: tpl.nameFieldLabel || 'Name',
      labelBn: tpl.nameFieldLabel || 'নাম',
      placeholder: tpl.nameFieldPlaceholder || 'Enter name for this page…',
      placeholderBn: tpl.nameFieldPlaceholder || 'এই পেজের জন্য নাম লিখুন…',
    })
  }
  if (tpl.enableNotesField) {
    fields.push({
      id: FIELD_KEYS.NOTES,
      kind: 'notes',
      label: tpl.notesFieldLabel || 'Notes',
      labelBn: tpl.notesFieldLabel || 'নোট / নির্দেশনা',
      placeholder: tpl.notesFieldPlaceholder || 'Add notes or custom text for this template…',
      placeholderBn: tpl.notesFieldPlaceholder || 'এই টেমপ্লেটের জন্য নোট বা লেখা দিন…',
    })
  }
  return fields
}

/**
 * Converts a dynamic Admin-uploaded template record into the exact shape consumed
 * by MixMagazinePage, PageArtwork, SpreadArtwork, and MixFlipbook.
 */
export function toBuilderTemplate(raw) {
  const tpl = normalizeMagazineTemplate(raw)
  const themeLabel = tpl.themeTag || categoryDisplayName(tpl)
  const themeId = themeLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom'
  const customFields = buildCustomInputFields(tpl)

  if (tpl.role === 'spread') {
    const leftCount = Math.ceil(tpl.photoCount / 2)
    const rightCount = Math.floor(tpl.photoCount / 2)
    const isCombined = tpl.spreadImageMode !== 'split'
    const leftPhotoSlots = buildPhotoSlotsForCustom(leftCount, 'L-')
    const rightPhotoSlots = buildPhotoSlotsForCustom(rightCount, 'R-')

    return {
      id: tpl.id,
      isCustomTemplate: true,
      role: 'spread',
      pageSpan: 2,
      isTwoPageSpread: true,
      category: tpl.category,
      customCategoryName: tpl.customCategoryName,
      categoryLabel: categoryDisplayName(tpl),
      magazineId: themeId,
      magazineName: themeLabel,
      magazineNameBn: themeLabel,
      palette: DEFAULT_TEMPLATE_PALETTE,
      title: tpl.name,
      titleBn: tpl.nameBn || tpl.name,
      photoCount: tpl.photoCount,
      sortOrder: tpl.sortOrder,
      active: tpl.active,
      enableNameField: tpl.enableNameField,
      enableNotesField: tpl.enableNotesField,
      customFields,
      spreadImageMode: tpl.spreadImageMode,
      image: tpl.image,
      leftPage: {
        id: `${tpl.id}-L`,
        isCustomTemplate: true,
        role: 'spread-left',
        connectedSide: 'left',
        imageCropSide: isCombined ? 'left' : '',
        image: isCombined ? tpl.image : tpl.leftImage,
        magazineId: themeId,
        magazineName: themeLabel,
        magazineNameBn: themeLabel,
        palette: DEFAULT_TEMPLATE_PALETTE,
        title: `${tpl.name} (Left)`,
        titleBn: `${tpl.nameBn || tpl.name} (বাম)`,
        photoSlots: leftPhotoSlots,
        textSlots: [],
      },
      rightPage: {
        id: `${tpl.id}-R`,
        isCustomTemplate: true,
        role: 'spread-right',
        connectedSide: 'right',
        imageCropSide: isCombined ? 'right' : '',
        image: isCombined ? tpl.image : tpl.rightImage,
        magazineId: themeId,
        magazineName: themeLabel,
        magazineNameBn: themeLabel,
        palette: DEFAULT_TEMPLATE_PALETTE,
        title: `${tpl.name} (Right)`,
        titleBn: `${tpl.nameBn || tpl.name} (ডান)`,
        photoSlots: rightPhotoSlots,
        textSlots: [],
      },
    }
  }

  return {
    id: tpl.id,
    isCustomTemplate: true,
    role: tpl.role,
    pageSpan: 1,
    isTwoPageSpread: false,
    category: tpl.category,
    customCategoryName: tpl.customCategoryName,
    categoryLabel: categoryDisplayName(tpl),
    magazineId: themeId,
    magazineName: themeLabel,
    magazineNameBn: themeLabel,
    palette: DEFAULT_TEMPLATE_PALETTE,
    title: tpl.name,
    titleBn: tpl.nameBn || tpl.name,
    image: tpl.image,
    photoCount: tpl.photoCount,
    photoSlots: buildPhotoSlotsForCustom(tpl.photoCount),
    textSlots: [],
    sortOrder: tpl.sortOrder,
    active: tpl.active,
    enableNameField: tpl.enableNameField,
    enableNotesField: tpl.enableNotesField,
    customFields,
  }
}

export function reorderTemplatesInGroup(allTemplates, templateId, direction) {
  const sorted = sortMagazineTemplates(allTemplates)
  const target = sorted.find((item) => item.id === templateId)
  if (!target) return sorted

  const sameGroup = sorted.filter((item) => item.category === target.category)
  const groupIdx = sameGroup.findIndex((item) => item.id === templateId)
  const swapIdx = groupIdx + direction
  if (groupIdx === -1 || swapIdx < 0 || swapIdx >= sameGroup.length) return sorted

  const reorderedGroup = [...sameGroup]
  const [moved] = reorderedGroup.splice(groupIdx, 1)
  reorderedGroup.splice(swapIdx, 0, moved)

  // Re-assign clean sequential sortOrder values within this category group (10, 20, 30, ...)
  const orderById = new Map(reorderedGroup.map((item, idx) => [item.id, (idx + 1) * 10]))
  return sorted
    .map((item) => (orderById.has(item.id) ? { ...item, sortOrder: orderById.get(item.id) } : item))
    .sort((a, b) => a.sortOrder - b.sortOrder)
}
