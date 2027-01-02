import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  getOrderSettings,
  magazineBuilderConfigApi,
  magazineTemplatesApi,
  ordersApi,
} from '../../shared/services/contentService'
import { auth, firebaseConfigured } from '../../shared/services/firebaseClient'
import { formatPrice } from '../../shared/utils/format'
import {
  DEFAULT_MAGAZINE_BUILDER_CONFIG,
  toBuilderTemplate,
} from '../../shared/utils/magazineTemplates'
import { photoStore } from '../order/lib/photoStore'
import {
  checkDate,
  earliestDays,
  fromISO,
  longDate,
  orderingDay,
  rushSentence,
  toISO,
} from '../order/lib/pricing'
import {
  buildPageStructure,
  canPlaceTemplateAt,
  createInitialSlots,
  normalizePageCount,
  reorderSpreadSlots,
  resizeSpreadSlots,
  spreadCountForPages,
} from './magazineStructure'
import {
  MIX_COPY,
  MIX_DEFAULT_PAGES,
  MIX_MAX_PAGES,
  MIX_MIN_PAGES,
  MIX_PAGE_STEP,
  priceForMixPages,
} from './mixCatalog'
import {
  DRAFT_STORAGE_KEY,
  LANG_STORAGE_KEY,
  buildCustomMagazineSections,
  buildFlipbookPages,
  collectPreviewCustomFields,
  createPhotoEntry,
  loadInitialMixDraft,
  makeUid,
  normalizeSpreadSlot,
  readStoredJson,
  writeStoredJson,
} from './mixHelpers'
import MixHeader from './components/MixHeader'
import MixTemplateStep from './components/MixTemplateStep'
import MixPreviewStep from './components/MixPreviewStep'
import MixOrderStep from './components/MixOrderStep'
import MixOrderConfirmation from './components/MixOrderConfirmation'
import MixTemplatePickerDrawer from './components/MixTemplatePickerDrawer'

