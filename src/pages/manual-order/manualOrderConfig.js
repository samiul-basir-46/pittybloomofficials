import { BookOpen, Film, Frame, Gift, ImagePlus, Music2 } from 'lucide-react'
import { formatPrice } from '../../shared/utils/format'
import { availableSizes } from '../gift-card/sizes'

export const MEDIA_API = import.meta.env.VITE_MEDIA_API_URL?.replace(/\/$/, '')

export const CATEGORIES = [
  'Birthday',
  'Couple',
  'Anniversary',
  'Personal',
  'Parents',
  'Marriage',
  'Special Day',
  'Farewell',
  'Best Friends',
  'Other',
]

export const PRODUCT_META = [
  { id: 'polaroids', icon: ImagePlus, tint: 'bg-[#FCE8E8]' },
  { id: 'frames', icon: Frame, tint: 'bg-[#F2E9DC]' },
  { id: 'miniMagazines', icon: BookOpen, tint: 'bg-[#EDE8F5]' },
  { id: 'magazines', icon: BookOpen, tint: 'bg-[#E6EDF5]' },
  { id: 'songBooks', icon: Music2, tint: 'bg-[#F8EED9]' },
  { id: 'giftCards', icon: Gift, tint: 'bg-[#F7E6EA]' },
  { id: 'wishCards', icon: Gift, tint: 'bg-[#F7E6EA]' },
  { id: 'photoStrip', icon: Film, tint: 'bg-[#F3E9EC]' },
]

export const STEP_LABELS = ['Choose products', 'Product details', 'Delivery details', 'Your information', 'Review order']

export const CATEGORY_FIELDS = {
  Birthday: [['name', "Birthday person's name", true], ['age', 'Age', true], ['date', 'Birthday date', true, 'date']],
  Couple: [['names', 'Names of the couple', true]],
  Anniversary: [['names', 'Names of the couple', true], ['date', 'Anniversary date', true, 'date'], ['year', 'Anniversary year', true]],
  Personal: [['name', 'Name of the person', true]],
  Parents: [['names', "Parents' names", true]],
  Marriage: [['names', 'Names of the couple', true], ['date', 'Marriage date', true, 'date']],
  'Special Day': [['name', 'Name of the person or people', true], ['date', 'Date of the special occasion', false, 'date']],
  Farewell: [['name', 'Name of the person', true], ['date', 'Farewell date', false, 'date']],
  'Best Friends': [['names', 'Names of the friends', true]],
  Other: [['occasion', 'What is the occasion or category?', true]],
}

export const newId = () => {
  const cryptoApi = globalThis.crypto
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID().replaceAll('-', '')
  if (cryptoApi?.getRandomValues) {
    return Array.from(cryptoApi.getRandomValues(new Uint8Array(16)), (value) => value.toString(16).padStart(2, '0')).join('')
  }
  return `${Date.now()}${Math.random().toString(16).slice(2)}`
}

export const makeFrameConfiguration = () => ({ key: newId(), quantity: 1, designId: '', borderColorId: '', photos: [], notes: '' })
export const makePhotoStripConfiguration = () => ({ key: newId(), quantity: 1, designId: '', photos: [], notes: '' })
export const newGiftCard = (gift) => ({ key: newId(), type: 'gift-card', productId: gift?.id || '', sizeId: availableSizes(gift)[0]?.id || '', from: '', letter: '', notes: '' })
export const newWishCard = (gift) => ({ key: newId(), type: 'wish-card', productId: gift?.id || '', sizeId: availableSizes(gift)[0]?.id || '', notes: '', photos: [] })
export const makeItem = (type) => ({
  key: newId(),
  type,
  quantity: 1,
  optionId: '',
  designId: '',
  sizeId: '',
  category: 'Birthday',
  custom: {},
  notes: '',
  photos: [],
  reference: null,
  configurations: type === 'frame' ? [makeFrameConfiguration()] : undefined,
  frontId: '',
  backId: '',
  songName: '',
  lyrics: '',
})

export const canRead = async (file) => {
  const head = file.slice(0, 16)
  if (typeof head.arrayBuffer === 'function') await head.arrayBuffer()
}

export function priceLabel(value) {
  return Number.isFinite(value) && value > 0 ? formatPrice(value) : 'Price not set'
}
