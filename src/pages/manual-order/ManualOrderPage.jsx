import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, ChevronDown, Eye, ImagePlus, Plus, Trash2 } from 'lucide-react'
import Container from '../../shared/ui/Container'
import Button from '../../shared/ui/Button'
import DesignThumbImage from '../../shared/ui/DesignThumbImage'
import { OrderFormSkeleton } from '../../shared/ui/Skeletons'
import { StockOutBanner } from '../../shared/ui/StockOutNotice'
import useAsync from '../../shared/hooks/useAsync'
import useProductStock from '../../shared/hooks/useProductStock'
import useSoftKeyboardOpen from '../../shared/hooks/useSoftKeyboardOpen'
import { areAllItemsInactive, isItemInactive, stockKeyForManualCardId } from '../../shared/utils/productStock'
import { getActiveAddons, getFrameDesigns, getFrameProducts, getGiftCards, getWishCards, getManualOrderCatalog, getMiniMagazines, getOrderSettings, getPolaroidProducts, getProducts, getSizes, getSongBooks, ordersApi } from '../../shared/services/contentService'
import { auth } from '../../shared/services/firebaseClient'
import { lookupDeliveryByPhone, normalizePhoneKey, rememberSavedDelivery } from '../../shared/utils/customerAutofill'
import { parseOptions } from '../../shared/utils/options'
import { borderColorsForFrameSize, findFrameBorderColor } from '../../shared/utils/frameSizeMapping'
import { formatPrice } from '../../shared/utils/format'
import { photoVault } from './photoVault'
import { draftHasPhotoRefs, guestOrderDraft, hasGuestOrderProgress, rehydrateDraftPhotos } from './guestOrderDraft'
import useOrderBackGuard from './useOrderBackGuard'
import { deliveryFee, expeditedSurcharge, minimumDeliveryDate, orderImageType, validBangladeshPhone, validWhatsAppPhone } from '../../shared/utils/manualOrderRules'
import { inputClass } from '../../admin/classes'
import { MANUAL_ORDER_CATALOG_DEFAULTS, mergeManualOrderCatalog, miniPhotoLimits } from './catalog'
import { photoStripPricing, polaroidPricing } from '../polaroids/packs'
import { magazinePhotoGuide } from '../../shared/utils/magazinePhotoGuide'
import { availableSizes, giftCardPrice, sizeById } from '../gift-card/sizes'
import {
  CATEGORIES,
  CATEGORY_FIELDS,
  MEDIA_API,
  PRODUCT_META,
  STEP_LABELS,
  canRead,
  makeItem,
  makePhotoStripConfiguration,
  newGiftCard,
  newId,
  newWishCard,
} from './manualOrderConfig'
import { UploadPicker } from './components/UploadPicker'
import { ItemHeader, MagazineHeroCard, ProductChoiceCard, ProductSectionCard, field } from './components/ManualOrderCards'
import OrderSuccessView from './components/OrderSuccessView'
import ManualOrderModals from './components/ManualOrderModals'
import { ManualOrderCustomerStep, ManualOrderDeliveryStep } from './components/ManualOrderDeliveryStep'
import ManualOrderReviewStep from './components/ManualOrderReviewStep'
import ManualOrderMobileBar from './components/ManualOrderMobileBar'