export default function MixMagazinePage() {
  const [lang, setLang] = useState(() => (readStoredJson(LANG_STORAGE_KEY, 'en') === 'bn' ? 'bn' : 'en'))
  const copy = MIX_COPY[lang]

  const [adminTemplates, setAdminTemplates] = useState([])
  const [templatesLoading, setTemplatesLoading] = useState(true)
  const [builderConfig, setBuilderConfig] = useState(DEFAULT_MAGAZINE_BUILDER_CONFIG)
  const [orderSettings, setOrderSettings] = useState(null)

  useEffect(() => {
    let mounted = true
    const loadTemplates = () => {
      Promise.all([
        magazineTemplatesApi.list().catch(() => []),
        magazineBuilderConfigApi.get().catch(() => DEFAULT_MAGAZINE_BUILDER_CONFIG),
        getOrderSettings().catch(() => null),
      ])
        .then(([items, cfg, settings]) => {
          if (!mounted) return
          if (Array.isArray(items)) setAdminTemplates(items)
          if (cfg) setBuilderConfig(cfg)
          if (settings) setOrderSettings(settings)
        })
        .finally(() => {
          if (mounted) setTemplatesLoading(false)
        })
    }
    loadTemplates()
    const onStorage = (event) => {
      if (!event.key || event.key.includes('magazineTemplates') || event.key.includes('magazineBuilderConfig')) {
        loadTemplates()
      }
    }
    window.addEventListener('storage', onStorage)
    return () => {
      mounted = false
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  // Strictly Admin-driven active template catalog (zero hardcoded/dummy fallbacks).
  const catalog = useMemo(() => {
    const converted = adminTemplates.map(toBuilderTemplate).filter((tpl) => tpl.active)
    const front = converted.filter((tpl) => tpl.role === 'front')
    const spread = converted.filter((tpl) => tpl.role === 'spread')
    const single = converted.filter((tpl) => tpl.role === 'single')
    const back = converted.filter((tpl) => tpl.role === 'back')
    const byId = Object.fromEntries([...front, ...spread, ...single, ...back].map((tpl) => [tpl.id, tpl]))
    return { front, spread, single, back, byId }
  }, [adminTemplates])

  const initialDraft = useMemo(() => loadInitialMixDraft(), [])
  const [step, setStep] = useState('mix') // 'mix' | 'preview' | 'order' | 'done'
  const [pageCount, setPageCount] = useState(initialDraft.pageCount)
  const [frontSlot, setFrontSlot] = useState(initialDraft.frontSlot)
  const [spreadSlots, setSpreadSlots] = useState(initialDraft.spreadSlots)
  const [backSlot, setBackSlot] = useState(initialDraft.backSlot)
  const [textsBySlot, setTextsBySlot] = useState(initialDraft.textsBySlot)
  const [photosBySlot, setPhotosBySlot] = useState({})
  const [customer, setCustomer] = useState(initialDraft.customer)

  const [pickerTarget, setPickerTarget] = useState(null)
  const [filterMagId, setFilterMagId] = useState('all')
  const [flashTargetKey, setFlashTargetKey] = useState('')
  const [shrinkArmed, setShrinkArmed] = useState(false)
  const [toast, setToast] = useState('')
  const [orderId, setOrderId] = useState('')
  const [confirmedOrder, setConfirmedOrder] = useState(null)
  const [submittingOrder, setSubmittingOrder] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [showWaPreview, setShowWaPreview] = useState(false)

  const toastTimerRef = useRef(null)
  const shrinkTimerRef = useRef(null)
  const createdUrlsRef = useRef(new Set())

  const showToast = useCallback((message) => {
    setToast(message)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2800)
  }, [])

  useEffect(() => writeStoredJson(LANG_STORAGE_KEY, lang), [lang])

  useEffect(() => {
    writeStoredJson(DRAFT_STORAGE_KEY, {
      version: 2,
      pageCount,
      frontSlot,
      spreadSlots,
      backSlot,
      textsBySlot,
      customer,
    })
  }, [pageCount, frontSlot, spreadSlots, backSlot, textsBySlot, customer])

  useEffect(() => () => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    if (shrinkTimerRef.current) window.clearTimeout(shrinkTimerRef.current)
    for (const url of createdUrlsRef.current) URL.revokeObjectURL?.(url)
    createdUrlsRef.current.clear()
  }, [])

  useEffect(() => {
    if (!pickerTarget) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setPickerTarget(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [pickerTarget])

  const getTemplate = useCallback(
    (id, expectedRole) => {
      if (!id) return null
      const tpl = catalog.byId[id] || null
      if (!tpl || (expectedRole && tpl.role !== expectedRole)) return null
      return tpl
    },
    [catalog.byId],
  )

  const isSpreadSlotComplete = useCallback(
    (slot) => {
      if (!slot) return false
      if (slot.mode === 'single-pair') {
        return Boolean(getTemplate(slot.leftTemplateId, 'single') && getTemplate(slot.rightTemplateId, 'single'))
      }
      return Boolean(getTemplate(slot.templateId, 'spread'))
    },
    [getTemplate],
  )

  const chosenPagesInSpreadSlot = useCallback(
    (slot) => {
      if (!slot) return 0
      if (slot.mode === 'single-pair') {
        return (getTemplate(slot.leftTemplateId, 'single') ? 1 : 0) + (getTemplate(slot.rightTemplateId, 'single') ? 1 : 0)
      }
      return getTemplate(slot.templateId, 'spread') ? 2 : 0
    },
    [getTemplate],
  )

  const structure = useMemo(() => buildPageStructure(pageCount), [pageCount])
  const price = priceForMixPages(pageCount)
  const effectiveSettings = useMemo(
    () => ({
      insideDhakaCharge: Number(orderSettings?.insideDhakaCharge ?? orderSettings?.delivery?.insideDhaka ?? 70),
      outsideDhakaCharge: Number(orderSettings?.outsideDhakaCharge ?? orderSettings?.delivery?.outsideDhaka ?? 120),
      cutoffHour: Number(orderSettings?.cutoffHour ?? 18),
      rushRules: typeof orderSettings?.rushRules === 'string' ? orderSettings.rushRules : '1 | 100\n2 | 50',
    }),
    [orderSettings],
  )
  const insideDeliveryFee = effectiveSettings.insideDhakaCharge
  const outsideDeliveryFee = effectiveSettings.outsideDhakaCharge
  const deliveryCharge = customer.area === 'outside' ? outsideDeliveryFee : insideDeliveryFee
  const minDeliveryDate = useMemo(() => {
    const base = fromISO(orderingDay(new Date(), effectiveSettings.cutoffHour))
    base.setDate(base.getDate() + earliestDays(customer.area))
    return toISO(base)
  }, [customer.area, effectiveSettings.cutoffHour])
  const dateStatus = useMemo(
    () => (customer.deliveryDate ? checkDate(customer.deliveryDate, customer.area, effectiveSettings) : null),
    [customer.deliveryDate, customer.area, effectiveSettings],
  )
  const rushCharge = dateStatus?.allowed ? dateStatus.rush : 0
  const rushHelpText = useMemo(() => rushSentence(effectiveSettings, formatPrice), [effectiveSettings])
  const grandTotal = price + deliveryCharge + rushCharge
  const nextTierPrice = pageCount < MIX_MAX_PAGES ? priceForMixPages(pageCount + MIX_PAGE_STEP) : null

  const filledSpreadsCount = useMemo(
    () => spreadSlots.filter((slot) => isSpreadSlotComplete(slot)).length,
    [spreadSlots, isSpreadSlotComplete],
  )
  const chosenPagesCount =
    (getTemplate(frontSlot.templateId, 'front') ? 1 : 0) +
    spreadSlots.reduce((sum, slot) => sum + chosenPagesInSpreadSlot(slot), 0) +
    (getTemplate(backSlot.templateId, 'back') ? 1 : 0)
  const completionPct = pageCount > 0 ? Math.round((chosenPagesCount / pageCount) * 100) : 0

  const usedTemplateIds = useMemo(
    () =>
      new Set(
        [
          frontSlot.templateId,
          ...spreadSlots.flatMap((s) => (s.mode === 'single-pair' ? [s.leftTemplateId, s.rightTemplateId] : [s.templateId])),
          backSlot.templateId,
        ].filter((id) => Boolean(id && catalog.byId[id])),
      ),
    [frontSlot.templateId, spreadSlots, backSlot.templateId, catalog.byId],
  )

  const uploadedPhotosCount = useMemo(() => {
    let count = getTemplate(frontSlot.templateId, 'front') ? (photosBySlot[frontSlot.uid] || []).length : 0
    for (const slot of spreadSlots) {
      if (slot.mode === 'single-pair') {
        if (getTemplate(slot.leftTemplateId, 'single')) count += (photosBySlot[`${slot.uid}-L`] || []).length
        if (getTemplate(slot.rightTemplateId, 'single')) count += (photosBySlot[`${slot.uid}-R`] || []).length
      } else if (getTemplate(slot.templateId, 'spread')) {
        count += (photosBySlot[slot.uid] || []).length
      }
    }
    if (getTemplate(backSlot.templateId, 'back')) count += (photosBySlot[backSlot.uid] || []).length
    return count
  }, [frontSlot, spreadSlots, backSlot, photosBySlot, getTemplate])

  const setExactPageCount = (targetCount) => {
    const nextCount = normalizePageCount(targetCount)
    if (nextCount === pageCount) return
    const nextSpreadTotal = spreadCountForPages(nextCount)
    if (nextSpreadTotal < spreadSlots.length) {
      const hasFilled = spreadSlots.slice(nextSpreadTotal).some((slot) => chosenPagesInSpreadSlot(slot) > 0)
      if (hasFilled && !shrinkArmed) {
        setShrinkArmed(true)
        showToast(copy.shrinkConfirm)
        if (shrinkTimerRef.current) window.clearTimeout(shrinkTimerRef.current)
        shrinkTimerRef.current = window.setTimeout(() => setShrinkArmed(false), 4000)
        return
      }
    }
    setShrinkArmed(false)
    setSpreadSlots((current) => resizeSpreadSlots(current, nextCount, makeUid).map(normalizeSpreadSlot))
    setPageCount(nextCount)
    setPickerTarget((current) =>
      (current?.type === 'spread' || current?.type === 'single') && current.spreadIndex >= nextSpreadTotal ? null : current,
    )
  }

  const swapPairPages = (spreadIndex) => {
    const slot = spreadSlots[spreadIndex]
    if (!slot || slot.mode !== 'single-pair') return
    setSpreadSlots((current) =>
      current.map((s, idx) =>
        idx === spreadIndex ? { ...s, leftTemplateId: s.rightTemplateId, rightTemplateId: s.leftTemplateId } : s,
      ),
    )
    const leftKey = `${slot.uid}-L`
    const rightKey = `${slot.uid}-R`
    setPhotosBySlot((current) => ({ ...current, [leftKey]: current[rightKey] || [], [rightKey]: current[leftKey] || [] }))
    setTextsBySlot((current) => ({ ...current, [leftKey]: current[rightKey] || {}, [rightKey]: current[leftKey] || {} }))
  }

  const openPicker = (target) => {
    setFilterMagId('all')
    setPickerTarget(target)
  }

  const pickerSourceTemplates = useMemo(() => {
    if (!pickerTarget) return []
    if (pickerTarget.type === 'front') return catalog.front
    if (pickerTarget.type === 'back') return catalog.back
    if (pickerTarget.type === 'single') return catalog.single
    return catalog.spread
  }, [pickerTarget, catalog])

  const pickerThemes = useMemo(() => {
    const seen = new Map()
    pickerSourceTemplates.forEach((tpl) => {
      if (!tpl.magazineId || seen.has(tpl.magazineId)) return
      seen.set(tpl.magazineId, {
        id: tpl.magazineId,
        name: tpl.magazineName || tpl.categoryLabel || 'Custom',
        nameBn: tpl.magazineNameBn || tpl.magazineName || 'কাস্টম',
        palette: tpl.palette || { accent: '#512E30' },
      })
    })
    return [...seen.values()]
  }, [pickerSourceTemplates])

  const pickerTemplates = useMemo(
    () => (pickerTarget ? pickerSourceTemplates.filter((tpl) => filterMagId === 'all' || tpl.magazineId === filterMagId) : []),
    [pickerTarget, pickerSourceTemplates, filterMagId],
  )

  const isTemplateUsedElsewhere = useCallback(
    (templateId, target) => {
      if (!templateId || !target) return false
      if (target.type !== 'front' && frontSlot.templateId === templateId) return true
      if (target.type !== 'back' && backSlot.templateId === templateId) return true
      for (let i = 0; i < spreadSlots.length; i += 1) {
        const s = spreadSlots[i]
        if (!s) continue
        if (s.mode === 'single-pair') {
          if (!(target.type === 'single' && target.spreadIndex === i && target.side === 'left') && s.leftTemplateId === templateId) return true
          if (!(target.type === 'single' && target.spreadIndex === i && target.side === 'right') && s.rightTemplateId === templateId) return true
        } else if (!(target.type === 'spread' && target.spreadIndex === i) && s.templateId === templateId) {
          return true
        }
      }
      return false
    },
    [frontSlot.templateId, backSlot.templateId, spreadSlots],
  )

  const assignTemplateToPicker = (templateId) => {
    if (!pickerTarget) return
    const template = catalog.byId[templateId]
    const spec = pickerTarget.type === 'spread' || pickerTarget.type === 'single' ? structure.spreads[pickerTarget.spreadIndex] : null
    const singlePageNum = pickerTarget.type === 'single' && spec ? (pickerTarget.side === 'left' ? spec.leftPage : spec.rightPage) : undefined
    const targetSpec =
      pickerTarget.type === 'front'
        ? { type: 'front', pageNumber: 1, totalPages: pageCount }
        : pickerTarget.type === 'back'
          ? { type: 'back', pageNumber: pageCount, totalPages: pageCount }
          : pickerTarget.type === 'single'
            ? { type: 'single', pageNumber: singlePageNum, totalPages: pageCount }
            : { type: 'spread', leftPage: spec?.leftPage, rightPage: spec?.rightPage, totalPages: pageCount }

    if (!canPlaceTemplateAt(template, targetSpec)) {
      showToast(copy.invalidPlacement)
      return
    }
    if (!builderConfig.allowDuplicateTemplates && isTemplateUsedElsewhere(template.id, pickerTarget)) {
      showToast(lang === 'bn' ? 'এই টেমপ্লেটটি অন্য সেকশনে ইতিমধ্যে ব্যবহার করা হয়েছে।' : 'This template is already used in another section.')
      return
    }

    if (pickerTarget.type === 'front') {
      setFrontSlot((cur) => ({ ...cur, templateId: template.id }))
      showToast(copy.addedToFront)
      setPickerTarget(null)
      return
    }
    if (pickerTarget.type === 'back') {
      setBackSlot((cur) => ({ ...cur, templateId: template.id }))
      showToast(copy.addedToBack(pageCount))
      setPickerTarget(null)
      return
    }
    if (pickerTarget.type === 'single') {
      const idx = pickerTarget.spreadIndex
      const field = pickerTarget.side === 'left' ? 'leftTemplateId' : 'rightTemplateId'
      const updatedSpreads = spreadSlots.map((slot, i) =>
        i === idx ? { ...slot, mode: 'single-pair', templateId: '', [field]: template.id } : slot,
      )
      setSpreadSlots(updatedSpreads)
      showToast(lang === 'bn' ? `পেজ ${singlePageNum}-এ সিঙ্গেল টেমপ্লেট বসানো হয়েছে ✓` : `Added to Page ${singlePageNum} ✓`)
      const flatTargets = []
      updatedSpreads.forEach((s, sIdx) => {
        if (s.mode === 'spread' && getTemplate(s.templateId, 'spread')) return
        flatTargets.push({ spreadIndex: sIdx, side: 'left', filled: Boolean(getTemplate(s.leftTemplateId, 'single')) })
        flatTargets.push({ spreadIndex: sIdx, side: 'right', filled: Boolean(getTemplate(s.rightTemplateId, 'single')) })
      })
      const currentPos = flatTargets.findIndex((item) => item.spreadIndex === idx && item.side === pickerTarget.side)
      const nextTarget =
        flatTargets.find((item, i) => i > currentPos && !item.filled) ||
        flatTargets.find((item, i) => i < currentPos && !item.filled)
      setPickerTarget(nextTarget ? { type: 'single', spreadIndex: nextTarget.spreadIndex, side: nextTarget.side } : null)
      return
    }

    const idx = pickerTarget.spreadIndex
    const updatedSpreads = spreadSlots.map((slot, i) =>
      i === idx ? { ...slot, mode: 'spread', templateId: template.id, leftTemplateId: '', rightTemplateId: '' } : slot,
    )
    setSpreadSlots(updatedSpreads)
    showToast(copy.addedToSpread(spec.leftPage, spec.rightPage))
    let nextEmpty = updatedSpreads.findIndex((s, i) => i > idx && !isSpreadSlotComplete(s))
    if (nextEmpty === -1) nextEmpty = updatedSpreads.findIndex((s, i) => i < idx && !isSpreadSlotComplete(s))
    setPickerTarget(nextEmpty !== -1 ? { type: 'spread', spreadIndex: nextEmpty } : null)
  }

  const handleQuickFillSample = () => {
    const firstFront = catalog.front[0]
    const firstBack = catalog.back[0]
    const hasInside = catalog.spread.length > 0 || catalog.single.length > 0
    if (!firstFront && !firstBack && !hasInside) {
      showToast(
        lang === 'bn'
          ? 'আগে Admin Panel → Magazine templates থেকে টেমপ্লেট আপলোড করুন।'
          : 'Upload active templates in Admin → Magazine templates first.',
      )
      return
    }
    if (firstFront) setFrontSlot((cur) => (getTemplate(cur.templateId, 'front') ? cur : { ...cur, templateId: firstFront.id }))
    if (hasInside) {
      setSpreadSlots((current) =>
        current.map((slot, index) => {
          if (isSpreadSlotComplete(slot)) return slot
          if ((slot.mode === 'single-pair' || catalog.spread.length === 0) && catalog.single.length > 0) {
            return {
              ...slot,
              mode: 'single-pair',
              templateId: '',
              leftTemplateId: getTemplate(slot.leftTemplateId, 'single') ? slot.leftTemplateId : catalog.single[index % catalog.single.length].id,
              rightTemplateId: getTemplate(slot.rightTemplateId, 'single')
                ? slot.rightTemplateId
                : catalog.single[(index + 1) % catalog.single.length].id,
            }
          }
          if (catalog.spread.length > 0) {
            return { ...slot, mode: 'spread', templateId: catalog.spread[index % catalog.spread.length].id }
          }
          return slot
        }),
      )
    }
    if (firstBack) setBackSlot((cur) => (getTemplate(cur.templateId, 'back') ? cur : { ...cur, templateId: firstBack.id }))
    showToast(copy.sampleFilled)
  }

  const handleClearAllSlots = () => {
    setFrontSlot((cur) => ({ ...cur, templateId: '' }))
    setSpreadSlots((current) =>
      current.map((slot) => ({ ...slot, mode: 'spread', templateId: '', leftTemplateId: '', rightTemplateId: '' })),
    )
    setBackSlot((cur) => ({ ...cur, templateId: '' }))
    setPhotosBySlot({})
    setTextsBySlot({})
    setShrinkArmed(false)
  }

  const flashMissingSlot = (key, elementId, message) => {
    setFlashTargetKey(key)
    showToast(message)
    document.getElementById(elementId)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
    window.setTimeout(() => setFlashTargetKey((cur) => (cur === key ? '' : cur)), 1800)
  }

  const handleContinueToPreview = () => {
    if (!getTemplate(frontSlot.templateId, 'front')) {
      return flashMissingSlot('front', 'mix-slot-front', copy.fillMissingToast(`${copy.frontCover} (${copy.pageN(1)})`))
    }
    const emptySpreadIdx = spreadSlots.findIndex((slot) => !isSpreadSlotComplete(slot))
    if (emptySpreadIdx !== -1) {
      const spec = structure.spreads[emptySpreadIdx]
      const key = `spread-${emptySpreadIdx}`
      return flashMissingSlot(key, `mix-${key}`, copy.fillMissingToast(copy.connectedSpreadTitle(spec.spreadNumber, spec.leftPage, spec.rightPage)))
    }
    if (!getTemplate(backSlot.templateId, 'back')) {
      return flashMissingSlot('back', 'mix-slot-back', copy.fillMissingToast(`${copy.backCover} (${copy.pageN(pageCount)})`))
    }
    setSubmitError('')
    setStep('preview')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDeliveryAreaChange = (nextArea) => {
    setCustomer((cur) => {
      let nextDate = cur.deliveryDate || ''
      if (nextDate && !checkDate(nextDate, nextArea, effectiveSettings).allowed) {
        nextDate = ''
        showToast(
          lang === 'bn'
            ? 'ডেলিভারি এরিয়া পরিবর্তনের কারণে নতুন ডেলিভারি তারিখ বেছে নিন।'
            : 'Please pick a new delivery date for this delivery area.',
        )
      }
      return { ...cur, area: nextArea, deliveryDate: nextDate }
    })
  }

  const handleAddSectionPhotos = (slotUid, fileList) => {
    const files = Array.from(fileList || [])
    if (!files.length) return
    const entries = files.map(createPhotoEntry)
    entries.forEach((entry) => {
      if (entry.url) createdUrlsRef.current.add(entry.url)
    })
    setPhotosBySlot((current) => ({ ...current, [slotUid]: [...(current[slotUid] || []), ...entries] }))

    entries.forEach((entry) => {
      if (!entry.url || typeof Image === 'undefined') return
      const img = new Image()
      img.onload = () => {
        const width = img.naturalWidth || 0
        const height = img.naturalHeight || 0
        const lowRes = width > 0 && height > 0 && (width < 600 || height < 600)
        if (!width && !height) return
        setPhotosBySlot((current) => {
          const list = current[slotUid]
          if (!Array.isArray(list)) return current
          return { ...current, [slotUid]: list.map((p) => (p.id === entry.id ? { ...p, width, height, lowRes } : p)) }
        })
      }
      img.src = entry.url
    })

    showToast(
      lang === 'bn' ? `${entries.length}টি ছবি যুক্ত হয়েছে ✓` : `Added ${entries.length} photo${entries.length === 1 ? '' : 's'} ✓`,
    )
  }

  const handleRemoveSectionPhoto = (slotUid, photoId) => {
    setPhotosBySlot((current) => ({ ...current, [slotUid]: (current[slotUid] || []).filter((p) => p.id !== photoId) }))
  }

  const updateSlotText = (slotUid, textSlotId, value) => {
    setTextsBySlot((current) => ({ ...current, [slotUid]: { ...(current[slotUid] || {}), [textSlotId]: value } }))
  }

  const flipbookPages = useMemo(
    () => buildFlipbookPages({ frontSlot, spreadSlots, backSlot, textsBySlot, getTemplate }),
    [frontSlot, spreadSlots, backSlot, textsBySlot, getTemplate],
  )

  const previewCustomFieldEntries = useMemo(
    () => collectPreviewCustomFields({ frontSlot, spreadSlots, backSlot, spreads: structure.spreads, pageCount, copy, getTemplate }),
    [frontSlot, spreadSlots, backSlot, structure.spreads, pageCount, copy, getTemplate],
  )

  const handleConfirmOrder = async () => {
    if (submittingOrder) return
    if (!customer.name.trim() || !customer.whatsapp.trim()) {
      setSubmitError(copy.fillContactToast)
      document.getElementById('mix-customer-details')?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
      return
    }
    if (!customer.deliveryDate || !dateStatus?.allowed) {
      setSubmitError(
        lang === 'bn'
          ? 'অনুগ্রহ করে ডেলিভারি তারিখ (কবে লাগবে) নির্বাচন করুন।'
          : 'Please choose when you need delivery (delivery date).',
      )
      document.getElementById('mix-delivery-date')?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
      return
    }
    setSubmittingOrder(true)
    setSubmitError('')

    try {
      const sections = buildCustomMagazineSections({
        frontSlot,
        spreadSlots,
        backSlot,
        spreads: structure.spreads,
        pageCount,
        textsBySlot,
        photosBySlot,
        getTemplate,
      })
      const frontSection = sections.find((s) => s.sectionType === 'front')

      const collectedPhotos = []
      const pushSlotPhotos = (slotUid, positionTag) => {
        ;(photosBySlot[slotUid] || []).forEach((photo) => {
          if (photo?.name) collectedPhotos.push({ ...photo, positionTag })
        })
      }
      pushSlotPhotos(frontSlot.uid, 'Page 1')
      structure.spreads.forEach((spec) => {
        const slot = spreadSlots[spec.spreadIndex]
        if (!slot) return
        if (slot.mode === 'single-pair') {
          pushSlotPhotos(`${slot.uid}-L`, `Page ${spec.leftPage}`)
          pushSlotPhotos(`${slot.uid}-R`, `Page ${spec.rightPage}`)
        } else {
          pushSlotPhotos(slot.uid, `Pages ${spec.leftPage}-${spec.rightPage}`)
        }
      })
      pushSlotPhotos(backSlot.uid, `Page ${pageCount}`)

      let savedPhotoFiles = collectedPhotos.map((p) => ({
        id: p.id,
        name: `[${p.positionTag}] ${p.name}`,
        position: p.positionTag,
      }))

      const uploadableFiles = collectedPhotos.map((p) => p.file).filter(Boolean)
      if (uploadableFiles.length > 0 && (!firebaseConfigured || auth?.currentUser)) {
        const storeKey = `custom-mag-${Date.now()}`
        const { added } = photoStore.add(storeKey, uploadableFiles, { allowDuplicates: true })
        if (added.length > 0) {
          try {
            await photoStore.flush([storeKey])
            savedPhotoFiles = photoStore.list(storeKey).map((p, idx) => ({
              id: p.id,
              name: collectedPhotos[idx]?.positionTag ? `[${collectedPhotos[idx].positionTag}] ${p.name}` : p.name,
              size: p.size,
              type: p.type,
              ...(p.storageKey ? { storageKey: p.storageKey } : {}),
            }))
          } catch {
            // Keep metadata fallback so order confirmation never loses template/page/Name/Notes data.
          }
        }
      }

      const deliveryAreaLabel = customer.area === 'outside' ? 'Outside Dhaka' : 'Inside Dhaka'
      const formattedDeliveryDate = longDate(customer.deliveryDate)
      const details = [
        { label: 'Magazine Type', value: 'Build Your Own Magazine (4-Page Fold)' },
        { label: 'Pages', value: `${pageCount} Pages` },
        { label: 'Needed by', value: formattedDeliveryDate },
        ...sections.map((section) => {
          const extras = []
          if (section.nameValue) extras.push(`${section.nameLabel}: ${section.nameValue}`)
          if (section.notesValue) extras.push(`${section.notesLabel}: ${section.notesValue}`)
          if (section.photoCount > 0) extras.push(`${section.photoCount} photo${section.photoCount === 1 ? '' : 's'}`)
          return {
            label: section.positionLabel,
            value: extras.length ? `${section.templateName} (${extras.join(' · ')})` : section.templateName,
          }
        }),
      ]
      const cleanSections = sections.map(({ slotUid: _slotUid, ...rest }) => rest)

      const saved = await ordersApi.placeCustomMagazine({
        source: 'build-own-magazine',
        status: 'New',
        delivery: `${deliveryAreaLabel} · ${formattedDeliveryDate}`,
        customer: {
          name: customer.name.trim(),
          phone: customer.whatsapp.trim(),
          whatsapp: customer.whatsapp.trim(),
          address: (customer.address || '').trim(),
          area: customer.area === 'outside' ? 'outside' : 'inside',
        },
        deliveryInfo: {
          area: customer.area === 'outside' ? 'outside' : 'inside',
          locationLabel: deliveryAreaLabel,
          label: deliveryAreaLabel,
          date: customer.deliveryDate,
          charge: deliveryCharge,
          rushCharge,
          address: (customer.address || '').trim(),
        },
        subtotal: price,
        magazineTotal: price,
        deliveryCharge,
        rushCharge,
        total: grandTotal,
        notes: (customer.notes || '').trim(),
        items: [
          {
            kind: 'magazine',
            id: 'build-own-magazine',
            name: `Build Your Own Magazine (${pageCount} Pages)`,
            image: frontSection?.image || '',
            optionId: `custom-${pageCount}p`,
            optionLabel: `A4 · ${pageCount} Pages · Build Your Own`,
            price,
            qty: 1,
            meta: {
              format: 'A4',
              pages: pageCount,
              spreadCount: structure.spreads.length,
              photos: savedPhotoFiles.length,
              customBuilder: true,
              allowDuplicateTemplates: builderConfig.allowDuplicateTemplates,
            },
            details,
            customMagazine: {
              pageCount,
              foldSize: 4,
              allowDuplicateTemplates: builderConfig.allowDuplicateTemplates,
              sections: cleanSections,
            },
            note: (customer.notes || '').trim(),
            photos: { count: savedPhotoFiles.length, files: savedPhotoFiles },
          },
        ],
      })

      setConfirmedOrder(saved)
      setOrderId(saved.id)
      setShowWaPreview(false)
      setStep('done')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : lang === 'bn'
            ? 'অর্ডার সেভ করা যায়নি। আবার চেষ্টা করুন।'
            : 'Could not save your order. Please try again.',
      )
    } finally {
      setSubmittingOrder(false)
    }
  }

  const handleResetNewMix = () => {
    const fresh = createInitialSlots(MIX_DEFAULT_PAGES, makeUid)
    setPageCount(fresh.pageCount)
    setFrontSlot(fresh.frontSlot)
    setSpreadSlots(fresh.spreadSlots.map(normalizeSpreadSlot))
    setBackSlot(fresh.backSlot)
    setTextsBySlot({})
    setPhotosBySlot({})
    setCustomer({ name: '', whatsapp: '', address: '', area: 'inside', deliveryDate: '', notes: '' })
    setOrderId('')
    setConfirmedOrder(null)
    setSubmitError('')
    setShowWaPreview(false)
    setStep('mix')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const customFieldSummaryLines = previewCustomFieldEntries
    .flatMap(({ slotUid, template, positionLabel }) =>
      template.customFields
        .map((field) => {
          const val = String(textsBySlot[slotUid]?.[field.id] || '').trim()
          return val ? `${positionLabel} (${template.title}) - ${field.label}: ${val}` : ''
        })
        .filter(Boolean),
    )
    .join('\n')

  const whatsappSummaryText = `Hi PittyBloom! Build Your Own Magazine Order\nOrder ID: ${orderId}\nPages: ${pageCount}\nPhotos uploaded: ${uploadedPhotosCount}\nDelivery Date: ${customer.deliveryDate ? longDate(customer.deliveryDate) : 'Not set'}\nMagazine: ৳${price} + Delivery (${customer.area === 'outside' ? 'Outside Dhaka' : 'Inside Dhaka'}): ৳${deliveryCharge}${rushCharge > 0 ? ` + Rush: ৳${rushCharge}` : ''}\nTotal: ৳${grandTotal}\nName: ${customer.name}\nWhatsApp: ${customer.whatsapp}${customer.address ? `\nAddress: ${customer.address}` : ''}${customFieldSummaryLines ? `\n\nTemplate details:\n${customFieldSummaryLines}` : ''}`

  const stepIndex = step === 'mix' ? 0 : step === 'preview' ? 1 : 2
  const stageLabels =
    lang === 'bn'
      ? ['পেজ ও টেমপ্লেট', 'ম্যাগাজিন প্রিভিউ', 'ছবি ও অর্ডার']
      : ['Pages & templates', 'Magazine preview', 'Photos & order']

  return (
    <div className="min-h-dvh bg-[#FAF5F6] text-ink">
      <MixHeader
        step={step}
        stepIndex={stepIndex}
        stageLabels={stageLabels}
        copy={copy}
        onToggleLang={() => setLang((current) => (current === 'en' ? 'bn' : 'en'))}
      />

      <div role="main" className="mx-auto max-w-[1220px] px-3 pb-36 pt-5 sm:px-6 sm:pb-40 sm:pt-8">
        {step === 'mix' && (
          <MixTemplateStep
            lang={lang}
            copy={copy}
            pageCount={pageCount}
            price={price}
            nextTierPrice={nextTierPrice}
            shrinkArmed={shrinkArmed}
            structure={structure}
            frontSlot={frontSlot}
            spreadSlots={spreadSlots}
            backSlot={backSlot}
            textsBySlot={textsBySlot}
            chosenPagesCount={chosenPagesCount}
            filledSpreadsCount={filledSpreadsCount}
            completionPct={completionPct}
            flashTargetKey={flashTargetKey}
            getTemplate={getTemplate}
            isSpreadSlotComplete={isSpreadSlotComplete}
            onQuickFillSample={handleQuickFillSample}
            onClearAllSlots={handleClearAllSlots}
            onOpenPicker={openPicker}
            onClearCover={(type) =>
              type === 'front' ? setFrontSlot((c) => ({ ...c, templateId: '' })) : setBackSlot((c) => ({ ...c, templateId: '' }))
            }
            onSetSpreadMode={(spreadIndex, nextMode) =>
              setSpreadSlots((current) => current.map((slot, idx) => (idx === spreadIndex ? { ...slot, mode: nextMode } : slot)))
            }
            onClearSinglePage={(spreadIndex, side) =>
              setSpreadSlots((cur) =>
                cur.map((s, idx) =>
                  idx === spreadIndex ? { ...s, [side === 'left' ? 'leftTemplateId' : 'rightTemplateId']: '' } : s,
                ),
              )
            }
            onClearSpreadSlot={(spreadIndex) =>
              setSpreadSlots((cur) =>
                cur.map((s, idx) =>
                  idx === spreadIndex ? { ...s, mode: 'spread', templateId: '', leftTemplateId: '', rightTemplateId: '' } : s,
                ),
              )
            }
            onSwapPairPages={swapPairPages}
            onMoveSpread={(spreadIndex, direction) => {
              const target = spreadIndex + direction
              if (target < 0 || target >= spreadSlots.length) return
              setSpreadSlots((current) => reorderSpreadSlots(current, spreadIndex, target))
            }}
            onChangeText={updateSlotText}
            onIncreasePages={() => pageCount < MIX_MAX_PAGES && setExactPageCount(pageCount + MIX_PAGE_STEP)}
            onDecreasePages={() => pageCount > MIX_MIN_PAGES && setExactPageCount(pageCount - MIX_PAGE_STEP)}
            onSetExactPageCount={setExactPageCount}
            onContinueToPreview={handleContinueToPreview}
          />
        )}

        {step === 'preview' && (
          <MixPreviewStep
            lang={lang}
            copy={copy}
            pageCount={pageCount}
            price={price}
            flipbookPages={flipbookPages}
            structure={structure}
            frontSlot={frontSlot}
            spreadSlots={spreadSlots}
            backSlot={backSlot}
            textsBySlot={textsBySlot}
            getTemplate={getTemplate}
            onChangeText={updateSlotText}
            onEditTemplates={() => {
              setStep('mix')
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            onContinueToOrder={() => {
              setSubmitError('')
              setStep('order')
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          />
        )}

        {step === 'order' && (
          <MixOrderStep
            lang={lang}
            copy={copy}
            pageCount={pageCount}
            price={price}
            insideDeliveryFee={insideDeliveryFee}
            outsideDeliveryFee={outsideDeliveryFee}
            deliveryCharge={deliveryCharge}
            minDeliveryDate={minDeliveryDate}
            dateStatus={dateStatus}
            rushCharge={rushCharge}
            rushHelpText={rushHelpText}
            grandTotal={grandTotal}
            uploadedPhotosCount={uploadedPhotosCount}
            structure={structure}
            frontSlot={frontSlot}
            spreadSlots={spreadSlots}
            backSlot={backSlot}
            photosBySlot={photosBySlot}
            textsBySlot={textsBySlot}
            customer={customer}
            submittingOrder={submittingOrder}
            submitError={submitError}
            getTemplate={getTemplate}
            onBackToPreview={() => {
              setStep('preview')
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            onAddSectionPhotos={handleAddSectionPhotos}
            onRemoveSectionPhoto={handleRemoveSectionPhoto}
            onChangeText={updateSlotText}
            onUpdateCustomer={(patch, clearError = false) => {
              if (clearError) setSubmitError('')
              setCustomer((c) => ({ ...c, ...patch }))
            }}
            onDeliveryAreaChange={handleDeliveryAreaChange}
            onConfirmOrder={handleConfirmOrder}
          />
        )}

        {step === 'done' && (
          <MixOrderConfirmation
            lang={lang}
            copy={copy}
            orderId={orderId}
            customer={customer}
            pageCount={pageCount}
            uploadedPhotosCount={uploadedPhotosCount}
            confirmedOrder={confirmedOrder}
            grandTotal={grandTotal}
            showWaPreview={showWaPreview}
            whatsappSummaryText={whatsappSummaryText}
            onToggleWaPreview={() => setShowWaPreview((v) => !v)}
            onStartAnother={handleResetNewMix}
          />
        )}
      </div>

      {toast && (
        <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 sm:bottom-28">
          <span className="animate-snackbar-in rounded-full bg-brand-dark px-4 py-2 text-xs font-medium text-white shadow-xl sm:text-sm">
            {toast}
          </span>
        </div>
      )}

      <MixTemplatePickerDrawer
        pickerTarget={pickerTarget}
        lang={lang}
        copy={copy}
        pageCount={pageCount}
        structure={structure}
        spreadSlots={spreadSlots}
        templatesLoading={templatesLoading}
        pickerThemes={pickerThemes}
        pickerTemplates={pickerTemplates}
        filterMagId={filterMagId}
        usedTemplateIds={usedTemplateIds}
        allowDuplicateTemplates={builderConfig.allowDuplicateTemplates}
        getTemplate={getTemplate}
        isSpreadSlotComplete={isSpreadSlotComplete}
        isTemplateUsedElsewhere={isTemplateUsedElsewhere}
        onSelectTarget={setPickerTarget}
        onChangeFilterMag={setFilterMagId}
        onAssignTemplate={assignTemplateToPicker}
        onClose={() => setPickerTarget(null)}
      />
    </div>
  )
}
