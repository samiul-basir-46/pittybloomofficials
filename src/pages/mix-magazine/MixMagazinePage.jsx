import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import {
  MIX_COPY,
  MIX_MAGAZINES,
  MIX_MAX_PAGES,
  MIX_MIN_PAGES,
  MIX_PAGE_BY_ID,
  MIX_PAGE_STEP,
  MIX_TEMPLATE_PAGES,
  priceForMixPages,
} from './mixCatalog'
import PageArtwork from './PageArtwork'
import MixFlipbook from './MixFlipbook'

const DRAFT_STORAGE_KEY = 'pb_mix_magazine_draft_v1'
const LANG_STORAGE_KEY = 'pb_mix_magazine_lang_v1'

const makeUid = () => `slot-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

function createEmptySlots(count) {
  return Array.from({ length: count }, () => ({ uid: makeUid(), templateId: '' }))
}

function readStoredJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function writeStoredJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

function measureImageFile(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const width = img.naturalWidth || 0
      const height = img.naturalHeight || 0
      resolve({
        id: makeUid(),
        url,
        name: file.name || 'photo.jpg',
        width,
        height,
        lowRes: width > 0 && height > 0 && (width < 600 || height < 600),
      })
    }
    img.onerror = () => {
      resolve({
        id: makeUid(),
        url,
        name: file.name || 'photo.jpg',
        width: 0,
        height: 0,
        lowRes: false,
      })
    }
    img.src = url
  })
}

function generateTestOrderId() {
  const now = new Date()
  const yy = String(now.getFullYear()).slice(-2)
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  const suffix = String(Math.floor(10 + Math.random() * 90))
  return `PB-MIX-${yy}${mm}${dd}-${suffix}`
}

export default function MixMagazinePage() {
  const [lang, setLang] = useState(() => {
    const saved = readStoredJson(LANG_STORAGE_KEY, 'en')
    return saved === 'bn' ? 'bn' : 'en'
  })
  const copy = MIX_COPY[lang]

  const initialDraft = useMemo(() => {
    const saved = readStoredJson(DRAFT_STORAGE_KEY, null)
    if (saved && Array.isArray(saved.slots) && saved.slots.length >= MIX_MIN_PAGES && saved.slots.length <= MIX_MAX_PAGES) {
      return {
        pageCount: saved.slots.length,
        slots: saved.slots.map((s) => ({
          uid: s?.uid || makeUid(),
          templateId: s?.templateId && MIX_PAGE_BY_ID[s.templateId] ? s.templateId : '',
        })),
        textsBySlot: saved.textsBySlot && typeof saved.textsBySlot === 'object' ? saved.textsBySlot : {},
        customer: {
          name: saved.customer?.name || '',
          whatsapp: saved.customer?.whatsapp || '',
          notes: saved.customer?.notes || '',
        },
      }
    }
    return {
      pageCount: MIX_MIN_PAGES,
      slots: createEmptySlots(MIX_MIN_PAGES),
      textsBySlot: {},
      customer: { name: '', whatsapp: '', notes: '' },
    }
  }, [])

  const [step, setStep] = useState('mix') // 'mix' | 'design' | 'review' | 'done'
  const [pageCount, setPageCount] = useState(initialDraft.pageCount)
  const [slots, setSlots] = useState(initialDraft.slots)
  const [textsBySlot, setTextsBySlot] = useState(initialDraft.textsBySlot)
  const [photosBySlot, setPhotosBySlot] = useState({})
  const [customer, setCustomer] = useState(initialDraft.customer)

  const [pickerSlotIndex, setPickerSlotIndex] = useState(null)
  const [filterMagId, setFilterMagId] = useState('all')
  const [flashSlotIndex, setFlashSlotIndex] = useState(null)
  const [shrinkArmed, setShrinkArmed] = useState(false)
  const [toast, setToast] = useState('')
  const [selectedEditorSlot, setSelectedEditorSlot] = useState(null) // { slotUid, photoSlotId }
  const [movingFrom, setMovingFrom] = useState(null) // { slotKey, photoSlotId }
  const [orderId, setOrderId] = useState('')
  const [showWaPreview, setShowWaPreview] = useState(false)

  const singleFileInputRef = useRef(null)
  const pendingUploadTargetRef = useRef(null)
  const toastTimerRef = useRef(null)
  const shrinkTimerRef = useRef(null)
  const createdUrlsRef = useRef(new Set())

  const showToast = useCallback((message) => {
    setToast(message)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToast(''), 2800)
  }, [])

  useEffect(() => {
    writeStoredJson(LANG_STORAGE_KEY, lang)
  }, [lang])

  useEffect(() => {
    writeStoredJson(DRAFT_STORAGE_KEY, { pageCount, slots, textsBySlot, customer })
  }, [pageCount, slots, textsBySlot, customer])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
      if (shrinkTimerRef.current) window.clearTimeout(shrinkTimerRef.current)
      for (const url of createdUrlsRef.current) URL.revokeObjectURL?.(url)
      createdUrlsRef.current.clear()
    }
  }, [])

  useEffect(() => {
    if (pickerSlotIndex === null) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setPickerSlotIndex(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [pickerSlotIndex])

  const price = priceForMixPages(pageCount)
  const nextTierPrice = pageCount < MIX_MAX_PAGES ? priceForMixPages(pageCount + MIX_PAGE_STEP) : null

  const slotLabel = useCallback(
    (index, total = slots.length) => {
      if (index === 0) return copy.frontCover
      if (index === total - 1) return copy.backCover
      return copy.pageN(index + 1)
    },
    [copy, slots.length],
  )

  const chosenCount = useMemo(() => slots.filter((slot) => Boolean(slot.templateId)).length, [slots])
  const usedTemplateIds = useMemo(() => new Set(slots.map((s) => s.templateId).filter(Boolean)), [slots])

  const totalPhotosNeeded = useMemo(
    () =>
      slots.reduce((sum, slot) => {
        const page = MIX_PAGE_BY_ID[slot.templateId]
        return sum + (page?.photoSlots?.length || 0)
      }, 0),
    [slots],
  )

  const uploadedPhotosCount = useMemo(
    () =>
      slots.reduce((sum, slot) => {
        const page = MIX_PAGE_BY_ID[slot.templateId]
        if (!page) return sum
        const slotPhotos = photosBySlot[slot.uid] || {}
        return sum + page.photoSlots.filter((ps) => Boolean(slotPhotos[ps.id])).length
      }, 0),
    [slots, photosBySlot],
  )

  const handleIncreasePages = () => {
    if (pageCount >= MIX_MAX_PAGES) return
    setShrinkArmed(false)
    const nextCount = Math.min(MIX_MAX_PAGES, pageCount + MIX_PAGE_STEP)
    const added = createEmptySlots(nextCount - pageCount)
    setSlots((current) => {
      if (current.length < 2) return [...current, ...added]
      const back = current[current.length - 1]
      return [...current.slice(0, -1), ...added, back]
    })
    setPageCount(nextCount)
  }

  const handleDecreasePages = () => {
    if (pageCount <= MIX_MIN_PAGES) return
    const removeStart = slots.length - 1 - MIX_PAGE_STEP
    const removedSlice = slots.slice(removeStart, slots.length - 1)
    const hasFilled = removedSlice.some((slot) => Boolean(slot.templateId))

    if (hasFilled && !shrinkArmed) {
      setShrinkArmed(true)
      showToast(copy.shrinkConfirm)
      if (shrinkTimerRef.current) window.clearTimeout(shrinkTimerRef.current)
      shrinkTimerRef.current = window.setTimeout(() => setShrinkArmed(false), 4000)
      return
    }

    setShrinkArmed(false)
    const nextCount = Math.max(MIX_MIN_PAGES, pageCount - MIX_PAGE_STEP)
    setSlots((current) => {
      const back = current[current.length - 1]
      return [...current.slice(0, current.length - 1 - MIX_PAGE_STEP), back]
    })
    setPageCount(nextCount)
  }

  const moveInnerSlot = (index, direction) => {
    const target = index + direction
    if (index <= 0 || index >= slots.length - 1) return
    if (target <= 0 || target >= slots.length - 1) return
    setSlots((current) => {
      const next = [...current]
      const temp = next[index]
      next[index] = next[target]
      next[target] = temp
      return next
    })
  }

  const clearSlot = (index) => {
    setSlots((current) => current.map((slot, idx) => (idx === index ? { ...slot, templateId: '' } : slot)))
  }

  const openPickerForSlot = (index) => {
    setFilterMagId('all')
    setPickerSlotIndex(index)
  }

  const pickerRole = useMemo(() => {
    if (pickerSlotIndex === null) return 'inner'
    if (pickerSlotIndex === 0) return 'front'
    if (pickerSlotIndex === slots.length - 1) return 'back'
    return 'inner'
  }, [pickerSlotIndex, slots.length])

  const pickerPages = useMemo(
    () =>
      MIX_TEMPLATE_PAGES.filter(
        (page) => page.role === pickerRole && (filterMagId === 'all' || page.magazineId === filterMagId),
      ),
    [pickerRole, filterMagId],
  )

  const assignTemplateToPickerSlot = (templateId) => {
    if (pickerSlotIndex === null) return
    const currentIdx = pickerSlotIndex
    const updated = slots.map((slot, idx) => (idx === currentIdx ? { ...slot, templateId } : slot))
    setSlots(updated)

    if (currentIdx === 0) {
      showToast(copy.addedToFront)
      setPickerSlotIndex(null)
      return
    }
    if (currentIdx === updated.length - 1) {
      showToast(copy.addedToBack)
      setPickerSlotIndex(null)
      return
    }

    showToast(copy.addedToPage(currentIdx + 1))

    // Auto-advance to the next empty inner slot for rapid multi-page picking.
    let nextEmpty = -1
    for (let i = currentIdx + 1; i < updated.length - 1; i += 1) {
      if (!updated[i].templateId) {
        nextEmpty = i
        break
      }
    }
    if (nextEmpty === -1) {
      for (let i = 1; i < currentIdx; i += 1) {
        if (!updated[i].templateId) {
          nextEmpty = i
          break
        }
      }
    }

    if (nextEmpty !== -1) {
      setPickerSlotIndex(nextEmpty)
    } else {
      setPickerSlotIndex(null)
    }
  }

  const handleQuickFillSample = () => {
    const fronts = MIX_TEMPLATE_PAGES.filter((p) => p.role === 'front')
    const inners = MIX_TEMPLATE_PAGES.filter((p) => p.role === 'inner')
    const backs = MIX_TEMPLATE_PAGES.filter((p) => p.role === 'back')
    setSlots((current) =>
      current.map((slot, index) => {
        if (slot.templateId) return slot
        if (index === 0) return { ...slot, templateId: fronts[0].id }
        if (index === current.length - 1) return { ...slot, templateId: backs[0].id }
        return { ...slot, templateId: inners[(index - 1) % inners.length].id }
      }),
    )
    showToast(copy.sampleFilled)
  }

  const handleClearAllSlots = () => {
    setSlots((current) => current.map((slot) => ({ ...slot, templateId: '' })))
    setPhotosBySlot({})
    setTextsBySlot({})
    setShrinkArmed(false)
  }

  const handleContinueToPhotos = () => {
    const firstEmptyIndex = slots.findIndex((slot) => !slot.templateId)
    if (firstEmptyIndex !== -1) {
      setFlashSlotIndex(firstEmptyIndex)
      showToast(copy.fillMissingToast(slotLabel(firstEmptyIndex)))
      const node = document.getElementById(`mix-slot-${firstEmptyIndex}`)
      node?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
      window.setTimeout(() => setFlashSlotIndex((cur) => (cur === firstEmptyIndex ? null : cur)), 1800)
      return
    }
    setSelectedEditorSlot(null)
    setMovingFrom(null)
    setStep('design')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSingleFileChange = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    const target = pendingUploadTargetRef.current
    if (!file || !target) return
    const measured = await measureImageFile(file)
    createdUrlsRef.current.add(measured.url)
    setPhotosBySlot((current) => ({
      ...current,
      [target.slotUid]: { ...(current[target.slotUid] || {}), [target.photoSlotId]: measured },
    }))
    setSelectedEditorSlot(null)
  }

  const handleBulkUpload = async (event) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return

    const emptyTargets = []
    for (const slot of slots) {
      const page = MIX_PAGE_BY_ID[slot.templateId]
      if (!page) continue
      const existing = photosBySlot[slot.uid] || {}
      for (const ps of page.photoSlots) {
        if (!existing[ps.id]) emptyTargets.push({ slotUid: slot.uid, photoSlotId: ps.id })
      }
    }

    if (!emptyTargets.length) {
      showToast(lang === 'bn' ? 'সব ছবির ঘর পূর্ণ আছে' : 'All photo slots are already filled')
      return
    }

    const filesToUse = files.slice(0, emptyTargets.length)
    const measuredList = await Promise.all(filesToUse.map(measureImageFile))
    measuredList.forEach((m) => createdUrlsRef.current.add(m.url))

    setPhotosBySlot((current) => {
      const next = { ...current }
      measuredList.forEach((photo, idx) => {
        const target = emptyTargets[idx]
        next[target.slotUid] = { ...(next[target.slotUid] || {}), [target.photoSlotId]: photo }
      })
      return next
    })

    showToast(
      lang === 'bn'
        ? `${measuredList.length}টি ছবি বসানো হয়েছে ✓`
        : `Placed ${measuredList.length} photo${measuredList.length === 1 ? '' : 's'} ✓`,
    )
  }

  const handleEditorPhotoSlotClick = (slotUid, photoSlotId) => {
    if (movingFrom) {
      if (movingFrom.slotKey === slotUid && movingFrom.photoSlotId === photoSlotId) {
        setMovingFrom(null)
        return
      }
      setPhotosBySlot((current) => {
        const next = { ...current }
        const sourceMap = { ...(next[movingFrom.slotKey] || {}) }
        const targetMap = movingFrom.slotKey === slotUid ? sourceMap : { ...(next[slotUid] || {}) }
        const sourcePhoto = sourceMap[movingFrom.photoSlotId]
        const targetPhoto = targetMap[photoSlotId]

        if (targetPhoto) {
          sourceMap[movingFrom.photoSlotId] = targetPhoto
        } else {
          delete sourceMap[movingFrom.photoSlotId]
        }
        if (sourcePhoto) {
          targetMap[photoSlotId] = sourcePhoto
        }
        next[movingFrom.slotKey] = sourceMap
        next[slotUid] = targetMap
        return next
      })
      setMovingFrom(null)
      setSelectedEditorSlot(null)
      showToast(lang === 'bn' ? 'ছবি সরানো হয়েছে ✓' : 'Photo moved ✓')
      return
    }

    const existing = photosBySlot[slotUid]?.[photoSlotId]
    if (!existing) {
      pendingUploadTargetRef.current = { slotUid, photoSlotId }
      singleFileInputRef.current?.click()
      return
    }

    setSelectedEditorSlot((current) =>
      current?.slotUid === slotUid && current?.photoSlotId === photoSlotId ? null : { slotUid, photoSlotId },
    )
  }

  const removeSlotPhoto = (slotUid, photoSlotId) => {
    setPhotosBySlot((current) => {
      const slotMap = { ...(current[slotUid] || {}) }
      delete slotMap[photoSlotId]
      return { ...current, [slotUid]: slotMap }
    })
    setSelectedEditorSlot(null)
  }

  const updateSlotText = (slotUid, textSlotId, value) => {
    setTextsBySlot((current) => ({
      ...current,
      [slotUid]: { ...(current[slotUid] || {}), [textSlotId]: value },
    }))
  }

  const spreads = useMemo(() => {
    const groups = []
    if (!slots.length) return groups
    groups.push({ key: 'front', type: 'single', label: copy.frontCover, items: [{ slot: slots[0], index: 0 }] })
    for (let i = 1; i < slots.length - 1; i += 2) {
      const pair = [{ slot: slots[i], index: i }]
      if (i + 1 < slots.length - 1) pair.push({ slot: slots[i + 1], index: i + 1 })
      const label = pair.length === 2 ? copy.spreadLabel(i + 1, i + 2) : copy.pageN(i + 1)
      groups.push({ key: `spread-${i}`, type: 'spread', label, items: pair })
    }
    if (slots.length > 1) {
      const lastIdx = slots.length - 1
      groups.push({ key: 'back', type: 'single', label: copy.backCover, items: [{ slot: slots[lastIdx], index: lastIdx }] })
    }
    return groups
  }, [slots, copy])

  const handleGoToReview = () => {
    if (!customer.name.trim() || !customer.whatsapp.trim()) {
      showToast(copy.fillContactToast)
      document.getElementById('mix-customer-details')?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
      return
    }
    setMovingFrom(null)
    setSelectedEditorSlot(null)
    setStep('review')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleSubmitTestOrder = () => {
    setOrderId(generateTestOrderId())
    setShowWaPreview(false)
    setStep('done')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleResetNewMix = () => {
    setPageCount(MIX_MIN_PAGES)
    setSlots(createEmptySlots(MIX_MIN_PAGES))
    setTextsBySlot({})
    setPhotosBySlot({})
    setCustomer({ name: '', whatsapp: '', notes: '' })
    setOrderId('')
    setShowWaPreview(false)
    setStep('mix')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const whatsappSummaryText = `Hi PittyBloom! Test Mix Magazine Order\nOrder ID: ${orderId}\nPages: ${pageCount}\nPhotos placed: ${uploadedPhotosCount}/${totalPhotosNeeded}\nPrice: ৳${price}\nName: ${customer.name}\nWhatsApp: ${customer.whatsapp}`

  return (
    <div className="min-h-dvh bg-cream text-ink">
      <input
        ref={singleFileInputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={handleSingleFileChange}
      />

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-sand bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[960px] items-center justify-between gap-3 px-3 sm:h-16 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <span className="font-serif text-lg font-bold tracking-tight text-brand sm:text-xl">PittyBloom</span>
            <span className="text-mist">·</span>
            <span className="truncate text-xs font-medium text-ink/65 sm:text-sm">{copy.brandSub}</span>
          </div>

          <button
            type="button"
            onClick={() => setLang((current) => (current === 'en' ? 'bn' : 'en'))}
            className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-sand bg-cream px-3.5 text-xs font-semibold text-brand transition hover:border-brand hover:bg-white"
          >
            {copy.langSwitch}
          </button>
        </div>
      </header>

      <div role="main" className="mx-auto max-w-[960px] px-3 pb-32 pt-5 sm:px-6 sm:pb-36 sm:pt-8">
        {/* ================= STEP 1: MIX PAGE PICKER ================= */}
        {step === 'mix' && (
          <div className="space-y-4 sm:space-y-5">
            <div>
              <h1 className="font-serif text-3xl font-semibold tracking-tight text-brand sm:text-4xl">
                {copy.pageTitle}
              </h1>
              <p className="mt-1.5 text-sm leading-6 text-ink/65">{copy.lead}</p>
            </div>

            {/* Page Count & Price Card */}
            <section className="flex items-center justify-between gap-4 rounded-2xl border border-sand bg-white p-4 shadow-sm sm:p-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink/55">{copy.pagesLabel}</p>
                <div className="mt-2 flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Decrease pages"
                    disabled={pageCount <= MIX_MIN_PAGES}
                    onClick={handleDecreasePages}
                    className={`grid size-9 place-items-center rounded-full border transition sm:size-10 ${
                      shrinkArmed
                        ? 'border-brand bg-brand text-white'
                        : 'border-sand bg-white text-ink hover:border-brand hover:bg-cream hover:text-brand'
                    } disabled:cursor-not-allowed disabled:opacity-35`}
                  >
                    <Minus size={16} />
                  </button>
                  <span data-testid="mix-page-count" className="min-w-8 text-center font-serif text-2xl font-bold text-ink sm:text-[28px]">
                    {pageCount}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase pages"
                    disabled={pageCount >= MIX_MAX_PAGES}
                    onClick={handleIncreasePages}
                    className="grid size-9 place-items-center rounded-full border border-sand bg-white text-ink transition hover:border-brand hover:bg-cream hover:text-brand disabled:cursor-not-allowed disabled:opacity-35 sm:size-10"
                  >
                    <Plus size={16} />
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-ink/55">
                  {nextTierPrice ? copy.nextTier(nextTierPrice) : copy.maxTier}
                </p>
              </div>

              <div className="text-right">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink/55">{copy.priceLabel}</p>
                <p data-testid="mix-price" className="mt-1 font-serif text-2xl font-bold text-brand sm:text-[32px]">
                  ৳{price}
                </p>
              </div>
            </section>

            {/* 3-Step Quick Guide Card */}
            <section className="rounded-2xl border border-sand bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <ol className="space-y-2 text-xs leading-5 text-ink/75 sm:text-sm">
                  {[copy.guide1, copy.guide2, copy.guide3].map((line, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-cream text-[11px] font-bold text-brand ring-1 ring-sand">
                        {idx + 1}
                      </span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ol>

                <div className="flex shrink-0 items-center gap-2 pt-1 sm:pt-0">
                  <button
                    type="button"
                    onClick={handleQuickFillSample}
                    className="inline-flex min-h-8 items-center gap-1 rounded-full border border-brand/25 bg-cream px-3 text-[11px] font-semibold text-brand transition hover:border-brand hover:bg-sand/60"
                  >
                    <Sparkles size={12} /> {copy.fillSample}
                  </button>
                  {chosenCount > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAllSlots}
                      className="inline-flex min-h-8 items-center gap-1 rounded-full border border-sand bg-white px-2.5 text-[11px] font-medium text-ink/60 transition hover:border-red-300 hover:text-red-700"
                    >
                      <RotateCcw size={11} /> {copy.clearAll}
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Page Slot Grid (3-col mobile, 6-col desktop) */}
            <section aria-label="Magazine page slots">
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3 md:grid-cols-6">
                {slots.map((slot, index) => {
                  const isFront = index === 0
                  const isBack = index === slots.length - 1
                  const isInner = !isFront && !isBack
                  const page = slot.templateId ? MIX_PAGE_BY_ID[slot.templateId] : null
                  const label = slotLabel(index)
                  const emptyPrompt = isFront ? copy.chooseFront : isBack ? copy.chooseBack : copy.chooseInner
                  const photoCount = page?.photoSlots?.length || 0
                  const isFlashing = flashSlotIndex === index

                  return (
                    <div
                      key={slot.uid}
                      id={`mix-slot-${index}`}
                      className={`flex flex-col overflow-hidden rounded-xl border bg-white transition ${
                        isFlashing
                          ? 'border-brand ring-2 ring-brand ring-offset-2 ring-offset-cream'
                          : page
                            ? 'border-brand/30 shadow-xs'
                            : 'border-sand'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => openPickerForSlot(index)}
                        aria-label={page ? `${label}: ${page.title}` : `${label}: ${emptyPrompt}`}
                        className="group relative block w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
                      >
                        {page ? (
                          <div className="relative">
                            <PageArtwork page={page} compact />
                            <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-0.5 rounded-full bg-brand-dark/85 px-1.5 py-0.5 text-[9px] font-semibold text-white backdrop-blur-xs">
                              {photoCount > 0 ? (
                                <>
                                  {photoCount} <Camera size={9} />
                                </>
                              ) : (
                                copy.textBadge
                              )}
                            </span>
                          </div>
                        ) : (
                          <div className="flex aspect-[1/1.4142] w-full flex-col items-center justify-center p-2">
                            <div className="flex size-full flex-col items-center justify-center rounded-lg border-[1.5px] border-dashed border-brand/35 bg-cream px-1.5 text-center transition group-hover:border-brand group-hover:bg-sand/60">
                              <span className="grid size-7 place-items-center rounded-full bg-brand text-white shadow-xs transition group-hover:scale-105 sm:size-8">
                                <Plus size={15} />
                              </span>
                              <span className="mt-2 text-[10px] font-semibold leading-tight text-brand sm:text-[11px]">
                                {emptyPrompt}
                              </span>
                            </div>
                          </div>
                        )}
                      </button>

                      <div className="flex flex-1 flex-col justify-between border-t border-sand px-1.5 py-1.5 sm:px-2">
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-semibold text-ink">{label}</p>
                          {page && (
                            <p className="truncate text-[10px] text-ink/55">
                              {lang === 'bn' ? page.magazineNameBn : page.magazineName} · p{page.pageNumber}
                            </p>
                          )}
                        </div>

                        {page && (
                          <div className="mt-1.5 flex items-center justify-between gap-1 border-t border-sand/80 pt-1">
                            {isInner ? (
                              <div className="flex items-center gap-0.5">
                                <button
                                  type="button"
                                  aria-label={`Move ${label} earlier`}
                                  disabled={index <= 1}
                                  onClick={() => moveInnerSlot(index, -1)}
                                  className="grid size-6 place-items-center rounded bg-cream text-brand transition hover:bg-sand disabled:opacity-30"
                                >
                                  <ChevronLeft size={13} />
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Move ${label} later`}
                                  disabled={index >= slots.length - 2}
                                  onClick={() => moveInnerSlot(index, 1)}
                                  className="grid size-6 place-items-center rounded bg-cream text-brand transition hover:bg-sand disabled:opacity-30"
                                >
                                  <ChevronRight size={13} />
                                </button>
                              </div>
                            ) : (
                              <span />
                            )}

                            <button
                              type="button"
                              aria-label={`Remove ${label}`}
                              onClick={() => clearSlot(index)}
                              className="grid size-6 place-items-center rounded text-ink/45 transition hover:bg-red-50 hover:text-red-700"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          </div>
        )}

        {/* ================= STEP 2: ADD PHOTOS & TEXTS ================= */}
        {step === 'design' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setStep('mix')
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-sand bg-white px-3.5 text-xs font-semibold text-brand transition hover:border-brand hover:bg-cream"
              >
                <ArrowLeft size={14} /> {copy.changePages}
              </button>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-brand ring-1 ring-sand">
                <Camera size={13} /> {copy.photosAdded(uploadedPhotosCount, totalPhotosNeeded)}
              </span>
            </div>

            <div>
              <h1 className="font-serif text-2xl font-semibold text-brand sm:text-3xl">{copy.step2Title}</h1>
              <p className="mt-1 text-xs leading-5 text-ink/65 sm:text-sm">{copy.step2Lead}</p>
            </div>

            {/* Bulk Photo Upload Card */}
            <label className="flex cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-brand/35 bg-white px-4 py-3.5 text-sm font-semibold text-brand transition hover:border-brand hover:bg-sand/40">
              <ImagePlus size={18} />
              <span>{copy.bulkUpload}</span>
              <input type="file" accept="image/*" multiple className="sr-only" onChange={handleBulkUpload} />
            </label>

            {/* Move / Swap Banner */}
            {movingFrom && (
              <div className="sticky top-16 z-20 flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950 shadow-sm">
                <span className="flex items-center gap-2">
                  <ArrowRightLeft size={14} className="shrink-0 text-amber-700" />
                  {copy.movingHint}
                </span>
                <button
                  type="button"
                  onClick={() => setMovingFrom(null)}
                  className="shrink-0 rounded-full bg-white px-2.5 py-1 font-semibold text-amber-900 ring-1 ring-amber-300"
                >
                  {copy.cancelMove}
                </button>
              </div>
            )}

            {/* Spread-Based Visual Editor */}
            <div className="space-y-5">
              {spreads.map((group) => (
                <section
                  key={group.key}
                  className="rounded-2xl border border-sand bg-white p-3.5 shadow-sm sm:p-5"
                >
                  <h2 className="mb-3 text-xs font-semibold uppercase tracking-[0.12em] text-brand/70">
                    {group.label}
                  </h2>

                  <div
                    className={
                      group.type === 'single'
                        ? 'mx-auto max-w-[360px]'
                        : 'grid gap-4 md:grid-cols-2'
                    }
                  >
                    {group.items.map(({ slot, index }) => {
                      const page = MIX_PAGE_BY_ID[slot.templateId]
                      if (!page) return null
                      const slotPhotos = photosBySlot[slot.uid] || {}
                      const slotTexts = textsBySlot[slot.uid] || {}
                      const isThisPageSelected = selectedEditorSlot?.slotUid === slot.uid
                      const activePhotoSlotId = isThisPageSelected ? selectedEditorSlot.photoSlotId : ''

                      return (
                        <div key={slot.uid} className="flex flex-col gap-3 rounded-xl border border-sand bg-cream/60 p-2.5 sm:p-3.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-ink">{slotLabel(index)}</span>
                            <span className="truncate text-[11px] text-ink/55">
                              {lang === 'bn' ? page.magazineNameBn : page.magazineName} · p{page.pageNumber}
                            </span>
                          </div>

                          <div className="overflow-hidden rounded-lg border border-sand shadow-xs">
                            <PageArtwork
                              page={page}
                              photos={slotPhotos}
                              texts={slotTexts}
                              interactive
                              slotKey={slot.uid}
                              selectedPhotoSlotId={activePhotoSlotId}
                              movingFrom={movingFrom}
                              tapHint={copy.tapToAddPhoto}
                              lowResLabel={copy.lowRes}
                              onPhotoSlotClick={(photoSlotId) => handleEditorPhotoSlotClick(slot.uid, photoSlotId)}
                            />
                          </div>

                          {/* Selected Photo Action Bar */}
                          {isThisPageSelected && activePhotoSlotId && slotPhotos[activePhotoSlotId] && (
                            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-sand bg-white p-2 text-xs">
                              <button
                                type="button"
                                onClick={() => {
                                  pendingUploadTargetRef.current = { slotUid: slot.uid, photoSlotId: activePhotoSlotId }
                                  singleFileInputRef.current?.click()
                                }}
                                className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-cream px-2.5 font-semibold text-brand hover:bg-sand"
                              >
                                <RefreshCw size={12} /> {copy.replacePhoto}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setMovingFrom({ slotKey: slot.uid, photoSlotId: activePhotoSlotId })
                                  setSelectedEditorSlot(null)
                                }}
                                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-sand bg-white px-2.5 font-semibold text-ink/80 hover:border-brand hover:text-brand"
                              >
                                <ArrowRightLeft size={12} /> {copy.moveSwap}
                              </button>
                              <button
                                type="button"
                                onClick={() => removeSlotPhoto(slot.uid, activePhotoSlotId)}
                                className="ml-auto inline-flex min-h-8 items-center gap-1 rounded-lg px-2.5 font-semibold text-red-700 hover:bg-red-50"
                              >
                                <Trash2 size={12} /> {copy.removePhoto}
                              </button>
                            </div>
                          )}

                          {/* Per-Page Text Inputs */}
                          {page.textSlots?.length > 0 && (
                            <div className="space-y-2 pt-0.5">
                              {page.textSlots.map((ts) => (
                                <label key={ts.id} className="block">
                                  <span className="mb-1 block text-[11px] font-medium text-ink/65">
                                    {lang === 'bn' ? ts.labelBn : ts.label}
                                  </span>
                                  {ts.style === 'letter' ? (
                                    <textarea
                                      rows={3}
                                      value={slotTexts[ts.id] || ''}
                                      placeholder={lang === 'bn' ? ts.placeholderBn : ts.placeholder}
                                      onChange={(event) => updateSlotText(slot.uid, ts.id, event.target.value)}
                                      className="w-full rounded-lg border border-sand bg-white px-3 py-2 text-xs text-ink placeholder:text-ink/35 focus:border-brand focus:outline-none sm:text-sm"
                                    />
                                  ) : (
                                    <input
                                      type="text"
                                      value={slotTexts[ts.id] || ''}
                                      placeholder={lang === 'bn' ? ts.placeholderBn : ts.placeholder}
                                      onChange={(event) => updateSlotText(slot.uid, ts.id, event.target.value)}
                                      className="w-full rounded-lg border border-sand bg-white px-3 py-2 text-xs text-ink placeholder:text-ink/35 focus:border-brand focus:outline-none sm:text-sm"
                                    />
                                  )}
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </section>
              ))}
            </div>

            {/* Customer Details Card */}
            <section
              id="mix-customer-details"
              className="rounded-2xl border border-sand bg-white p-4 shadow-sm sm:p-5"
            >
              <h2 className="font-serif text-xl font-semibold text-brand">{copy.customerTitle}</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-ink/75">
                    {copy.fullName} <span className="text-brand">*</span>
                  </span>
                  <input
                    type="text"
                    value={customer.name}
                    placeholder={copy.fullNamePlaceholder}
                    onChange={(event) => setCustomer((c) => ({ ...c, name: event.target.value }))}
                    className="w-full rounded-xl border border-sand bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-medium text-ink/75">
                    {copy.whatsapp} <span className="text-brand">*</span>
                  </span>
                  <input
                    type="tel"
                    value={customer.whatsapp}
                    placeholder={copy.whatsappPlaceholder}
                    onChange={(event) => setCustomer((c) => ({ ...c, whatsapp: event.target.value }))}
                    className="w-full rounded-xl border border-sand bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-1 block text-xs font-medium text-ink/75">{copy.notes}</span>
                  <textarea
                    rows={2}
                    value={customer.notes}
                    placeholder={copy.notesPlaceholder}
                    onChange={(event) => setCustomer((c) => ({ ...c, notes: event.target.value }))}
                    className="w-full rounded-xl border border-sand bg-white px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:outline-none"
                  />
                </label>
              </div>
            </section>
          </div>
        )}

        {/* ================= STEP 3: INTERACTIVE FLIPBOOK REVIEW ================= */}
        {step === 'review' && (
          <div className="space-y-5">
            <button
              type="button"
              onClick={() => {
                setStep('design')
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-sand bg-white px-3.5 text-xs font-semibold text-brand transition hover:border-brand hover:bg-cream"
            >
              <ArrowLeft size={14} /> {copy.backToEdit}
            </button>

            <div>
              <h1 className="font-serif text-2xl font-semibold text-brand sm:text-3xl">{copy.reviewTitle}</h1>
              <p className="mt-1 text-xs leading-5 text-ink/65 sm:text-sm">{copy.reviewLead}</p>
            </div>

            <MixFlipbook
              slots={slots}
              pageById={MIX_PAGE_BY_ID}
              photosBySlot={photosBySlot}
              textsBySlot={textsBySlot}
              copy={copy}
            />

            <section className="rounded-2xl border border-sand bg-white p-4 shadow-sm sm:p-5">
              <h2 className="font-serif text-lg font-semibold text-brand">{copy.summaryTitle}</h2>
              <dl className="mt-3 divide-y divide-sand text-sm">
                <div className="flex justify-between py-2">
                  <dt className="text-ink/60">{copy.pagesLabel}</dt>
                  <dd className="font-semibold">{pageCount}</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-ink/60">{copy.photosCount(totalPhotosNeeded)}</dt>
                  <dd className="font-semibold">{uploadedPhotosCount} / {totalPhotosNeeded}</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-ink/60">{copy.fullName}</dt>
                  <dd className="font-semibold">{customer.name}</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-ink/60">{copy.whatsapp}</dt>
                  <dd className="font-semibold">{customer.whatsapp}</dd>
                </div>
                <div className="flex justify-between pt-3 text-base">
                  <dt className="font-semibold">{copy.priceLabel}</dt>
                  <dd className="font-serif text-xl font-bold text-brand">৳{price}</dd>
                </div>
              </dl>
            </section>
          </div>
        )}

        {/* ================= STEP 4: CONFIRMATION ================= */}
        {step === 'done' && (
          <div className="mx-auto max-w-lg rounded-3xl border border-sand bg-white p-6 text-center shadow-sm sm:p-8">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-emerald-50 text-emerald-700">
              <CheckCircle2 size={32} />
            </span>
            <h1 className="mt-4 font-serif text-2xl font-semibold text-brand sm:text-3xl">{copy.orderConfirmed}</h1>
            <p className="mt-2 text-xs leading-5 text-ink/65 sm:text-sm">{copy.orderConfirmedNote}</p>

            <div className="mt-5 rounded-2xl border border-sand bg-cream p-4 text-left text-sm">
              <div className="flex items-center justify-between border-b border-sand pb-2.5">
                <span className="text-xs text-ink/60">{copy.orderIdLabel}</span>
                <strong className="font-mono text-ink">{orderId}</strong>
              </div>
              <div className="mt-2.5 flex items-center justify-between">
                <span className="text-xs text-ink/60">{pageCount} pages · {uploadedPhotosCount}/{totalPhotosNeeded} photos</span>
                <strong className="font-serif text-lg text-brand">৳{price}</strong>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setShowWaPreview((v) => !v)}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-brand px-5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-dark"
              >
                {copy.sendWhatsapp}
              </button>
              {showWaPreview && (
                <pre className="whitespace-pre-wrap rounded-xl border border-sand bg-cream p-3 text-left text-xs text-ink/80">
                  {whatsappSummaryText}
                </pre>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setStep('design')}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-sand bg-white px-4 text-xs font-semibold text-ink/80 hover:border-brand hover:text-brand"
                >
                  {copy.editThisOrder}
                </button>
                <button
                  type="button"
                  onClick={handleResetNewMix}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-sand bg-white px-4 text-xs font-semibold text-brand hover:bg-cream"
                >
                  {copy.startAnother}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Floating Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 sm:bottom-28"
        >
          <span className="rounded-full bg-brand-dark px-4 py-2 text-xs font-medium text-white shadow-lg sm:text-sm">
            {toast}
          </span>
        </div>
      )}

      {/* Sticky Bottom Summary & CTA Bar */}
      {step !== 'done' && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-sand bg-white/95 px-3 pb-[calc(env(safe-area-inset-bottom)+0.7rem)] pt-2.5 shadow-[0_-8px_24px_rgba(42,26,28,0.08)] backdrop-blur sm:px-6 sm:py-3">
          <div className="mx-auto max-w-[960px]">
            {step === 'mix' && (
              <>
                <p className="mb-2 text-center text-xs font-medium text-ink/70 sm:text-sm">
                  {copy.pagesChosen(chosenCount, pageCount)} · {copy.photosCount(totalPhotosNeeded)} ·{' '}
                  <strong className="text-brand">৳{price}</strong>
                </p>
                <button
                  type="button"
                  onClick={handleContinueToPhotos}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark active:scale-[0.99]"
                >
                  <span>{copy.continueToPhotos}</span>
                  <ArrowRight size={17} />
                </button>
              </>
            )}

            {step === 'design' && (
              <>
                <p className="mb-2 text-center text-xs font-medium text-ink/70 sm:text-sm">
                  {copy.photosAdded(uploadedPhotosCount, totalPhotosNeeded)} ·{' '}
                  <strong className="text-brand">৳{price}</strong>
                </p>
                <button
                  type="button"
                  onClick={handleGoToReview}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark active:scale-[0.99]"
                >
                  <span>{copy.previewFlipbook}</span>
                  <ArrowRight size={17} />
                </button>
              </>
            )}

            {step === 'review' && (
              <button
                type="button"
                onClick={handleSubmitTestOrder}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-dark active:scale-[0.99]"
              >
                <Check size={17} />
                <span>{copy.submitOrder}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ================= PAGE PICKER BOTTOM SHEET / MODAL ================= */}
      {pickerSlotIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Page template picker"
          className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-[1px]"
          onClick={() => setPickerSlotIndex(null)}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="fixed inset-x-0 bottom-0 top-[6vh] flex flex-col overflow-hidden rounded-t-3xl bg-cream shadow-2xl sm:inset-auto sm:left-1/2 sm:top-1/2 sm:h-[86vh] sm:w-[92vw] sm:max-w-[900px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl"
          >
            {/* Sheet Header */}
            <div className="flex items-center justify-between gap-3 border-b border-sand bg-white px-4 py-3.5 sm:px-6">
              <div className="min-w-0">
                <h2 className="truncate font-serif text-lg font-semibold text-brand sm:text-xl">
                  {pickerSlotIndex === 0
                    ? copy.pickerFront
                    : pickerSlotIndex === slots.length - 1
                      ? copy.pickerBack
                      : copy.pickerPage(pickerSlotIndex + 1)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPickerSlotIndex(null)}
                className="inline-flex min-h-9 shrink-0 items-center rounded-full bg-brand px-4 text-xs font-semibold text-white transition hover:bg-brand-dark"
              >
                {copy.done}
              </button>
            </div>

            {/* Horizontal Magazine Filter Chips */}
            <div className="border-b border-sand bg-white px-3 py-2.5 sm:px-6">
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setFilterMagId('all')}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    filterMagId === 'all'
                      ? 'bg-brand text-white'
                      : 'border border-sand bg-cream text-ink/75 hover:border-brand hover:text-brand'
                  }`}
                >
                  {copy.allMagazines}
                </button>
                {MIX_MAGAZINES.map((mag) => {
                  const active = filterMagId === mag.id
                  return (
                    <button
                      key={mag.id}
                      type="button"
                      onClick={() => setFilterMagId(mag.id)}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'bg-brand text-white'
                          : 'border border-sand bg-cream text-ink/75 hover:border-brand hover:text-brand'
                      }`}
                    >
                      {lang === 'bn' ? mag.nameBn : mag.name}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Filtered Page Thumbnails */}
            <div className="flex-1 overflow-y-auto p-3 pb-8 sm:p-5">
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 sm:gap-3 md:grid-cols-6">
                {pickerPages.map((page) => {
                  const isUsed = usedTemplateIds.has(page.id)
                  const photoCount = page.photoSlots?.length || 0
                  return (
                    <button
                      key={page.id}
                      type="button"
                      onClick={() => assignTemplateToPickerSlot(page.id)}
                      className={`group flex flex-col overflow-hidden rounded-xl border bg-white text-left transition hover:-translate-y-0.5 hover:shadow-md ${
                        isUsed ? 'border-emerald-600 ring-2 ring-emerald-600/70' : 'border-sand'
                      }`}
                    >
                      <div className="relative">
                        <PageArtwork page={page} compact />
                        {isUsed && (
                          <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold text-white shadow-xs">
                            <Check size={9} strokeWidth={3} /> {copy.used}
                          </span>
                        )}
                        <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-0.5 rounded-full bg-brand-dark/85 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                          {photoCount > 0 ? (
                            <>
                              {photoCount} <Camera size={9} />
                            </>
                          ) : (
                            copy.textBadge
                          )}
                        </span>
                      </div>
                      <div className="border-t border-sand px-1.5 py-1.5">
                        <p className="truncate text-[10px] font-semibold text-ink">
                          {lang === 'bn' ? page.magazineNameBn : page.magazineName}
                        </p>
                        <p className="truncate text-[9px] text-ink/55">
                          {page.role === 'front' ? copy.frontCover : page.role === 'back' ? copy.backCover : `p${page.pageNumber}`}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