export default function ManualOrderPage() {
  const navigate = useNavigate()
  const initialDraftRef = useRef(undefined)
  if (initialDraftRef.current === undefined) initialDraftRef.current = guestOrderDraft.load()
  const savedDraft = initialDraftRef.current
  const productsData = useAsync(getProducts)
  const addonsData = useAsync(getActiveAddons)
  const polaroidCatalogData = useAsync(getPolaroidProducts)
  const miniCatalogData = useAsync(getMiniMagazines)
  const songCatalogData = useAsync(getSongBooks)
  const giftCatalogData = useAsync(getGiftCards)
  const wishCatalogData = useAsync(getWishCards)
  const sizesData = useAsync(getSizes)
  const settingsData = useAsync(getOrderSettings)
  const manualCatalogData = useAsync(getManualOrderCatalog)
  const designsData = useAsync(getFrameDesigns)
  const frameProductsData = useAsync(getFrameProducts)
  const { loading: stockLoading, isStockOut, noteFor } = useProductStock()
  const signedInUid = auth?.currentUser?.uid || ''
  const ownOrdersData = useAsync(() => (signedInUid && ordersApi?.mine ? ordersApi.mine(signedInUid).catch(() => []) : Promise.resolve([])), [signedInUid])
  const ownOrders = ownOrdersData.data ?? []
  const frameDesigns = designsData.data ?? []
  const frameProductsList = frameProductsData.data ?? []
  const [previewDesign, setPreviewDesign] = useState(null)
  const [selected, setSelected] = useState(() => savedDraft?.selected ?? {})
  const [polaroid, setPolaroid] = useState(() => ({
    productId: savedDraft?.polaroid?.productId || '',
    quantity: savedDraft?.polaroid?.quantity ?? 9,
    notes: savedDraft?.polaroid?.notes || '',
    photos: [],
    reference: null,
  }))
  const [photoStrips, setPhotoStrips] = useState(() => Array.isArray(savedDraft?.photoStrips) ? savedDraft.photoStrips.map((item) => ({ ...item, photos: [] })) : [])
  const [frames, setFrames] = useState(() => Array.isArray(savedDraft?.frames) ? savedDraft.frames.map((group) => ({ ...group, configurations: Array.isArray(group.configurations) ? group.configurations.map((cfg) => ({ ...cfg, photos: [] })) : [] })) : [])
  const [expandedFrameKey, setExpandedFrameKey] = useState(() => savedDraft?.expandedFrameKey || '')
  const [miniBooks, setMiniBooks] = useState(() => Array.isArray(savedDraft?.miniBooks) ? savedDraft.miniBooks.map((item) => ({ ...item, photos: [] })) : [])
  const [magazines, setMagazines] = useState(() => Array.isArray(savedDraft?.magazines) ? savedDraft.magazines.map((item) => ({ ...item, photos: [] })) : [])
  const [songBooks, setSongBooks] = useState(() => Array.isArray(savedDraft?.songBooks) ? savedDraft.songBooks.map((item) => ({ ...item, photos: [] })) : [])
  const [giftCards, setGiftCards] = useState(() => Array.isArray(savedDraft?.giftCards) ? savedDraft.giftCards : [])
  const [wishCards, setWishCards] = useState(() => Array.isArray(savedDraft?.wishCards) ? savedDraft.wishCards.map((item) => ({ ...item, photos: [] })) : [])
  const [catalogAddons, setCatalogAddons] = useState(() => Array.isArray(savedDraft?.catalogAddons) ? savedDraft.catalogAddons.map((item) => ({ ...item, photos: [] })) : [])
  const [delivery, setDelivery] = useState(() => ({ recipient: '', phone: '', address: '', city: '', area: '', date: '', ...(savedDraft?.delivery ?? {}) }))
  const [customer, setCustomer] = useState(() => ({ name: '', instagram: '', whatsapp: '', ...(savedDraft?.customer ?? {}) }))
  const lastAutofilledPhoneRef = useRef('')
  const [step, setStep] = useState(() => Math.min(4, Math.max(0, Number(savedDraft?.step) || 0)))
  const [expandedProduct, setExpandedProduct] = useState(() => savedDraft?.expandedProduct ?? null)
  const [magazineSizePreviewOpen, setMagazineSizePreviewOpen] = useState(false)
  const [leaveConfirm, setLeaveConfirm] = useState(null)
  const [backNotice, setBackNotice] = useState('')
  const backNoticeTimerRef = useRef(null)
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [progress, setProgress] = useState('')
  const [uploadStatus, setUploadStatus] = useState({ completed: 0, total: 0 })
  const [success, setSuccess] = useState(null)
  const [searchParams] = useSearchParams()
  const requestKey = useRef(newId())
  const uploaded = useRef(new Map())
  const autoStartedProductRef = useRef(Boolean(savedDraft))
  const draftHydratedRef = useRef(!draftHasPhotoRefs(savedDraft))
  const inlineActionsRef = useRef(null)
  const [inlineActionsVisible, setInlineActionsVisible] = useState(false)
  const keyboardOpen = useSoftKeyboardOpen(step)

  useEffect(() => {
    let alive = true
    if (!savedDraft) {
      photoVault.clear()
      return undefined
    }
    if (!draftHasPhotoRefs(savedDraft)) return undefined
    rehydrateDraftPhotos(savedDraft, photoVault)
      .then((restored) => {
        if (!alive || !restored) return
        const mergeMedia = (currentList, restoredList) => {
          const byKey = new Map(restoredList.map((entry) => [entry.key, entry]))
          return currentList.map((item) => {
            const match = byKey.get(item.key)
            if (!match || item.photos?.length) return item
            const photos = match.photos || []
            return {
              ...item,
              photos,
              ...(match.reference && !item.reference ? { reference: match.reference } : {}),
              ...(typeof item.frontId === 'string' ? { frontId: photos.some((p) => p.id === item.frontId) ? item.frontId : '' } : {}),
              ...(typeof item.backId === 'string' ? { backId: photos.some((p) => p.id === item.backId) ? item.backId : '' } : {}),
            }
          })
        }
        setPolaroid((current) => ({
          ...current,
          photos: current.photos?.length ? current.photos : (restored.polaroid?.photos || []),
          reference: current.reference || restored.polaroid?.reference || null,
        }))
        setPhotoStrips((current) => mergeMedia(current, restored.photoStrips))
        setFrames((current) => {
          const groupMap = new Map(restored.frames.map((group) => [group.key, group.configurations || []]))
          return current.map((group) => {
            const restoredConfigs = groupMap.get(group.key)
            return restoredConfigs ? { ...group, configurations: mergeMedia(group.configurations || [], restoredConfigs) } : group
          })
        })
        setMiniBooks((current) => mergeMedia(current, restored.miniBooks))
        setMagazines((current) => mergeMedia(current, restored.magazines))
        setSongBooks((current) => mergeMedia(current, restored.songBooks))
        setWishCards((current) => mergeMedia(current, restored.wishCards))
        setCatalogAddons((current) => mergeMedia(current, restored.catalogAddons))
      })
      .finally(() => {
        draftHydratedRef.current = true
      })
    return () => { alive = false }
  }, [])

  useEffect(() => () => clearTimeout(backNoticeTimerRef.current), [])

  const hasProgress = hasGuestOrderProgress({ step, selected, delivery, customer, polaroid })
  useEffect(() => {
    if (success) {
      guestOrderDraft.clear()
      return
    }
    if (!draftHydratedRef.current) return
    if (!hasProgress) {
      guestOrderDraft.clear()
      return
    }
    guestOrderDraft.save({
      step,
      expandedProduct,
      expandedFrameKey,
      selected,
      polaroid,
      photoStrips,
      frames,
      miniBooks,
      magazines,
      songBooks,
      giftCards,
      wishCards,
      catalogAddons,
      delivery,
      customer,
    })
  }, [hasProgress, success, step, expandedProduct, expandedFrameKey, selected, polaroid, photoStrips, frames, miniBooks, magazines, songBooks, giftCards, wishCards, catalogAddons, delivery, customer])

  const dismissActiveInput = () => {
    if (typeof document !== 'undefined' && document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur()
    }
  }

  const { leave: leaveOrderForm } = useOrderBackGuard({
    enabled: hasProgress && !success,
    locked: submitting,
    onStepBack: () => {
      if (leaveConfirm) return true
      if (previewDesign) { setPreviewDesign(null); return true }
      if (magazineSizePreviewOpen) { setMagazineSizePreviewOpen(false); return true }
      if (step > 0) {
        dismissActiveInput()
        const nextStep = Math.max(0, step - 1)
        setErrors({})
        setStep(nextStep)
        window.scrollTo({ top: 0, behavior: 'smooth' })
        setBackNotice(`Moved back to ${STEP_LABELS[nextStep]} — your details are saved.`)
        clearTimeout(backNoticeTimerRef.current)
        backNoticeTimerRef.current = setTimeout(() => setBackNotice(''), 3200)
        return true
      }
      return false
    },
    onRequestLeave: () => {
      dismissActiveInput()
      setLeaveConfirm({ mode: 'back' })
    },
    onExitToHome: () => navigate('/', { replace: true }),
  })

  useEffect(() => {
    if (!leaveConfirm) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setLeaveConfirm(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [leaveConfirm])

  const handleHomeClick = (event) => {
    if (!hasProgress || success || submitting) return
    event.preventDefault()
    dismissActiveInput()
    setLeaveConfirm({ mode: 'home' })
  }

  const handleConfirmLeave = () => {
    const mode = leaveConfirm?.mode || 'back'
    setLeaveConfirm(null)
    guestOrderDraft.clear()
    photoVault.clear()
    leaveOrderForm(mode)
  }

  const productCatalog = productsData.data ?? []
  const polaroidProducts = polaroidCatalogData.data ?? []
  const activePolaroidProduct = polaroidProducts.find((product) => !isItemInactive(product)) ?? polaroidProducts[0]
  const polaroidProduct = polaroidProducts.find((product) => product.id === polaroid.productId) ?? activePolaroidProduct ?? productCatalog.find((product) => product.id === 'polaroids')
  const photoStripProduct = productCatalog.find((product) => product.id === 'photo-strip')
  const miniProducts = miniCatalogData.data ?? []
  const songProducts = songCatalogData.data ?? []
  const giftProducts = giftCatalogData.data ?? []
  const wishProducts = wishCatalogData.data ?? []
  const firstActiveMini = miniProducts.find((row) => !isItemInactive(row)) ?? miniProducts[0]
  const firstActiveSong = songProducts.find((row) => !isItemInactive(row)) ?? songProducts[0]
  const firstActiveGift = giftProducts.find((row) => !isItemInactive(row)) ?? giftProducts[0]
  const firstActiveWish = wishProducts.find((row) => !isItemInactive(row)) ?? wishProducts[0]
  const polaroidUnitPrice = Number(polaroidProduct?.unitPrice) || 0
  const polaroidMinimum = Math.max(1, Number(polaroidProduct?.minQuantity) || 9)
  const photoStripPrice = Number(photoStripProduct?.unitPrice) || 0
  const photoStripDesigns = (Array.isArray(photoStripProduct?.designs) ? photoStripProduct.designs : []).filter((design) => design?.id && design.image)
  const pricedPolaroids = polaroidPricing({ ...polaroidProduct, unitPrice: polaroidUnitPrice }, Number(polaroid.quantity) || polaroidMinimum)
  const photoStripQuantity = photoStrips.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
  const pricedPhotoStrip = photoStripPricing(photoStripProduct, photoStripQuantity || 1)
  useEffect(() => { setPolaroid((current) => Number(current.quantity) < polaroidMinimum ? { ...current, quantity: polaroidMinimum } : current) }, [polaroidMinimum, polaroidProduct?.id])
  const frameProduct = productCatalog.find((product) => product.id === 'frame')
  const frameOptions = useMemo(() => parseOptions(frameProduct?.options), [frameProduct?.options])
  const borderColorsForFrameConfig = (optionId, designId = '') => {
    const selectedDesign = designId && designId !== 'custom'
      ? frameDesigns.find((design) => design.id === designId && design.sizeId === optionId)
      : null
    return borderColorsForFrameSize(frameProductsList, optionId, frameOptions, {
      frameId: selectedDesign?.frameId || '',
      frameDesigns,
    })
  }
  const designsBySize = useMemo(() => frameDesigns.reduce((groups, design) => {
    if (design?.sizeId && design?.image) (groups[design.sizeId] ??= []).push(design)
    return groups
  }, {}), [frameDesigns])
  const inactiveFrameSizeIds = useMemo(() => {
    const set = new Set()
    for (const [sizeId, list] of Object.entries(designsBySize)) {
      if (list.length > 0 && list.every((design) => design.inactive)) set.add(sizeId)
    }
    return set
  }, [designsBySize])
  const allFramesInactive = (frameDesigns.length > 0 && frameDesigns.every((design) => design.inactive)) || isItemInactive(frameProduct)
  const sizes = sizesData.data ?? []
  const manualCatalog = mergeManualOrderCatalog(manualCatalogData.data ?? MANUAL_ORDER_CATALOG_DEFAULTS)
  const manualCards = PRODUCT_META.map((meta) => {
    const card = { ...manualCatalog[meta.id], ...meta }
    if (meta.id === 'polaroids') {
      card.enabled = Boolean(manualCatalog.polaroids.enabled && polaroidProduct && polaroidProduct.status !== 'Coming soon' && polaroidUnitPrice > 0)
      if (polaroidProduct) Object.assign(card, { title: polaroidProduct.name || card.title, description: polaroidProduct.description || card.description, image: polaroidProduct.image || '', imageUpdatedAt: 0 })
    }
    if (meta.id === 'miniMagazines') { card.enabled = Boolean(manualCatalog.miniMagazines.enabled && miniProducts.length); if (firstActiveMini) Object.assign(card, { title: firstActiveMini.title || card.title, description: firstActiveMini.description || card.description, image: firstActiveMini.image || '', imageUpdatedAt: 0 }) }
    if (meta.id === 'songBooks') { card.enabled = Boolean(manualCatalog.songBooks.enabled && songProducts.length); card.title = manualCatalog.songBooks.title || 'Song Book'; card.description = ''; if (firstActiveSong) Object.assign(card, { image: firstActiveSong.image || '', imageUpdatedAt: 0 }) }
    if (meta.id === 'giftCards') { card.enabled = Boolean(manualCatalog.giftCards.enabled && giftProducts.length); card.title = manualCatalog.giftCards.title || 'Gift Card'; if (firstActiveGift) Object.assign(card, { description: firstActiveGift.description || card.description, image: firstActiveGift.image || '', imageUpdatedAt: 0 }) }
    if (meta.id === 'wishCards') { card.enabled = Boolean(manualCatalog.wishCards.enabled && wishProducts.length); card.title = manualCatalog.wishCards.title || 'Wish Card'; if (firstActiveWish) Object.assign(card, { description: firstActiveWish.description || card.description, image: firstActiveWish.image || '', imageUpdatedAt: 0 }) }
    if (meta.id === 'photoStrip') {
      card.enabled = Boolean(photoStripProduct && manualCatalog.photoStrip.enabled && photoStripProduct.status !== 'Coming soon' && photoStripDesigns.length > 0 && photoStripPrice > 0)
      if (photoStripProduct) Object.assign(card, { title: photoStripProduct.name || card.title, description: photoStripProduct.description || card.description, image: photoStripProduct.image || '', imageUpdatedAt: 0 })
    }
    return card
  }).filter((card) => card.enabled).sort((a, b) => Number(a.order) - Number(b.order))
  const miniProductFor = (item) => miniProducts.find((row) => row.id === item?.productId) ?? firstActiveMini
  const miniLimitsFor = (item) => miniPhotoLimits(miniProductFor(item) ?? manualCatalog.miniMagazines)
  const songProductFor = (item) => songProducts.find((row) => row.id === item?.productId) ?? firstActiveSong
  const extraAddonCatalog = (addonsData.data ?? []).filter((addon) => !['frame', 'polaroids', 'photo-strip'].includes(addon.id)).map((addon) => ({ ...addon, product: productCatalog.find((product) => product.id === addon.id) })).filter((addon) => addon.product && addon.product.status !== 'Coming soon')
  const a4Sizes = sizes.filter((size) => size.format === 'A4' && size.price > 0 && size.pages >= 4 && size.pages <= 40 && size.pages % 4 === 0).sort((a, b) => a.pages - b.pages)
  const a5Sizes = sizes.filter((size) => size.format === 'A5' && [4, 8].includes(size.pages) && size.price > 0).sort((a, b) => a.pages - b.pages)
  const magazineOptions = [...a4Sizes, ...a5Sizes]
  const isCatalogInactiveSelection = (selectionId) => {
    if (selectionId === 'frames') return allFramesInactive
    if (selectionId === 'polaroids') return areAllItemsInactive(polaroidProducts) || (!polaroidProducts.length && isItemInactive(polaroidProduct))
    if (selectionId === 'miniMagazines') return areAllItemsInactive(miniProducts)
    if (selectionId === 'songBooks') return areAllItemsInactive(songProducts)
    if (selectionId === 'giftCards') return areAllItemsInactive(giftProducts)
    if (selectionId === 'wishCards') return areAllItemsInactive(wishProducts)
    if (selectionId === 'photoStrip') return isItemInactive(photoStripProduct)
    if (String(selectionId).startsWith('addon-')) {
      const addon = extraAddonCatalog.find((row) => `addon-${row.id}` === selectionId)
      return Boolean(addon && (isItemInactive(addon) || isItemInactive(addon.product) || addon.catalogInactive))
    }
    return false
  }
  const isSelectionStockOut = (selectionId) => isStockOut(stockKeyForManualCardId(selectionId)) || isCatalogInactiveSelection(selectionId)
  const magazineCard = manualCards.find((card) => card.id === 'magazines') || null
  const hasMagazineCard = Boolean(magazineCard)
  const allStep0Cards = [
    ...manualCards.map((card) => ({ ...card, selectionId: card.id })),
    ...extraAddonCatalog.map((addon) => ({ id: `addon-${addon.id}`, selectionId: `addon-${addon.id}`, title: addon.name, image: addon.image, icon: ImagePlus, tint: 'bg-[#F3E9EC]' })),
  ]
  const otherStep0Cards = magazineCard ? allStep0Cards.filter((card) => card.id !== 'magazines') : allStep0Cards
  const selectedStep0Cards = allStep0Cards.filter((card) => selected[card.selectionId])
  const selectedStockOutCards = selectedStep0Cards.filter((card) => isSelectionStockOut(card.selectionId))
  const magazineFormatSummary = [a4Sizes.length && 'A4', a5Sizes.length && 'A5'].filter(Boolean).join(' & ')
  const loading = productsData.loading || addonsData.loading || polaroidCatalogData.loading || miniCatalogData.loading || songCatalogData.loading || giftCatalogData.loading || wishCatalogData.loading || sizesData.loading || settingsData.loading || manualCatalogData.loading || designsData.loading || frameProductsData.loading || stockLoading
  const loadError = productsData.error || addonsData.error || polaroidCatalogData.error || miniCatalogData.error || songCatalogData.error || giftCatalogData.error || wishCatalogData.error || sizesData.error || settingsData.error || manualCatalogData.error || designsData.error || frameProductsData.error
  const items = [
    ...(selected.polaroids ? [{ key: 'polaroids', type: 'polaroids', qty: Number(polaroid.quantity) || 0, price: polaroidUnitPrice, lineTotal: pricedPolaroids.total, photos: polaroid.photos, reference: polaroid.reference }] : []),
    ...(selected.frames ? frames.flatMap((group) => (group.configurations ?? []).map((configuration) => { const basePrice = frameOptions.find((option) => option.id === group.optionId)?.price || 0; const designPrice = frameDesigns.find((design) => design.id === configuration.designId)?.price; const quantity = Number(configuration.quantity) || 1; const price = designPrice > 0 ? designPrice : basePrice; return { ...configuration, type: 'frame', optionId: group.optionId, qty: 1, quantity, price, lineTotal: price * quantity } })) : []),
    ...(selected.miniMagazines ? miniBooks.map((item) => { const product = miniProducts.find((row) => row.id === item.productId) ?? firstActiveMini; return { ...item, type: 'mini-magazine', price: Number(product?.price) || 0, product } }) : []),
    ...(selected.magazines ? magazines.map((item) => ({ ...item, type: 'magazine', price: (magazineOptions.find((option) => option.id === item.sizeId)?.price || 0) + (item.wrapping ? 30 : 0) })) : []),
    ...(selected.songBooks ? songBooks.map((item) => { const book = songProducts.find((row) => row.id === item.productId) ?? firstActiveSong; return { ...item, type: 'song-book', price: Number(book?.price12) || 0, product: book } }) : []),
    ...(selected.giftCards ? giftCards.map((item) => { const gift = giftProducts.find((row) => row.id === item.productId) ?? firstActiveGift; return { ...item, type: 'gift-card', qty: 1, quantity: 1, price: giftCardPrice(gift, item.sizeId), product: gift } }) : []),
    ...(selected.wishCards ? wishCards.map((item) => { const gift = wishProducts.find((row) => row.id === item.productId) ?? firstActiveWish; return { ...item, type: 'wish-card', qty: 1, quantity: 1, price: giftCardPrice(gift, item.sizeId), product: gift } }) : []),
    // One line per Photo Strip setup; the combined offer price is shared out by quantity so the lines add up to the total.
    ...(selected.photoStrip ? (() => { let allocated = 0; return photoStrips.map((item, index) => { const quantity = Number(item.quantity) || 1; const lineTotal = index === photoStrips.length - 1 ? pricedPhotoStrip.total - allocated : Math.floor(pricedPhotoStrip.total * quantity / (photoStripQuantity || 1)); allocated += lineTotal; return { ...item, type: 'photo-strip', qty: 1, quantity, price: lineTotal, lineTotal, design: item.designId === 'custom' ? { id: 'custom', name: 'My own design' } : photoStripDesigns.find((design) => design.id === item.designId) } }) })() : []),
    ...catalogAddons
      .filter((item) => selected[`addon-${item.productId}`])
      .map((item) => {
        const addon = extraAddonCatalog.find((row) => row.id === item.productId)
        const options = parseOptions(addon?.product?.options)
        const option = options.find((row) => row.id === item.optionId) ?? options[0]
        const unitPrice = Number(option?.price ?? addon?.product?.unitPrice) || 0
        const quantity = Math.max(1, Number(item.quantity) || 1)
        return { ...item, type: 'catalog-addon', addon, option, qty: quantity, quantity, price: unitPrice, lineTotal: unitPrice * quantity }
      }),
  ]
  const productSubtotal = items.reduce((sum, item) => sum + (Number(item.lineTotal) || (Number(item.price) || 0) * (Number(item.qty ?? item.quantity) || 0)), 0)
  const hasPolaroids = Boolean(selected.polaroids)
  const hasRushProducts = Boolean(selected.magazines || selected.songBooks)
  const earliest = delivery.area ? minimumDeliveryDate({ area: delivery.area, hasPolaroids }) : ''
  const surcharge = delivery.date ? expeditedSurcharge({ date: delivery.date, area: delivery.area, hasRushProducts }) : 0
  const deliverySettings = settingsData.data ?? {}
  const shipping = deliveryFee(delivery.area, deliverySettings)
  const total = productSubtotal + shipping + (surcharge || 0)

  const setItemList = (setter, key, fieldName, value) => setter((list) => list.map((item) => item.key === key ? { ...item, [fieldName]: value } : item))
  const addItem = (setter, type, initial = {}) => setter((list) => [...list, { ...makeItem(type), ...initial }])
  const removeProductItem = (setter, list, productId, itemKey) => {
    const remaining = list.filter((item) => item.key !== itemKey)
    setter(remaining)
    if (!remaining.length) {
      setSelected((current) => ({ ...current, [productId]: false }))
      setExpandedProduct((current) => current === productId ? null : current)
    }
  }
  const toggleProduct = (id) => {
    const enabling = !selected[id]
    if (enabling && isSelectionStockOut(id)) return
    setErrors((current) => {
      if (!current.products) return current
      const { products: _products, ...remaining } = current
      return remaining
    })
    if (enabling) {
      setExpandedProduct(id)
      if (id.startsWith('addon-')) { const productId = id.slice(6); const addon = extraAddonCatalog.find((row) => row.id === productId); const firstOption = parseOptions(addon?.product?.options)[0]; setCatalogAddons((current) => current.some((item) => item.productId === productId) ? current : [...current, { key: newId(), productId, optionId: firstOption?.id || '', quantity: 1, photos: [], notes: '' }]) }
      if (id === 'frames' && !frames.length) {
        const group = makeItem('frame')
        setFrames([group])
        setExpandedFrameKey(group.configurations[0].key)
      } else if (id === 'frames') setExpandedFrameKey(frames[0]?.configurations[0]?.key || '')
      if (id === 'miniMagazines' && !miniBooks.length) setMiniBooks([{ ...makeItem('mini-magazine'), productId: miniProducts[0]?.id || '' }])
      if (id === 'magazines' && !magazines.length) setMagazines([makeItem('magazine')])
      if (id === 'songBooks' && !songBooks.length) setSongBooks([{ ...makeItem('song-book'), productId: songProducts[0]?.id || '' }])
      if (id === 'giftCards' && !giftCards.length) setGiftCards([newGiftCard(giftProducts[0])])
      if (id === 'wishCards' && !wishCards.length) setWishCards([newWishCard(wishProducts[0])])
      if (id === 'photoStrip' && !photoStrips.length) setPhotoStrips([makePhotoStripConfiguration()])
    } else if (expandedProduct === id) setExpandedProduct(null)
    setSelected((current) => ({ ...current, [id]: !current[id] }))
  }
  const startMagazineOrder = () => {
    if (isSelectionStockOut('magazines')) return
    setErrors((current) => {
      if (!current.products) return current
      const { products: _products, ...remaining } = current
      return remaining
    })
    setSelected((current) => (current.magazines ? current : { ...current, magazines: true }))
    setMagazines((current) => (current.length ? current : [makeItem('magazine')]))
    setExpandedProduct('magazines')
    setStep(1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const clearStockOutSelections = () => {
    if (!selectedStockOutCards.length) return
    setSelected((current) => {
      const next = { ...current }
      selectedStockOutCards.forEach((card) => { next[card.selectionId] = false })
      return next
    })
    setErrors((current) => {
      const { products: _products, ...rest } = current
      return rest
    })
    if (selectedStep0Cards.length === selectedStockOutCards.length && step > 0) setStep(0)
  }
  useEffect(() => {
    if (step !== 0 || stockLoading || !selectedStockOutCards.length) return
    setSelected((current) => {
      const next = { ...current }
      let changed = false
      selectedStockOutCards.forEach((card) => {
        if (next[card.selectionId]) {
          next[card.selectionId] = false
          changed = true
        }
      })
      return changed ? next : current
    })
  }, [step, stockLoading, selectedStockOutCards.length])
  useEffect(() => {
    if (loading || loadError || autoStartedProductRef.current) return
    const requested = (searchParams.get('product') || '').trim().toLowerCase()
    if (!requested) return
    if ((requested === 'magazine' || requested === 'magazines') && hasMagazineCard && !isSelectionStockOut('magazines')) {
      autoStartedProductRef.current = true
      setSelected((current) => (current.magazines ? current : { ...current, magazines: true }))
      setMagazines((current) => (current.length ? current : [makeItem('magazine')]))
      setExpandedProduct('magazines')
      setStep(1)
    }
  }, [loading, loadError, searchParams, hasMagazineCard])
  useEffect(() => {
    if (step !== 1 || !expandedProduct || window.innerWidth >= 640) return
    const panel = document.getElementById(`config-${expandedProduct}`)
    if (panel && typeof panel.scrollIntoView === 'function') panel.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [expandedProduct, step])
  useEffect(() => {
    if (!Object.keys(errors).length) return undefined
    const frame = window.requestAnimationFrame(() => {
      const errorMessage = [...document.querySelectorAll('.text-red-700')]
        .find((element) => element.getClientRects().length > 0)
      if (!errorMessage) return
      const fieldControl = errorMessage.closest('label')?.querySelector('input:not([type="hidden"]), select, textarea')
      const target = fieldControl || errorMessage
      target.scrollIntoView({ behavior: 'smooth', block: 'center' })
      if (fieldControl && !fieldControl.disabled) fieldControl.focus({ preventScroll: true })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [errors, step])
  const cardStartingPrice = (id) => {
    if (id.startsWith('addon-')) { const addon = extraAddonCatalog.find((row) => `addon-${row.id}` === id); const option = parseOptions(addon?.product?.options)[0]; return Number(option?.price ?? addon?.product?.unitPrice) || Infinity }
      if (id === 'polaroids') return polaroidPricing({ ...polaroidProduct, unitPrice: polaroidUnitPrice }, polaroidMinimum).total
    if (id === 'frames') return Math.min(...frameOptions.map((option) => option.price).filter((price) => price > 0), Infinity)
    if (id === 'miniMagazines') return Number(miniProducts[0]?.price)
    if (id === 'magazines') return Math.min(...magazineOptions.map((option) => option.price).filter((price) => price > 0), Infinity)
    if (id === 'photoStrip') return photoStripPrice ? photoStripPricing(photoStripProduct, 1).total : Infinity
    if (id === 'songBooks') return Number(songProducts[0]?.price12)
    if (id === 'giftCards') return Math.min(...availableSizes(giftProducts[0]).map((size) => giftCardPrice(giftProducts[0], size.id)), Infinity)
    if (id === 'wishCards') return Math.min(...availableSizes(wishProducts[0]).map((size) => giftCardPrice(wishProducts[0], size.id)), Infinity)
    return Infinity
  }
  const cardImageUrl = (card) => MEDIA_API && card.imageUpdatedAt ? `${MEDIA_API}/manual-order-cards/${encodeURIComponent(card.id)}?v=${card.imageUpdatedAt}` : ''
  const canAddItems = (id, count) => count < Number(manualCatalog[id]?.maxItems || 20)

  const productSelectionErrors = () => {
    if (selectedStockOutCards.length) return { products: `${selectedStockOutCards.map((card) => card.title).join(', ')} is currently out of stock. Remove it to continue.` }
    return items.length ? {} : { products: 'Choose at least one product to continue.' }
  }
  const productErrors = () => {
    const next = {}
    if (selectedStockOutCards.length) next.products = `${selectedStockOutCards.map((card) => card.title).join(', ')} is currently out of stock. Remove it to continue.`
    if (!items.length) next.products = 'Choose at least one product to continue.'
    if (selected.frames && !frames.length) next.framesEmpty = 'Add at least one frame or unselect Frames.'
    if (selected.miniMagazines && !miniBooks.length) next.miniEmpty = 'Add at least one Mini Magazine or unselect it.'
    if (selected.magazines && !magazines.length) next.magazinesEmpty = 'Add at least one Magazine or unselect it.'
    if (selected.giftCards && !giftCards.length) next.giftEmpty = 'Add at least one Gift Card or unselect it.'
    if (selected.wishCards && !wishCards.length) next.wishEmpty = 'Add at least one Wish Card or unselect it.'
    if (selected.songBooks && !songBooks.length) next.songBooksEmpty = 'Add at least one Song Book or unselect it.'
    if (selected.polaroids) {
      if (Number(polaroid.quantity) < polaroidMinimum) next.polaroidQuantity = `The minimum Polaroid order is ${polaroidMinimum} pieces.`
      if (polaroid.photos.length !== Number(polaroid.quantity)) next.polaroidPhotos = `Upload exactly ${Number(polaroid.quantity) || 0} photos, one for each Polaroid.`
    }
    if (selected.photoStrip) {
      if (!photoStrips.length) next.photoStripEmpty = 'Add at least one Photo Strip configuration.'
      photoStrips.forEach((item) => {
        if (item.designId !== 'custom' && !photoStripDesigns.some((design) => design.id === item.designId)) next[`photoStrip-${item.key}-design`] = 'Choose a design for this Photo Strip.'
        if (!item.photos.length) next[`photoStrip-${item.key}-photos`] = 'Add at least one photo for this Photo Strip.'
        if (!Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1 || Number(item.quantity) > 9999) next[`photoStrip-${item.key}-quantity`] = 'Choose a quantity from 1 to 9999.'
      })
      if (photoStripQuantity > 9999) next.photoStripEmpty = 'The total Photo Strip quantity cannot be greater than 9999.'
    }
    catalogAddons.filter((item) => selected[`addon-${item.productId}`]).forEach((item) => {
      const addon = extraAddonCatalog.find((row) => row.id === item.productId)
      const options = parseOptions(addon?.product?.options)
      if ((options.length && !options.some((option) => option.id === item.optionId)) || (!options.length && !(Number(addon?.product?.unitPrice) > 0)) || !item.photos.length) next[`addon-${item.key}`] = 'Choose an available option and add at least one product photo.'
      if (!Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1 || Number(item.quantity) > 999) next[`addon-${item.key}`] = 'Choose a quantity from 1 to 999.'
    })
    selected.frames && frames.flatMap((group) => group.configurations.map((configuration) => ({ group, configuration }))).forEach(({ group, configuration }, index) => {
      const key = configuration.key
      if (!frameOptions.some((option) => option.id === group.optionId)) next[`frame-${key}-option`] = `Choose an available size for Frame #${index + 1}.`
      else if (inactiveFrameSizeIds.has(group.optionId)) next[`frame-${key}-option`] = `This frame size is currently out of stock. Choose another size.`
      if (!Number.isInteger(Number(configuration.quantity)) || Number(configuration.quantity) < 1 || Number(configuration.quantity) > Number(manualCatalog.frames.maxQuantity || 20)) next[`frame-${key}-quantity`] = `Choose a quantity from 1 to ${Number(manualCatalog.frames.maxQuantity || 20)}.`
      const available = frameDesigns.filter((design) => design.sizeId === group.optionId && !design.inactive)
      const pickedDesign = frameDesigns.find((design) => design.id === configuration.designId)
      if (pickedDesign?.inactive) next[`frame-${key}-design`] = `This frame design is currently out of stock. Choose another design.`
      else if (configuration.designId !== 'custom' && !available.some((design) => design.id === configuration.designId)) next[`frame-${key}-design`] = available.length ? `Choose a design for Frame #${index + 1}.` : `No designs are currently available for this size.`
      const itemBorderColors = borderColorsForFrameConfig(group.optionId, configuration.designId)
      if (itemBorderColors.length > 0 && !findFrameBorderColor(itemBorderColors, configuration.borderColorId)) next[`frame-${key}-borderColor`] = `Choose a border color for Frame #${index + 1}.`
      if (!configuration.photos.length) next[`frame-${key}-photos`] = `Add at least one print photo for Frame #${index + 1}.`
    })
    if (selected.frames) {
      const sizeQuantities = new Map()
      frames.forEach((group) => sizeQuantities.set(group.optionId, (sizeQuantities.get(group.optionId) || 0) + group.configurations.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)))
      for (const [sizeId, quantity] of sizeQuantities) if (quantity > Number(manualCatalog.frames.maxQuantity || 20)) next[`frame-size-${sizeId}`] = `The maximum for this frame size is ${manualCatalog.frames.maxQuantity}.`
    }
    selected.miniMagazines && miniBooks.forEach((item, index) => {
      const limits = miniLimitsFor(item)
      const mini = miniProductFor(item)
      if (!mini || isItemInactive(mini)) next[`mini-${item.key}-product`] = 'This Mini Magazine is currently out of stock.'
      if (item.photos.length < limits.min || (limits.max && item.photos.length > limits.max)) next[`mini-${item.key}-photos`] = `Mini Magazine #${index + 1} needs ${limits.max ? (limits.max === limits.min ? `${limits.min}` : `${limits.min}–${limits.max}`) : `at least ${limits.min}`} photos.`
      if (!item.photos.some((photo) => photo.id === item.frontId)) next[`mini-${item.key}-front`] = 'Choose a front cover photo.'
      if (!item.photos.some((photo) => photo.id === item.backId)) next[`mini-${item.key}-back`] = 'Choose a back cover photo.'
    })
    selected.magazines && magazines.forEach((item, index) => {
      const size = magazineOptions.find((option) => option.id === item.sizeId)
      if (!size) next[`mag-${item.key}-size`] = `Choose an available size and page count for Magazine #${index + 1}.`
      for (const [id, label, required] of CATEGORY_FIELDS[item.category] ?? []) if (required && !String(item.custom[id] ?? '').trim()) next[`mag-${item.key}-${id}`] = `${label} is required.`
      if (item.photos.length < 2) next[`mag-${item.key}-photos`] = 'Add at least two photos to choose both covers.'
      if (!item.photos.some((photo) => photo.id === item.frontId)) next[`mag-${item.key}-front`] = 'Choose a front cover photo.'
      if (!item.photos.some((photo) => photo.id === item.backId)) next[`mag-${item.key}-back`] = 'Choose a back cover photo.'
    })
    selected.songBooks && songBooks.forEach((item, index) => {
      const song = songProductFor(item)
      if (!song || isItemInactive(song)) next[`song-${item.key}-product`] = 'This Song Book is currently out of stock.'
      if (!item.songName.trim()) next[`song-${item.key}-name`] = `Add the song name for Song Book #${index + 1}.`
      if (!item.lyrics.trim()) next[`song-${item.key}-lyrics`] = `Add the lyrics for Song Book #${index + 1}.`
      if (item.photos.length < 2) next[`song-${item.key}-photos`] = 'Add at least two photos to choose both covers.'
      if (!item.photos.some((photo) => photo.id === item.frontId)) next[`song-${item.key}-front`] = 'Choose a front cover photo.'
      if (!item.photos.some((photo) => photo.id === item.backId)) next[`song-${item.key}-back`] = 'Choose a back cover photo.'
    })
    selected.giftCards && giftCards.forEach((item, index) => {
      const gift = giftProducts.find((row) => row.id === item.productId) ?? firstActiveGift
      const size = sizeById(item.sizeId)
      if (!gift || isItemInactive(gift) || !size || !giftCardPrice(gift, size.id)) next[`gift-${item.key}-size`] = gift && isItemInactive(gift) ? 'This Gift Card is currently out of stock.' : 'Choose a card size.'
      if (!item.letter.trim()) next[`gift-${item.key}-letter`] = `Write the letter for Gift Card #${index + 1}.`
      else if (size && item.letter.length > size.letterLimit) next[`gift-${item.key}-letter`] = `Letter is too long for ${size.label} (max ${size.letterLimit} characters).`
    })
    selected.wishCards && wishCards.forEach((item, index) => {
      const wish = wishProducts.find((row) => row.id === item.productId) ?? firstActiveWish
      const size = sizeById(item.sizeId)
      if (!wish || isItemInactive(wish) || !size || !giftCardPrice(wish, size.id)) next[`wish-${item.key}-size`] = wish && isItemInactive(wish) ? 'This Wish Card is currently out of stock.' : 'Choose a Wish Card size.'
      if (item.photos.length !== 1) next[`wish-${item.key}-photo`] = `Upload one picture for Wish Card #${index + 1}.`
    })
    if (selected.giftCards && giftCards.length > Number(manualCatalog.giftCards.maxItems || 20)) next.giftEmpty = `You can add up to ${manualCatalog.giftCards.maxItems} Gift Cards to one order.`
    if (selected.wishCards && wishCards.length > Number(manualCatalog.wishCards.maxItems || 20)) next.wishEmpty = `You can add up to ${manualCatalog.wishCards.maxItems} Wish Cards to one order.`
    const frameCount = frames.reduce((count, group) => count + group.configurations.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0), 0)
    if (selected.frames && frameCount > Number(manualCatalog.frames.maxItems || 20)) next.framesEmpty = `You can add up to ${manualCatalog.frames.maxItems} individual frames to one order.`
    if (selected.miniMagazines && miniBooks.length > Number(manualCatalog.miniMagazines.maxItems || 20)) next.miniEmpty = `You can add up to ${manualCatalog.miniMagazines.maxItems} Mini Pocket Magazines to one order.`
    if (selected.magazines && magazines.length > Number(manualCatalog.magazines.maxItems || 20)) next.magazinesEmpty = `You can add up to ${manualCatalog.magazines.maxItems} magazines to one order.`
    if (selected.songBooks && songBooks.length > Number(manualCatalog.songBooks.maxItems || 20)) next.songBooksEmpty = `You can add up to ${manualCatalog.songBooks.maxItems} Song Books to one order.`
    if (selected.photoStrip && Number(manualCatalog.photoStrip.maxItems || 1) < 1) next.photoStripEmpty = 'Photo Strip is unavailable.'
    return next
  }
  const deliveryErrors = () => {
    const next = {}
    if (!delivery.recipient.trim()) next.recipient = 'Enter the recipient’s name.'
    if (!validBangladeshPhone(delivery.phone)) next.deliveryPhone = 'Enter a valid Bangladesh mobile number.'
    if (!delivery.address.trim()) next.address = 'Enter the full delivery address.'
    if (!delivery.city.trim()) next.city = 'Enter the city or district.'
    if (!delivery.area) next.area = 'Choose the delivery area.'
    if (!delivery.date) next.date = 'Choose a preferred delivery date.'
    else if (delivery.area && delivery.date < minimumDeliveryDate({ area: delivery.area, hasPolaroids })) next.date = `Choose ${earliest} or a later date for the selected products.`
    return next
  }
  const customerErrors = () => {
    const next = {}
    if (!customer.name.trim()) next.name = 'Enter your name.'
    if (!customer.instagram.trim() || !/^[A-Za-z0-9._]{1,30}$/.test(customer.instagram.replace(/^@/, '').trim())) next.instagram = 'Enter your Instagram username only.'
    if (!validWhatsAppPhone(customer.whatsapp)) next.whatsapp = 'Enter a valid WhatsApp number (Bangladesh or international).'
    return next
  }
  const advance = () => {
    dismissActiveInput()
    setBackNotice('')
    const next = step === 0 ? productSelectionErrors() : step === 1 ? productErrors() : step === 2 ? deliveryErrors() : customerErrors()
    setErrors(next)
    if (Object.keys(next).length) {
      if (step === 1) {
        const firstError = Object.keys(next).find((key) => /^(polaroid|photoStrip-|frame-|mini-|mag-|song-|gift-|wish-|addon-)/.test(key))
        const productId = firstError?.startsWith('frame-') ? 'frames'
          : firstError?.startsWith('mini-') ? 'miniMagazines'
            : firstError?.startsWith('mag-') ? 'magazines'
              : firstError?.startsWith('song-') ? 'songBooks'
                : firstError?.startsWith('gift-') ? 'giftCards'
            : firstError?.startsWith('wish-') ? 'wishCards'
                : firstError?.startsWith('polaroid') ? 'polaroids'
                  : firstError?.startsWith('photoStrip-') ? 'photoStrip'
                  : firstError?.startsWith('addon-') ? `addon-${catalogAddons.find((item) => firstError === `addon-${item.key}`)?.productId || ''}` : null
        if (productId) setExpandedProduct(productId)
        if (firstError?.startsWith('frame-')) {
          const invalidConfiguration = frames.flatMap((group) => group.configurations).find((configuration) => Object.keys(next).some((key) => key.startsWith(`frame-${configuration.key}-`)))
          if (invalidConfiguration) setExpandedFrameKey(invalidConfiguration.key)
        }
      }
      return
    }
    setStep((current) => Math.min(4, current + 1))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const goBack = () => { dismissActiveInput(); setBackNotice(''); setErrors({}); setStep((current) => Math.max(0, current - 1)); window.scrollTo({ top: 0, behavior: 'smooth' }) }

  // One upload with a timeout and automatic retries, so a single slow or dropped request never freezes the whole order.
  const uploadPhoto = async (photo) => {
    const { id, file } = photo
    if (uploaded.current.has(id)) return uploaded.current.get(id)
    const type = photo.type || orderImageType(file)
    let lastError
    // Big print-quality originals need longer on a slow phone connection: at least 2 minutes, more for large files.
    const timeoutMs = Math.max(120000, Math.ceil(file.size / 40000) * 1000)
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      try { await canRead(file) }
      catch { throw new Error(`Could not read ${file.name}. Please remove it and add it again from your gallery.`) }
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs)
      try {
        const response = await fetch(`${MEDIA_API}/guest-media/${requestKey.current}/${id}`, {
          method: 'PUT', headers: { 'Content-Type': type, 'X-File-Name': encodeURIComponent(file.name) }, body: file, signal: controller.signal,
        })
        const result = await response.json().catch(() => null)
        if (response.ok) {
          const saved = { id, name: file.name, size: file.size, type, storageKey: result.key }
          uploaded.current.set(id, saved)
          return saved
        }
        lastError = new Error(result?.error || `Could not upload ${file.name} (error ${response.status}).`)
        if (response.status >= 400 && response.status < 500 && response.status !== 408 && response.status !== 429) throw lastError
      } catch (error) {
        if (error === lastError) throw error
        lastError = new Error(error?.name === 'AbortError' ? `Uploading ${file.name} took too long. Check your internet and try again.` : `Connection dropped while uploading ${file.name}. Check your internet and press Place order again — photos already sent will not be re-sent.`)
      } finally { clearTimeout(timer) }
      if (attempt < 5) await new Promise((resolve) => setTimeout(resolve, attempt * 2000))
    }
    throw lastError
  }

  // Uploads every photo of the order a few at a time (never all at once) and reports real progress.
  const uploadAllPhotos = async (photos) => {
    const queue = [...new Map(photos.map((photo) => [photo.id, photo])).values()]
    let cursor = 0
    let failure = null
    const worker = async () => {
      while (!failure && cursor < queue.length) {
        const photo = queue[cursor++]
        try {
          await uploadPhoto(photo)
          setUploadStatus((current) => ({ ...current, completed: current.completed + 1 }))
        } catch (error) { failure = failure || error }
      }
    }
    await Promise.all(Array.from({ length: Math.min(2, queue.length) }, worker))
    if (failure) throw failure
  }
  const filePayload = (fileItems) => (fileItems ?? []).map((photo) => uploaded.current.get(photo.id))

  const prepareItems = async () => {
    const rows = []
    if (selected.polaroids) rows.push({ type: 'polaroids', item: { ...polaroid, productId: polaroidProduct?.id || '' } })
    if (selected.photoStrip) rows.push(...photoStrips.map((item) => ({ type: 'photo-strip', item: { ...item, quantity: Number(item.quantity) || 1 } })))
    if (catalogAddons.length) rows.push(...catalogAddons.filter((item) => selected[`addon-${item.productId}`]).map((item) => ({ type: 'catalog-addon', item })))
    if (selected.frames) rows.push(...frames.flatMap((group) => group.configurations.map((configuration) => ({ type: 'frame', item: { ...configuration, optionId: group.optionId, groupKey: group.key, quantity: Number(configuration.quantity) || 1 } }))))
    if (selected.miniMagazines) rows.push(...miniBooks.map((item) => ({ type: 'mini-magazine', item })))
    if (selected.magazines) rows.push(...magazines.map((item) => ({ type: 'magazine', item })))
    if (selected.songBooks) rows.push(...songBooks.map((item) => ({ type: 'song-book', item })))
    if (selected.giftCards) rows.push(...giftCards.map((item) => ({ type: 'gift-card', item })))
    if (selected.wishCards) rows.push(...wishCards.map((item) => ({ type: 'wish-card', item })))
    const allPhotos = rows.flatMap(({ item }) => [...(item.photos ?? []), ...(item.reference ? [item.reference] : [])])
    setProgress('Uploading your photos…')
    await uploadAllPhotos(allPhotos)
    return rows.map(({ type, item }) => ({ ...item, type, files: filePayload(item.photos), referenceFile: filePayload(item.reference ? [item.reference] : [])[0] ?? null }))
  }

  const applySavedGuestDelivery = (match) => {
    if (!match) return
    setDelivery((current) => ({
      ...current,
      recipient: current.recipient || match.recipient || match.name || '',
      phone: current.phone || match.deliveryPhone || '',
      address: current.address || match.address || '',
      city: current.city || match.city || '',
      area: current.area || match.area || '',
    }))
    setCustomer((current) => ({
      ...current,
      name: current.name || match.name || match.recipient || '',
      instagram: current.instagram || match.instagram || '',
      whatsapp: current.whatsapp || match.whatsapp || match.deliveryPhone || '',
    }))
  }

  const handleDeliveryPhoneChange = (value) => {
    setDelivery((current) => ({ ...current, phone: value }))
    const key = normalizePhoneKey(value)
    if (key.length < 10) return
    if (lastAutofilledPhoneRef.current === key) return
    const match = lookupDeliveryByPhone(value, ownOrders)
    if (!match) return
    lastAutofilledPhoneRef.current = key
    applySavedGuestDelivery(match)
  }

  const handleCustomerWhatsappChange = (value) => {
    setCustomer((current) => ({ ...current, whatsapp: value }))
    const key = normalizePhoneKey(value)
    if (key.length < 10) return
    const match = lookupDeliveryByPhone(value, ownOrders)
    if (!match) return
    setCustomer((current) => ({
      ...current,
      whatsapp: value,
      name: current.name || match.name || match.recipient || '',
      instagram: current.instagram || match.instagram || '',
    }))
  }

  const submittingRef = useRef(false)
  const submitOrder = async () => {
    if (submittingRef.current) return
    const allErrors = { ...productErrors(), ...deliveryErrors(), ...customerErrors() }
    setErrors(allErrors)
    if (Object.keys(allErrors).length) {
      const productIssues = productErrors()
      const deliveryIssues = deliveryErrors()
      setStep(Object.keys(productIssues).length ? (items.length ? 1 : 0) : Object.keys(deliveryIssues).length ? 2 : 3)
      return
    }
    if (!MEDIA_API) { setSubmitError('Photo and order storage is not configured yet. Please contact us on WhatsApp.'); return }
    const photoTotal = items.reduce((count, item) => count + (item.photos?.length ?? 0) + (item.reference ? 1 : 0), 0)
    submittingRef.current = true
    setSubmitting(true); setSubmitError(''); setProgress('Preparing your order…'); setUploadStatus({ completed: 0, total: photoTotal })
    try {
      const preparedItems = await prepareItems()
      setProgress('Checking prices and saving your order…')
      const response = await fetch(`${MEDIA_API}/guest-orders`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionKey: requestKey.current,
          items: preparedItems.map((item) => ({
            type: item.type, key: item.key, groupKey: item.groupKey || '', productId: item.productId || '', quantity: Number(item.quantity ?? item.qty ?? 1), optionId: item.optionId || '', designId: item.designId || '', borderColorId: item.borderColorId || '', sizeId: item.sizeId || '',
            category: item.category || '', custom: item.custom || {}, notes: item.notes || '', wrapping: item.type === 'magazine' && item.wrapping === true, songName: item.songName || '', lyrics: item.lyrics || '', pages: item.pages === 16 ? 16 : 12,
            photos: item.files, referenceFile: item.referenceFile, frontId: item.frontId || '', backId: item.backId || '',
            ...(item.type === 'gift-card' ? { from: item.from || '', letter: item.letter || '' } : {}),
          })),
          delivery: { ...delivery },
          customer: { name: customer.name.trim(), instagram: customer.instagram.trim().replace(/^@+/, ''), whatsapp: customer.whatsapp.trim() },
        }),
      })
      const result = await response.json().catch(() => null)
      if (!response.ok) throw new Error(result?.error || 'We could not place your order. Please try again.')
      rememberSavedDelivery({
        name: customer.name.trim(),
        recipient: delivery.recipient.trim(),
        deliveryPhone: delivery.phone.trim(),
        whatsapp: customer.whatsapp.trim(),
        instagram: customer.instagram.trim().replace(/^@+/, ''),
        address: delivery.address.trim(),
        city: delivery.city.trim(),
        area: delivery.area,
      })
      setSuccess(result.order)
      guestOrderDraft.clear()
      photoVault.clear()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      setSubmitError(error.message || 'We could not place your order. Please try again.')
    } finally { submittingRef.current = false; setSubmitting(false); setProgress('') }
  }

  useEffect(() => {
    setInlineActionsVisible(false)
    if (loading || loadError || success) return undefined
    const node = inlineActionsRef.current
    if (!node || typeof window === 'undefined' || !('IntersectionObserver' in window)) return undefined
    const observer = new IntersectionObserver(
      ([entry]) => setInlineActionsVisible(Boolean(entry?.isIntersecting)),
      { threshold: 0.15 }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [step, loading, loadError, success])

  if (loading) return <OrderFormSkeleton />
  if (loadError) return <Container className="py-24 text-center"><p>We could not load product options.</p><button type="button" onClick={() => [productsData.reload(), addonsData.reload(), polaroidCatalogData.reload(), miniCatalogData.reload(), songCatalogData.reload(), giftCatalogData.reload(), wishCatalogData.reload(), sizesData.reload(), settingsData.reload(), manualCatalogData.reload(), designsData.reload(), frameProductsData.reload()]} className="mt-3 text-brand underline">Try again</button></Container>

  if (success) return <OrderSuccessView success={success} />

  const updateList = setItemList
  const galleryErrors = (prefix, item) => ({ photos: errors[`${prefix}-${item.key}-photos`], front: errors[`${prefix}-${item.key}-front`], back: errors[`${prefix}-${item.key}-back`] })
  const updateFrameConfiguration = (groupKey, configurationKey, fieldName, value) => {
    if (fieldName === 'borderColorId' || fieldName === 'designId') {
      setErrors((current) => {
        const key = `frame-${configurationKey}-borderColor`
        if (!current[key]) return current
        const { [key]: _removed, ...rest } = current
        return rest
      })
    }
    setFrames((groups) => groups.map((group) => group.key !== groupKey ? group : {
      ...group,
      configurations: group.configurations.map((configuration) => {
        if (configuration.key !== configurationKey) return configuration
        const next = { ...configuration, [fieldName]: value }
        if (fieldName === 'designId') {
          const allowedColors = borderColorsForFrameConfig(group.optionId, value)
          if (!findFrameBorderColor(allowedColors, next.borderColorId)) next.borderColorId = ''
        }
        return next
      }),
    }))
  }
  const updateFrameSize = (groupKey, optionId) => setFrames((groups) => groups.map((group) => {
    if (group.key !== groupKey) return group
    const validDesignIds = new Set(frameDesigns.filter((design) => design.sizeId === optionId && !design.inactive).map((design) => design.id))
    return {
      ...group,
      optionId,
      configurations: group.configurations.map((configuration) => {
        const nextDesignId = validDesignIds.has(configuration.designId) || (configuration.designId === 'custom' && !inactiveFrameSizeIds.has(optionId)) ? configuration.designId : ''
        const allowedColors = borderColorsForFrameConfig(optionId, nextDesignId)
        const nextBorderColorId = findFrameBorderColor(allowedColors, configuration.borderColorId) ? configuration.borderColorId : ''
        return { ...configuration, designId: nextDesignId, borderColorId: nextBorderColorId }
      }),
    }
  }))
  const removeFrameConfiguration = (groupKey, configurationKey) => {
    const nextExpanded = frames.flatMap((group) => group.configurations).find((configuration) => configuration.key !== configurationKey)?.key || ''
    setExpandedFrameKey((current) => current === configurationKey ? nextExpanded : current)
    setFrames((groups) => groups.flatMap((group) => {
      if (group.key !== groupKey) return [group]
      const configurations = group.configurations.filter((configuration) => configuration.key !== configurationKey)
      return configurations.length ? [{ ...group, configurations }] : []
    }))
  }
  const addFrameGroup = () => {
    const group = makeItem('frame')
    setFrames((current) => [...current, group])
    setExpandedFrameKey(group.configurations[0].key)
  }

  const showMobileStickyBar = !keyboardOpen && !inlineActionsVisible

  return <>
  <Container className={`${showMobileStickyBar ? 'pb-28' : 'pb-12'} pt-3 sm:pb-16 sm:pt-8`}>
    <div className="mx-auto max-w-6xl">
      <div className="mb-3.5 text-center sm:mb-6">
        <Link to="/" onClick={handleHomeClick} className="mb-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-brand/80 transition hover:bg-cream hover:text-brand"><ArrowLeft size={14} /> Home</Link>
        <h1 className="font-serif text-2xl sm:text-4xl">Order Form</h1>
      </div>
        <div className="mb-4 grid grid-cols-5 gap-1 rounded-xl border border-sand bg-white p-1 sm:mb-7 sm:gap-2 sm:rounded-2xl sm:p-2">
        {STEP_LABELS.map((label, index) => <button key={label} type="button" aria-current={step === index ? 'step' : undefined} disabled={index > step} onClick={() => { if (index < step) { dismissActiveInput(); setBackNotice(''); setErrors({}); setStep(index); window.scrollTo({ top: 0, behavior: 'smooth' }) } }} className={`flex flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1.5 text-center text-[10px] font-semibold sm:flex-row sm:gap-2 sm:rounded-xl sm:px-2 sm:py-3 sm:text-sm ${step === index ? 'bg-brand text-white' : step > index ? 'bg-[#F2EDE4] text-brand hover:bg-[#E9E0D3]' : 'cursor-not-allowed text-ink/45'}`}><span className="grid size-5 shrink-0 place-items-center rounded-full border border-current text-[9px] sm:size-6 sm:text-[10px]">{step > index ? <Check size={12} /> : index + 1}</span><span className="sm:hidden">{['Products', 'Details', 'Delivery', 'Your info', 'Review'][index]}</span><span className="hidden sm:inline">{label}</span></button>)}
      </div>
      {backNotice && (
        <div role="status" aria-live="polite" className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-brand/20 bg-cream px-3.5 py-2.5 text-xs font-medium text-brand sm:text-sm">
          <span>{backNotice}</span>
          <button type="button" onClick={() => setBackNotice('')} className="shrink-0 text-xs font-semibold text-brand/70 hover:text-brand">Dismiss</button>
        </div>
      )}
      {step > 0 && selectedStockOutCards.length > 0 && (
        <div className="mb-4 space-y-2">
          <StockOutBanner
            title="Out-of-stock product in your selection"
            note={`${selectedStockOutCards.map((card) => card.title).join(', ')} is currently Stock Out and cannot be ordered.`}
          />
          <button type="button" onClick={clearStockOutSelections} className="inline-flex min-h-10 items-center rounded-xl border border-red-200 bg-white px-4 text-xs font-semibold text-red-700 hover:bg-red-50">
            Remove out-of-stock product{selectedStockOutCards.length > 1 ? 's' : ''}
          </button>
        </div>
      )}

      {step === 0 && <div className="space-y-4 sm:space-y-6">
        {magazineCard && (
          <MagazineHeroCard
            title={magazineCard.title}
            active={Boolean(selected.magazines)}
            stockOut={isSelectionStockOut('magazines')}
            stockNote={noteFor('magazines')}
            startingPrice={cardStartingPrice('magazines')}
            image={magazineCard.image || cardImageUrl(magazineCard)}
            formatSummary={magazineFormatSummary}
            onQuickStart={startMagazineOrder}
            onToggle={() => toggleProduct('magazines')}
          />
        )}

        {otherStep0Cards.length > 0 && (
          <section className="rounded-2xl border border-sand bg-white p-3.5 shadow-sm sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-2 sm:mb-4">
              <h2 className="font-serif text-lg text-brand sm:text-2xl">{magazineCard ? 'Other gifts' : 'Pick your products'}</h2>
              {selectedStep0Cards.length > 0 && (
                <span className="rounded-full bg-cream px-2.5 py-0.5 text-[11px] font-semibold text-brand ring-1 ring-brand/15">{selectedStep0Cards.length} selected</span>
              )}
            </div>
            <div className="grid grid-cols-2 items-start gap-2.5 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-4" onClick={(event) => {
              const card = event.target.closest('[data-product-id]')
              if (card && !card.disabled) toggleProduct(card.dataset.productId)
            }}>
              {otherStep0Cards.map(({ id, selectionId, title, icon: Icon, tint, ...card }) => (
                <ProductChoiceCard
                  key={id}
                  id={selectionId}
                  title={title}
                  description=""
                  Icon={Icon}
                  tint={tint}
                  active={Boolean(selected[selectionId])}
                  stockOut={isSelectionStockOut(selectionId)}
                  startingPrice={cardStartingPrice(selectionId)}
                  image={card.image || cardImageUrl({ id, ...card })}
                />
              ))}
            </div>
            {errors.products && <p className="mt-3 text-xs text-red-700 sm:text-sm">{errors.products}</p>}
          </section>
        )}

        {!otherStep0Cards.length && errors.products && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errors.products}</p>}

        <div ref={inlineActionsRef} className="flex flex-col gap-3 rounded-2xl border border-sand bg-white px-4 py-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
          <div className="min-w-0">
            {selectedStep0Cards.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedStep0Cards.map((card) => (
                  <span key={card.selectionId} className="inline-flex items-center gap-1 rounded-full bg-cream px-2.5 py-1 text-xs font-semibold text-brand ring-1 ring-brand/15">
                    <Check size={12} /> {card.title}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-xs text-ink/55">Select one or more items</span>
            )}
          </div>
          <Button onClick={advance} className="min-h-11 w-full shrink-0 justify-center gap-2 px-6 sm:w-auto">Continue to product details <ArrowRight size={17} /></Button>
        </div>
      </div>}

      {step === 1 && <div className="space-y-7">
        {selected.polaroids && <ProductSectionCard id="polaroids" title={polaroidProduct?.title || polaroidProduct?.name || manualCatalog.polaroids.title} subtitle={`Classic photo prints · ${formatPrice(polaroidUnitPrice)} each · minimum ${polaroidMinimum}`} expanded={expandedProduct === 'polaroids'} onToggle={() => setExpandedProduct((current) => current === 'polaroids' ? null : 'polaroids')}>
          {polaroidProducts.length > 1 && <label className="mb-4 block text-sm font-medium">Polaroid product<select value={polaroidProduct?.id || ''} onChange={(event) => setPolaroid((current) => ({ ...current, productId: event.target.value, quantity: Math.max(1, Number(polaroidProducts.find((product) => product.id === event.target.value)?.minQuantity) || 1), photos: [], reference: null }))} className={`${inputClass} mt-1`}>{polaroidProducts.map((product) => <option key={product.id} value={product.id}>{product.title || product.name} · {formatPrice(product.unitPrice)} each</option>)}</select></label>}
          {polaroidProduct?.image && <div className="mb-5 flex w-fit items-center gap-3 rounded-xl border border-sand bg-[#FFFEFC] p-2.5"><DesignThumbImage src={polaroidProduct.image} alt={`${polaroidProduct.title || polaroidProduct.name} cover design`} width={64} height={80} wrapperClassName="h-20 w-16 rounded-lg" className="size-full object-cover" /><div><p className="text-[11px] font-medium uppercase tracking-wide text-ink/45">Selected Polaroid design</p><p className="mt-1 text-sm font-semibold">{polaroidProduct.title || polaroidProduct.name}</p></div></div>}
          <div className="grid gap-5 sm:grid-cols-[1fr_2fr] sm:items-end">
            {field('How many Polaroids?', polaroid.quantity, (value) => setPolaroid((current) => ({ ...current, quantity: value, photos: Number(value) > 0 ? current.photos.slice(0, Number(value)) : current.photos })), { type: 'number', required: true, error: errors.polaroidQuantity })}
            <div className="rounded-xl bg-cream px-4 py-3 text-sm">{formatPrice(pricedPolaroids.total)} <span className="text-ink/55">· {Number(polaroid.quantity) || 0} prints{pricedPolaroids.saving ? ` · offer saves ${formatPrice(pricedPolaroids.saving)}` : ` × ${formatPrice(polaroidUnitPrice)}`}</span></div>
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <UploadPicker title="Photos for your Polaroids" files={polaroid.photos} onChange={(photos) => setPolaroid((current) => ({ ...current, photos }))} max={Math.max(1, Number(polaroid.quantity) || 1)} help={`Add exactly one photo for each Polaroid (${Number(polaroid.quantity) || 0} pieces).`} error={errors.polaroidPhotos} />
            <UploadPicker title="Polaroid design reference (optional)" files={polaroid.reference ? [polaroid.reference] : []} onChange={(reference) => setPolaroid((current) => ({ ...current, reference: reference[0] ?? null }))} multiple={false} help="A screenshot or sample style you would like us to follow." />
          </div>
          <label className="mt-5 block"><span className="mb-1.5 block text-sm font-medium">Print notes (optional)</span><textarea rows="2" value={polaroid.notes || ''} onChange={(event) => setPolaroid((current) => ({ ...current, notes: event.target.value }))} className={inputClass} placeholder="Captions, order of photos, or any special request" /></label>
        </ProductSectionCard>}

        {selected.photoStrip && <ProductSectionCard id="photoStrip" title={photoStripProduct?.name || 'Photo Strip'} subtitle={`${formatPrice(photoStripPrice)} each · set a design and photos for each different strip; increase quantity to repeat one design`} expanded={expandedProduct === 'photoStrip'} onToggle={() => setExpandedProduct((current) => current === 'photoStrip' ? null : 'photoStrip')}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-cream px-4 py-3"><div><p className="text-sm font-semibold">{photoStripQuantity} strip{photoStripQuantity === 1 ? '' : 's'} total · {formatPrice(pricedPhotoStrip.total)}</p>{pricedPhotoStrip.saving > 0 && <p className="mt-0.5 text-xs text-green-700">Combo offer saves {formatPrice(pricedPhotoStrip.saving)}</p>}</div><p className="text-xs text-ink/55">Same design twice? Set quantity to 2 in that strip.</p></div>
          <div className="space-y-4">{photoStrips.map((item, stripIndex) => <div key={item.key} className="rounded-2xl border border-sand bg-[#FFFEFC] p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3"><h3 className="font-semibold">Photo Strip #{stripIndex + 1}</h3>{photoStrips.length > 1 && <button type="button" onClick={() => setPhotoStrips((current) => current.filter((row) => row.key !== item.key))} className="text-xs font-medium text-red-700 hover:underline">Remove</button>}</div>
            <div className="grid gap-4 sm:grid-cols-[1fr_2fr] sm:items-end">{field('Quantity of this design', item.quantity, (quantity) => setItemList(setPhotoStrips, item.key, 'quantity', quantity), { type: 'number', required: true, error: errors[`photoStrip-${item.key}-quantity`] })}<p className="rounded-xl bg-white px-4 py-3 text-sm text-ink/60">This quantity repeats the selected design and photo group.</p></div>
            <div className="mt-5"><p className="text-sm font-medium">Choose a design <span className="text-brand">*</span></p>
              <div role="radiogroup" aria-label={`Photo Strip ${stripIndex + 1} designs`} className="mt-2"><button type="button" role="radio" aria-checked={item.designId === 'custom'} onClick={() => setItemList(setPhotoStrips, item.key, 'designId', 'custom')} className={`flex min-h-14 w-full items-center gap-3 rounded-lg border-2 px-3 py-2 text-left ${item.designId === 'custom' ? 'border-brand bg-cream shadow-sm' : 'border-dashed border-brand/40 bg-white'}`}><span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand/10 text-brand">{item.designId === 'custom' ? <Check size={17} /> : <ImagePlus size={17} />}</span><span className="min-w-0"><span className="block text-sm font-semibold">Use my own design</span><span className="block text-xs text-ink/60">We print exactly the picture you upload.</span></span></button><div className="mt-2 flex max-w-full gap-2 overflow-x-auto overscroll-x-contain pb-2">{photoStripDesigns.map((design, index) => { const active = item.designId === design.id; return <div key={design.id} className={`relative w-[76px] shrink-0 overflow-hidden rounded-lg border-2 bg-white sm:w-20 ${active ? 'border-brand shadow-sm' : 'border-sand'}`}><button type="button" role="radio" aria-checked={active} aria-label={design.name || `Photo Strip design ${index + 1}`} onClick={() => setItemList(setPhotoStrips, item.key, 'designId', design.id)} className="block w-full text-left"><DesignThumbImage src={design.image} alt={design.name || 'Photo Strip design'} width={80} height={80} wrapperClassName="aspect-square w-full" className="size-full object-cover" />{design.name && <span className="block truncate px-1 py-1 text-[10px] font-medium">{design.name}</span>}</button>{active && <span className="absolute left-1 top-1 grid size-5 place-items-center rounded-full bg-brand text-white"><Check size={12} /></span>}<button type="button" aria-label={`View ${design.name || `design ${index + 1}`} larger`} onClick={() => setPreviewDesign(design)} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white/90 text-ink shadow-sm"><Eye size={13} /></button></div>})}</div></div>
              {errors[`photoStrip-${item.key}-design`] && <p className="mt-1 text-xs text-red-700">{errors[`photoStrip-${item.key}-design`]}</p>}
            </div>
            <div className="mt-5 grid gap-5 lg:grid-cols-2"><UploadPicker title={`Photos for Photo Strip #${stripIndex + 1}`} files={item.photos} onChange={(photos) => setItemList(setPhotoStrips, item.key, 'photos', photos)} help="Upload your photos. If you chose your own design, upload that design." error={errors[`photoStrip-${item.key}-photos`]} /><label className="block"><span className="mb-1.5 block text-sm font-medium">Notes (optional)</span><textarea rows="3" value={item.notes} onChange={(event) => setItemList(setPhotoStrips, item.key, 'notes', event.target.value)} className={inputClass} placeholder="Any instructions for this design" /></label></div>
          </div>)}</div>
          <button type="button" disabled={photoStrips.length >= 20} onClick={() => setPhotoStrips((current) => [...current, makePhotoStripConfiguration()])} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand/25 px-4 text-sm font-semibold text-brand hover:bg-cream disabled:cursor-not-allowed disabled:opacity-50"><Plus size={16} /> Add another Photo Strip design</button>
        </ProductSectionCard>}

        {catalogAddons.filter((item) => selected[`addon-${item.productId}`]).map((item) => {
          const addon = extraAddonCatalog.find((row) => row.id === item.productId)
          const options = parseOptions(addon?.product?.options)
          const option = options.find((row) => row.id === item.optionId) ?? options[0]
          return <ProductSectionCard key={item.key} id={`addon-${item.productId}`} title={addon?.name || 'Add-on'} subtitle="Choose a catalog option and add the photos for this product." expanded={expandedProduct === `addon-${item.productId}`} onToggle={() => setExpandedProduct((current) => current === `addon-${item.productId}` ? null : `addon-${item.productId}`)}>
            {options.length > 0 && <label className="block text-sm font-medium">Option<select value={item.optionId} onChange={(event) => updateList(setCatalogAddons, item.key, 'optionId', event.target.value)} className={`${inputClass} mt-1`}>{options.map((row) => <option key={row.id} value={row.id}>{row.label} · {formatPrice(row.price)}</option>)}</select></label>}
            <div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Quantity<input type="number" min="1" max="999" value={item.quantity} onChange={(event) => updateList(setCatalogAddons, item.key, 'quantity', Number(event.target.value))} className={`${inputClass} mt-1`} /></label><div className="rounded-xl bg-cream px-4 py-3 text-sm"><span className="text-xs text-ink/55">Current catalog price</span><p className="mt-1 font-semibold text-brand">{formatPrice((Number(option?.price ?? addon?.product?.unitPrice) || 0) * (Number(item.quantity) || 1))}</p></div></div>
            <div className="mt-4"><UploadPicker title={`Photos for ${addon?.name || 'this add-on'}`} files={item.photos} onChange={(photos) => updateList(setCatalogAddons, item.key, 'photos', photos)} help="Upload at least one photo for this custom product." error={errors[`addon-${item.key}`]} /></div>
            <label className="mt-4 block"><span className="mb-1.5 block text-sm font-medium">Notes (optional)</span><textarea rows="2" value={item.notes || ''} onChange={(event) => updateList(setCatalogAddons, item.key, 'notes', event.target.value)} className={inputClass} /></label>
          </ProductSectionCard>
        })}

        {selected.frames && <ProductSectionCard id="frames" title={manualCatalog.frames.title} subtitle="Each frame has its own size, design and photos. Increase quantity to repeat the same frame setup." expanded={expandedProduct === 'frames'} onToggle={() => setExpandedProduct((current) => current === 'frames' ? null : 'frames')}>
          <div className="space-y-4">{frames.flatMap((group) => group.configurations.map((item) => ({ group, item }))).map(({ group, item }, index) => {
            const option = frameOptions.find((row) => row.id === group.optionId)
            const matchingDesigns = designsBySize[group.optionId] ?? []
            const selectedDesign = matchingDesigns.find((design) => design.id === item.designId)
            const itemBorderColors = borderColorsForFrameConfig(group.optionId, item.designId)
            const selectedBorderColor = findFrameBorderColor(itemBorderColors, item.borderColorId)
            const hasFrameErrors = Object.keys(errors).some((key) => key.startsWith(`frame-${item.key}-`))
            return <div key={item.key} className="rounded-2xl border border-sand bg-[#FFFEFC] p-3 sm:p-4">
              <details open={expandedFrameKey === item.key} className="group/frame">
                <summary role="button" aria-label={`Configure Frame #${index + 1}`} onClick={(event) => { event.preventDefault(); setExpandedFrameKey((current) => current === item.key ? '' : item.key) }} className="flex cursor-pointer list-none items-center gap-3 rounded-xl px-1 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-brand/30 [&::-webkit-details-marker]:hidden">
                  <span className="shrink-0 text-sm font-semibold">Frame #{index + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-xs text-ink/60">{option?.label || 'Choose size'} · {selectedDesign || item.designId === 'custom' ? (item.designId === 'custom' ? 'Own design' : 'Design selected') : 'Choose design'}{itemBorderColors.length > 0 ? ` · ${selectedBorderColor ? `${selectedBorderColor.name} border` : 'Choose border'}` : ''} · Qty {item.quantity || 1} · {item.photos.length} photo{item.photos.length === 1 ? '' : 's'}</span>
                  {hasFrameErrors && <span className="shrink-0 rounded-full bg-red-50 px-2 py-1 text-[10px] font-semibold text-red-700">Needs attention</span>}
                  <ChevronDown size={17} className={`shrink-0 text-ink/55 transition-transform ${expandedFrameKey === item.key ? 'rotate-180' : ''}`} />
                </summary>
                <div className="mt-3 border-t border-sand pt-3">
              <div className="mb-3 flex justify-end"><button type="button" onClick={() => removeFrameConfiguration(group.key, item.key)} className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-ink/55 hover:bg-red-50 hover:text-red-700"><Trash2 size={13} /> Remove frame</button></div>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block"><span className="mb-1.5 block text-sm font-medium">Frame size</span><select aria-label={`Frame size for Frame #${index + 1}`} value={group.optionId} onChange={(event) => updateFrameSize(group.key, event.target.value)} className={inputClass}><option value="">Choose a size</option>{frameOptions.map((row) => <option key={row.id} value={row.id}>{row.label} · {formatPrice(row.price)}{inactiveFrameSizeIds.has(row.id) ? ' (Out of Stock)' : ''}</option>)}</select>{errors[`frame-${item.key}-option`] && <span className="mt-1 block text-xs text-red-700">{errors[`frame-${item.key}-option`]}</span>}{errors[`frame-size-${group.optionId}`] && <span className="mt-1 block text-xs text-red-700">{errors[`frame-size-${group.optionId}`]}</span>}</label>
                <label className="block"><span className="mb-1.5 block text-sm font-medium">Repeat this frame</span><input aria-label={`Quantity for Frame #${index + 1}`} type="number" min="1" max={manualCatalog.frames.maxQuantity || 20} value={item.quantity ?? 1} onChange={(event) => updateFrameConfiguration(group.key, item.key, 'quantity', event.target.value)} className={inputClass} />{errors[`frame-${item.key}-quantity`] && <span className="mt-1 block text-xs text-red-700">{errors[`frame-${item.key}-quantity`]}</span>}<span className="mt-1 block text-xs text-ink/50">Repeats this size, design and photo group.</span></label>
                <div className="rounded-xl bg-cream px-4 py-3 text-sm"><span className="text-xs text-ink/55">Subtotal for {item.quantity || 1}</span><p className="mt-1 font-semibold text-brand">{formatPrice((selectedDesign?.price > 0 ? selectedDesign.price : option?.price || 0) * (Number(item.quantity) || 1))}</p></div>
              </div>
              <div className="mt-5"><p className="text-sm font-medium">Choose a design for this frame <span className="text-brand">*</span></p>
                <p className="mt-0.5 text-xs text-ink/60">{option ? `Designs available for ${option.label}. Each frame can use a different design.` : 'Choose a frame size to see its designs.'}</p>
                {option && inactiveFrameSizeIds.has(option.id) && <StockOutBanner title={`${option.label} frames are currently Out of Stock`} note="This frame size is currently unavailable for ordering. Please choose another size." className="mt-2" />}
                {!option ? <p className="mt-2 rounded-xl bg-cream px-3 py-2 text-sm text-ink/65">Choose a frame size to see its designs.</p> : <div role="radiogroup" aria-label={`Design for Frame #${index + 1}`} className="mt-2"><button type="button" role="radio" aria-checked={item.designId === 'custom'} disabled={inactiveFrameSizeIds.has(option.id)} onClick={() => !inactiveFrameSizeIds.has(option.id) && updateFrameConfiguration(group.key, item.key, 'designId', 'custom')} className={`flex min-h-14 w-full items-center gap-3 rounded-lg border-2 px-3 py-2 text-left disabled:cursor-not-allowed disabled:opacity-55 ${item.designId === 'custom' ? 'border-brand bg-cream shadow-sm' : 'border-dashed border-brand/40 bg-white'}`}><span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand/10 text-brand">{item.designId === 'custom' ? <Check size={17} /> : <ImagePlus size={17} />}</span><span className="min-w-0"><span className="block text-sm font-semibold">Use my own design</span><span className="block text-xs text-ink/60">We print exactly the picture you upload.</span></span></button><div className="mt-2 flex max-w-full gap-2 overflow-x-auto overscroll-x-contain pb-2">{matchingDesigns.map((design) => {
                  const inactive = Boolean(design.inactive)
                  const active = !inactive && item.designId === design.id
                  return <div key={design.id} className={`relative w-[84px] shrink-0 overflow-hidden rounded-lg border-2 bg-white ${inactive ? 'border-sand opacity-75' : active ? 'border-brand shadow-sm' : 'border-sand'}`}>
                    <button type="button" role="radio" aria-checked={active} disabled={inactive} aria-label={inactive ? `${design.name || 'Design'} (Out of Stock)` : (design.name || 'Design')} onClick={() => !inactive && updateFrameConfiguration(group.key, item.key, 'designId', design.id)} className="block w-full text-left disabled:cursor-not-allowed"><DesignThumbImage src={design.image} alt={design.name || 'Frame design'} width={80} height={80} wrapperClassName="size-[80px]" className={`size-[80px] object-cover ${inactive ? 'grayscale opacity-75' : ''}`} />{design.name && <span className="block truncate px-1 py-1 text-[10px] font-medium">{design.name}</span>}{inactive ? <span className="absolute inset-x-1 top-1 rounded bg-red-600/95 px-1 py-0.5 text-center text-[9px] font-bold uppercase tracking-wide text-white">Out of Stock</span> : active && <span className="absolute left-1 top-1 grid size-5 place-items-center rounded-full bg-brand text-white"><Check size={12} /></span>}</button>
                    {!inactive && <button type="button" aria-label={`View ${design.name || 'design'} larger`} onClick={() => setPreviewDesign(design)} className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-white/90 text-ink shadow"><Eye size={13} /></button>}
                  </div>
                })}</div></div>}
                {selectedDesign && <div className="mt-3 flex items-center gap-3 rounded-xl border border-brand/15 bg-[#FFFAF8] p-2.5"><DesignThumbImage src={selectedDesign.image} alt="" width={48} height={48} wrapperClassName="size-12 shrink-0 rounded-lg" className="size-full object-cover" /><span className="text-xs text-ink/60">Selected design: <strong className="text-ink">{selectedDesign.name || 'Design'}</strong></span></div>}
                {errors[`frame-${item.key}-design`] && <span className="mt-1 block text-xs text-red-700">{errors[`frame-${item.key}-design`]}</span>}</div>
              {itemBorderColors.length > 0 && (
                <div className="mt-5">
                  <p className="text-sm font-medium">Choose border color <span className="text-brand">*</span></p>
                  <div role="radiogroup" aria-label={`Border color for Frame #${index + 1}`} className="mt-2 flex flex-wrap gap-2">
                    {itemBorderColors.map((color) => {
                      const active = selectedBorderColor?.id === color.id
                      return (
                        <button
                          key={color.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => updateFrameConfiguration(group.key, item.key, 'borderColorId', color.id)}
                          className={`inline-flex min-h-10 items-center gap-2 rounded-full border-2 px-3.5 py-1.5 text-sm font-medium transition ${active ? 'border-brand bg-cream text-brand shadow-xs' : 'border-sand bg-white text-ink hover:border-brand/40'}`}
                        >
                          <span aria-hidden="true" className="size-4 shrink-0 rounded-full border border-black/15 shadow-inner" style={{ backgroundColor: color.hex }} />
                          <span>{color.name}</span>
                          {active && <Check size={14} className="text-brand" />}
                        </button>
                      )
                    })}
                  </div>
                  {errors[`frame-${item.key}-borderColor`] && <span className="mt-1.5 block text-xs text-red-700">{errors[`frame-${item.key}-borderColor`]}</span>}
                </div>
              )}
              <div className="mt-5"><UploadPicker title="Print photos" files={item.photos} onChange={(photos) => updateFrameConfiguration(group.key, item.key, 'photos', photos)} help="Upload the photo or artwork for this frame." error={errors[`frame-${item.key}-photos`]} /></div>
              <label className="mt-4 block"><span className="mb-1.5 block text-sm font-medium">Notes (optional)</span><textarea rows="2" value={item.notes} onChange={(event) => updateFrameConfiguration(group.key, item.key, 'notes', event.target.value)} className={inputClass} /></label>
                </div>
              </details>
            </div>
          })}</div>
          <button type="button" disabled={!canAddItems('frames', frames.reduce((count, group) => count + group.configurations.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0), 0))} onClick={addFrameGroup} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand/25 px-4 text-sm font-semibold text-brand hover:bg-cream disabled:cursor-not-allowed disabled:opacity-50"><Plus size={16} /> {canAddItems('frames', frames.reduce((count, group) => count + group.configurations.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0), 0)) ? 'Add another frame design' : 'Frame item limit reached'}</button>
        </ProductSectionCard>}

        {selected.miniMagazines && <ProductSectionCard id="miniMagazines" title="Mini Pocket Magazines" subtitle="Add your photos, then choose which photo goes on the front and back cover." expanded={expandedProduct === 'miniMagazines'} onToggle={() => setExpandedProduct((current) => current === 'miniMagazines' ? null : 'miniMagazines')}>
          <div className="space-y-4">{miniBooks.map((item, index) => {
            const photoErrors = galleryErrors('mini', item)
            const product = miniProductFor(item)
            const limits = miniLimitsFor(item)
            return <div key={item.key} className="rounded-2xl border border-sand bg-[#FFFEFC] p-4 sm:p-5">
              <ItemHeader title={`${product?.title || 'Mini Magazine'} #${index + 1}`} onRemove={() => removeProductItem(setMiniBooks, miniBooks, 'miniMagazines', item.key)} />
              <div className="mb-4 rounded-xl bg-cream px-4 py-3 text-sm"><span className="text-xs text-ink/55">Price per Mini Pocket Magazine</span><p className="mt-1 font-semibold text-brand">{formatPrice(product?.price || 0)}</p></div>
              <UploadPicker title="Photos for this mini magazine" files={item.photos} onChange={(photos) => setMiniBooks((list) => list.map((row) => row.key === item.key ? { ...row, photos, frontId: photos.some((photo) => photo.id === row.frontId) ? row.frontId : '', backId: photos.some((photo) => photo.id === row.backId) ? row.backId : '' } : row))} max={limits.max || Infinity} help={`Choose front and back directly under each photo. ${limits.max ? `Add ${limits.min} to ${limits.max} photos.` : `Add at least ${limits.min} photos, no upper limit.`}`} error={photoErrors.photos || photoErrors.front || photoErrors.back} frontId={item.frontId} backId={item.backId} onCoverChange={(key, value) => updateList(setMiniBooks, item.key, key, value)} />
              <label className="mt-4 block"><span className="mb-1.5 block text-sm font-medium">Notes (optional)</span><textarea rows="2" value={item.notes} onChange={(event) => updateList(setMiniBooks, item.key, 'notes', event.target.value)} className={inputClass} /></label>
            </div>
          })}</div>
          <button type="button" disabled={!canAddItems('miniMagazines', miniBooks.length)} onClick={() => addItem(setMiniBooks, 'mini-magazine', { productId: firstActiveMini?.id || '' })} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand/25 px-4 text-sm font-semibold text-brand hover:bg-cream disabled:cursor-not-allowed disabled:opacity-50"><Plus size={16} /> {canAddItems('miniMagazines', miniBooks.length) ? 'Add another Mini Magazine' : 'Mini Magazine item limit reached'}</button>
        </ProductSectionCard>}

        {selected.magazines && <ProductSectionCard id="magazines" title={`${manualCatalog.magazines.title}s`} subtitle="A4/A5 · page count, category, and photos per item" expanded={expandedProduct === 'magazines'} onToggle={() => setExpandedProduct((current) => current === 'magazines' ? null : 'magazines')}>
          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-ink/55"><span className="rounded-full bg-cream px-3 py-1.5">A4 - 21 x 29.7 cm</span><span className="rounded-full bg-cream px-3 py-1.5">A5 - 14.8 x 21 cm</span><button type="button" onClick={() => setMagazineSizePreviewOpen(true)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-brand/20 bg-white px-3 py-1.5 font-semibold text-brand transition-colors hover:bg-cream"><Eye size={14} /> Preview size difference</button></div>
          <div className="space-y-4">{magazines.map((item, index) => {
            const size = magazineOptions.find((option) => option.id === item.sizeId)
            const photoErrors = galleryErrors('mag', item)
            const categoryFields = CATEGORY_FIELDS[item.category] ?? []
            return <div key={item.key} className="rounded-2xl border border-sand bg-[#FFFEFC] p-4 sm:p-5">
              <ItemHeader title={`Magazine #${index + 1}`} onRemove={() => removeProductItem(setMagazines, magazines, 'magazines', item.key)} />
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="block sm:col-span-2"><span className="mb-1.5 block text-sm font-medium">Size and page count</span><select value={item.sizeId} onChange={(event) => updateList(setMagazines, item.key, 'sizeId', event.target.value)} className={inputClass}><option value="">Choose size and pages</option>{a4Sizes.length > 0 && <optgroup label="A4 · 21 × 29.7 cm">{a4Sizes.map((option) => <option key={option.id} value={option.id}>{option.pages} pages · {formatPrice(option.price)}</option>)}</optgroup>}{a5Sizes.length > 0 && <optgroup label="A5 · 14.8 × 21 cm">{a5Sizes.map((option) => <option key={option.id} value={option.id}>{option.pages} pages · {formatPrice(option.price)}</option>)}</optgroup>}</select>{errors[`mag-${item.key}-size`] && <span className="mt-1 block text-xs text-red-700">{errors[`mag-${item.key}-size`]}</span>}</label>
                <div className="rounded-xl bg-cream px-4 py-3"><span className="text-xs text-ink/55">Magazine price</span><p className="mt-1 font-semibold text-brand">{formatPrice(size?.price || 0)}</p></div>
              </div>
              <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-sand px-4 py-3"><input type="checkbox" checked={Boolean(item.wrapping)} onChange={(event) => updateList(setMagazines, item.key, 'wrapping', event.target.checked)} className="mt-0.5 size-4 accent-[#563234]" /><span><span className="block text-sm font-medium">Gift wrapping for this magazine</span><span className="mt-0.5 block text-xs text-ink/55">Add magazine wrapping for ৳30</span></span></label>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="block"><span className="mb-1.5 block text-sm font-medium">Category</span><select value={item.category} onChange={(event) => setMagazines((list) => list.map((row) => row.key === item.key ? { ...row, category: event.target.value, custom: {} } : row))} className={inputClass}>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label>
                {categoryFields.map(([id, label, required, type]) => <div key={`${item.key}-${id}`}>{field(label, item.custom[id], (value) => setMagazines((list) => list.map((row) => row.key === item.key ? { ...row, custom: { ...row.custom, [id]: value } } : row)), { type: type || 'text', required, placeholder: id === 'year' ? 'e.g. 1st anniversary' : '', error: errors[`mag-${item.key}-${id}`] })}</div>)}
              </div>
              <label className="mt-4 block"><span className="mb-1.5 block text-sm font-medium">Additional notes (optional)</span><textarea rows="2" value={item.notes} onChange={(event) => updateList(setMagazines, item.key, 'notes', event.target.value)} className={inputClass} placeholder="Messages, captions, colour ideas…" /></label>
              <div className="mt-5"><UploadPicker title="Photos for this magazine" files={item.photos} onChange={(photos) => setMagazines((list) => list.map((row) => row.key === item.key ? { ...row, photos, frontId: photos.some((photo) => photo.id === row.frontId) ? row.frontId : '', backId: photos.some((photo) => photo.id === row.backId) ? row.backId : '' } : row))} help={[magazinePhotoGuide(size?.pages), 'Choose front and back directly under each photo.'].filter(Boolean).join(' · ')} error={photoErrors.photos || photoErrors.front || photoErrors.back} frontId={item.frontId} backId={item.backId} onCoverChange={(key, value) => updateList(setMagazines, item.key, key, value)} /></div>
            </div>
          })}</div>
          <button type="button" disabled={!canAddItems('magazines', magazines.length)} onClick={() => addItem(setMagazines, 'magazine', { sizeId: a4Sizes.find((size) => size.pages === 8)?.id || a4Sizes[0]?.id || '' })} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand/25 px-4 text-sm font-semibold text-brand hover:bg-cream disabled:cursor-not-allowed disabled:opacity-50"><Plus size={16} /> {canAddItems('magazines', magazines.length) ? 'Add another Magazine' : 'Magazine item limit reached'}</button>
        </ProductSectionCard>}

        {selected.songBooks && <ProductSectionCard id="songBooks" title="Song Books" subtitle="Choose a book design from the catalog. Its current price is shown for each order." expanded={expandedProduct === 'songBooks'} onToggle={() => setExpandedProduct((current) => current === 'songBooks' ? null : 'songBooks')}>
          <div className="space-y-4">{songBooks.map((item, index) => {
            const photoErrors = galleryErrors('song', item)
            const book = songProductFor(item)
            return <div key={item.key} className="rounded-2xl border border-sand bg-[#FFFEFC] p-4 sm:p-5">
              <ItemHeader title={`${book?.title || 'Song Book'} #${index + 1}`} onRemove={() => removeProductItem(setSongBooks, songBooks, 'songBooks', item.key)} />
              <div className="mb-4 grid gap-3 sm:grid-cols-2"><label className="block text-sm font-medium">Song Book design<select value={item.productId || ''} onChange={(event) => updateList(setSongBooks, item.key, 'productId', event.target.value)} className={`${inputClass} mt-1`}><option value="">Choose a Song Book</option>{songProducts.map((row) => <option key={row.id} value={row.id} disabled={isItemInactive(row)}>{row.title} · {formatPrice(row.price12)}{isItemInactive(row) ? ' (Out of Stock)' : ''}</option>)}</select></label><div className="rounded-xl bg-cream px-4 py-3 text-sm"><span className="text-xs text-ink/55">12-page catalog price</span><p className="mt-1 font-semibold text-brand">{formatPrice(book?.price12 || 0)}</p></div></div>
              {field('Song name', item.songName, (value) => updateList(setSongBooks, item.key, 'songName', value), { required: true, error: errors[`song-${item.key}-name`] })}
              <label className="mt-4 block"><span className="mb-1.5 block text-sm font-medium">Song lyrics <span className="text-brand">*</span></span><textarea rows="6" value={item.lyrics} onChange={(event) => updateList(setSongBooks, item.key, 'lyrics', event.target.value)} className={inputClass} placeholder="Paste the lyrics for this song" /><span className="mt-1 block text-xs text-ink/50">Around 60–80 words works well in the layout. Longer lyrics are welcome too.</span>{errors[`song-${item.key}-lyrics`] && <span className="mt-1 block text-xs text-red-700">{errors[`song-${item.key}-lyrics`]}</span>}</label>
              <label className="mt-4 block"><span className="mb-1.5 block text-sm font-medium">Additional notes (optional)</span><textarea rows="2" value={item.notes} onChange={(event) => updateList(setSongBooks, item.key, 'notes', event.target.value)} className={inputClass} /></label>
              <div className="mt-5"><UploadPicker title="Photos for this Song Book" files={item.photos} onChange={(photos) => setSongBooks((list) => list.map((row) => row.key === item.key ? { ...row, photos, frontId: photos.some((photo) => photo.id === row.frontId) ? row.frontId : '', backId: photos.some((photo) => photo.id === row.backId) ? row.backId : '' } : row))} help="Choose front and back directly under each photo." error={photoErrors.photos || photoErrors.front || photoErrors.back} frontId={item.frontId} backId={item.backId} onCoverChange={(key, value) => updateList(setSongBooks, item.key, key, value)} /></div>
            </div>
          })}</div>
          <button type="button" disabled={!canAddItems('songBooks', songBooks.length)} onClick={() => addItem(setSongBooks, 'song-book', { productId: firstActiveSong?.id || '' })} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand/25 px-4 text-sm font-semibold text-brand hover:bg-cream disabled:cursor-not-allowed disabled:opacity-50"><Plus size={16} /> {canAddItems('songBooks', songBooks.length) ? 'Add another Song Book' : 'Song Book item limit reached'}</button>
        </ProductSectionCard>}
        {selected.giftCards && <ProductSectionCard id="giftCards" title="Gift Cards" subtitle="Pick a size and write a letter for your card. Add any other instructions in the optional notes." expanded={expandedProduct === 'giftCards'} onToggle={() => setExpandedProduct((current) => current === 'giftCards' ? null : 'giftCards')}>
          <div className="space-y-4">{giftCards.map((item, index) => {
            const gift = giftProducts.find((row) => row.id === item.productId) ?? firstActiveGift
            const sizes = availableSizes(gift)
            return <div key={item.key} className="rounded-2xl border border-sand bg-[#FFFEFC] p-4 sm:p-5">
              <ItemHeader title={`${gift?.title || 'Gift Card'} #${index + 1}`} onRemove={() => removeProductItem(setGiftCards, giftCards, 'giftCards', item.key)} />
              {giftProducts.length > 1 && <label className="mb-4 block text-sm font-medium">Card design<select value={gift?.id || ''} onChange={(event) => updateList(setGiftCards, item.key, 'productId', event.target.value)} className={`${inputClass} mt-1`}>{giftProducts.map((row) => <option key={row.id} value={row.id} disabled={isItemInactive(row)}>{row.title}{isItemInactive(row) ? ' (Out of Stock)' : ''}</option>)}</select></label>}
              <div className="mb-4 grid grid-cols-2 gap-3">{sizes.map((size) => <button key={size.id} type="button" onClick={() => updateList(setGiftCards, item.key, 'sizeId', size.id)} className={`rounded-xl border p-3 text-left text-sm ${item.sizeId === size.id ? 'border-brand bg-cream' : 'border-sand'}`}><span className="block font-semibold">{size.label}</span><span className="block text-xs text-ink/55">{size.cm}</span><span className="mt-1 block font-semibold text-brand">{formatPrice(giftCardPrice(gift, size.id))}</span></button>)}</div>
              {errors[`gift-${item.key}-size`] && <p className="-mt-2 mb-3 text-xs text-red-700">{errors[`gift-${item.key}-size`]}</p>}
              {field('From (your name on the card, optional)', item.from, (value) => updateList(setGiftCards, item.key, 'from', value.slice(0, 60)))}
              <label className="mt-4 block"><span className="mb-1.5 block text-sm font-medium">Letter <span className="text-brand">*</span></span><textarea rows="6" value={item.letter} onChange={(event) => updateList(setGiftCards, item.key, 'letter', event.target.value)} className={inputClass} placeholder="Write the letter that goes in the middle of the card" /><span className="mt-1 block text-xs text-ink/50">{item.letter.length}/{sizeById(item.sizeId)?.letterLimit || 1500}</span>{errors[`gift-${item.key}-letter`] && <span className="mt-1 block text-xs text-red-700">{errors[`gift-${item.key}-letter`]}</span>}</label>
              <label className="mt-4 block"><span className="mb-1.5 block text-sm font-medium">Other notes (optional)</span><textarea rows="3" value={item.notes} onChange={(event) => updateList(setGiftCards, item.key, 'notes', event.target.value)} className={inputClass} placeholder="Add any other instructions for this Gift Card" /></label>
            </div>
          })}</div>
          <button type="button" disabled={!canAddItems('giftCards', giftCards.length)} onClick={() => setGiftCards((list) => [...list, newGiftCard(firstActiveGift)])} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand/25 px-4 text-sm font-semibold text-brand hover:bg-cream disabled:cursor-not-allowed disabled:opacity-50"><Plus size={16} /> {canAddItems('giftCards', giftCards.length) ? 'Add another Gift Card' : 'Gift Card item limit reached'}</button>
        </ProductSectionCard>}
        {selected.wishCards && <ProductSectionCard id="wishCards" title="Wish Cards" subtitle="Pick a size, upload one picture, and add any other instructions in the optional notes." expanded={expandedProduct === 'wishCards'} onToggle={() => setExpandedProduct((current) => current === 'wishCards' ? null : 'wishCards')}>
          <div className="space-y-4">{wishCards.map((item, index) => {
            const wish = wishProducts.find((row) => row.id === item.productId) ?? firstActiveWish
            const cardSizes = availableSizes(wish)
            return <div key={item.key} className="rounded-2xl border border-sand bg-[#FFFEFC] p-4 sm:p-5">
              <ItemHeader title={`${wish?.title || 'Wish Card'} #${index + 1}`} onRemove={() => removeProductItem(setWishCards, wishCards, 'wishCards', item.key)} />
              <div className="mb-4 grid grid-cols-2 gap-3">{cardSizes.map((size) => <button key={size.id} type="button" onClick={() => updateList(setWishCards, item.key, 'sizeId', size.id)} className={`rounded-xl border p-3 text-left text-sm ${item.sizeId === size.id ? 'border-brand bg-cream' : 'border-sand'}`}><span className="block font-semibold">{size.label}</span><span className="block text-xs text-ink/55">{size.cm}</span><span className="mt-1 block font-semibold text-brand">{formatPrice(giftCardPrice(wish, size.id))}</span></button>)}</div>
              {errors[`wish-${item.key}-size`] && <p className="-mt-2 mb-3 text-xs text-red-700">{errors[`wish-${item.key}-size`]}</p>}
              <div className="mt-4"><UploadPicker title="Picture for your Wish Card" files={item.photos} onChange={(photos) => updateList(setWishCards, item.key, 'photos', photos.slice(0, 1))} multiple={false} max={1} help="Upload one picture to print on the card." error={errors[`wish-${item.key}-photo`]} /></div>
              <label className="mt-4 block"><span className="mb-1.5 block text-sm font-medium">Other notes (optional)</span><textarea rows="3" value={item.notes} onChange={(event) => updateList(setWishCards, item.key, 'notes', event.target.value)} className={inputClass} placeholder="Add any other instructions for this Wish Card" /></label>
            </div>
          })}</div>
          <button type="button" disabled={!canAddItems('wishCards', wishCards.length)} onClick={() => setWishCards((list) => [...list, newWishCard(firstActiveWish)])} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-brand/25 px-4 text-sm font-semibold text-brand hover:bg-cream disabled:cursor-not-allowed disabled:opacity-50"><Plus size={16} /> {canAddItems('wishCards', wishCards.length) ? 'Add another Wish Card' : 'Wish Card item limit reached'}</button>
        </ProductSectionCard>}
        {(errors.framesEmpty || errors.miniEmpty || errors.magazinesEmpty || errors.songBooksEmpty || errors.giftEmpty || errors.wishEmpty || errors.photoStripEmpty) && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{errors.framesEmpty || errors.miniEmpty || errors.magazinesEmpty || errors.songBooksEmpty || errors.giftEmpty || errors.wishEmpty || errors.photoStripEmpty}</p>}
        <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-brand/25 bg-cream/70 px-3.5 py-2.5 text-xs sm:text-sm">
          <span className="text-ink/70">Need more gifts?</span>
          <button type="button" onClick={goBack} className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
            <Plus size={14} /> Add product
          </button>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-2xl bg-brand px-5 py-4 text-white"><span className="text-sm text-white/75">Current product subtotal</span><strong className="text-xl">{formatPrice(productSubtotal)}</strong></div>
        <div ref={inlineActionsRef} className="flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-between sm:gap-4"><Button variant="outline" onClick={goBack} className="min-h-12 w-full justify-center gap-2 sm:w-auto"><ArrowLeft size={17} /> Back to products</Button><Button onClick={advance} className="min-h-12 w-full justify-center gap-2 px-6 sm:w-auto">Continue to delivery <ArrowRight size={17} /></Button></div>
      </div>}

      {step === 2 && (
        <ManualOrderDeliveryStep
          delivery={delivery}
          setDelivery={setDelivery}
          deliverySettings={deliverySettings}
          earliest={earliest}
          hasRushProducts={hasRushProducts}
          errors={errors}
          productSubtotal={productSubtotal}
          shipping={shipping}
          surcharge={surcharge}
          total={total}
          inlineActionsRef={inlineActionsRef}
          onDeliveryPhoneChange={handleDeliveryPhoneChange}
          onBack={goBack}
          onAdvance={advance}
        />
      )}

      {step === 3 && (
        <ManualOrderCustomerStep
          customer={customer}
          setCustomer={setCustomer}
          errors={errors}
          inlineActionsRef={inlineActionsRef}
          onWhatsappChange={handleCustomerWhatsappChange}
          onBack={goBack}
          onAdvance={advance}
        />
      )}

      {step === 4 && (
        <ManualOrderReviewStep
          items={items}
          manualCatalog={manualCatalog}
          polaroidProduct={polaroidProduct}
          polaroidUnitPrice={polaroidUnitPrice}
          pricedPolaroids={pricedPolaroids}
          photoStripProduct={photoStripProduct}
          pricedPhotoStrip={pricedPhotoStrip}
          frameDesigns={frameDesigns}
          frameOptions={frameOptions}
          borderColorsForFrameConfig={borderColorsForFrameConfig}
          magazineOptions={magazineOptions}
          delivery={delivery}
          customer={customer}
          productSubtotal={productSubtotal}
          shipping={shipping}
          hasRushProducts={hasRushProducts}
          surcharge={surcharge}
          total={total}
          submitError={submitError}
          submitting={submitting}
          inlineActionsRef={inlineActionsRef}
          onBack={goBack}
          onSubmit={submitOrder}
        />
      )}
    </div>
    {showMobileStickyBar && (
      <ManualOrderMobileBar
        step={step}
        selectedStep0Cards={selectedStep0Cards}
        magazineCard={magazineCard}
        productSubtotal={productSubtotal}
        total={total}
        submitting={submitting}
        onStartMagazine={startMagazineOrder}
        onBack={goBack}
        onAdvance={advance}
        onSubmit={submitOrder}
      />
    )}
  </Container>
  <ManualOrderModals
    previewDesign={previewDesign}
    onClosePreviewDesign={() => setPreviewDesign(null)}
    magazineSizePreviewOpen={magazineSizePreviewOpen}
    onCloseMagazineSizePreview={() => setMagazineSizePreviewOpen(false)}
    leaveConfirm={leaveConfirm}
    onCancelLeave={() => setLeaveConfirm(null)}
    onConfirmLeave={handleConfirmLeave}
    submitting={submitting}
    uploadStatus={uploadStatus}
    progress={progress}
  />
  </>
}
