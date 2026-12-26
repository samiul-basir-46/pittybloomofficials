// Mix Magazine template catalog, pricing tiers, and bilingual (EN/BN) copy.
// Later, when real artwork PNG/JPG files are ready, add `image: '/path/or/url'`
// to any page object (and adjust its `photoSlots` / `textSlots` coordinates if needed).

export const MIX_MIN_PAGES = 12
export const MIX_MAX_PAGES = 40
export const MIX_PAGE_STEP = 4

export const DEFAULT_MIX_PRICES = {
  12: 550,
  16: 670,
  20: 780,
  24: 940,
  28: 1100,
  32: 1260,
  36: 1420,
  40: 1580,
}

export function priceForMixPages(pages, dynamicPriceMap = null) {
  const count = Math.max(MIX_MIN_PAGES, Math.min(MIX_MAX_PAGES, Number(pages) || MIX_MIN_PAGES))
  if (dynamicPriceMap && Number(dynamicPriceMap[count]) > 0) {
    return Number(dynamicPriceMap[count])
  }
  if (DEFAULT_MIX_PRICES[count]) return DEFAULT_MIX_PRICES[count]
  const extraSteps = Math.max(0, Math.round((count - 20) / MIX_PAGE_STEP))
  return 780 + extraSteps * 160
}

export const MIX_MAGAZINES = [
  {
    id: 'love-story',
    name: 'Love Story',
    nameBn: 'লাভ স্টোরি',
    palette: { bg: '#FFFDFD', surface: '#FBF3F5', accent: '#512E30', ink: '#2A1A1C', muted: '#7A5B60', border: '#EADCE0' },
    tag: 'Romance',
  },
  {
    id: 'couple',
    name: 'Couple',
    nameBn: 'কাপল',
    palette: { bg: '#FAF5F2', surface: '#F2E5DF', accent: '#6B2F37', ink: '#2B181B', muted: '#7D6065', border: '#DFC9C4' },
    tag: 'Editorial',
  },
  {
    id: 'you-and-me',
    name: 'You & Me',
    nameBn: 'তুমি আর আমি',
    palette: { bg: '#FBF7F0', surface: '#F3E9D8', accent: '#9B5A32', ink: '#2F2117', muted: '#826A57', border: '#E4D4BD' },
    tag: 'Warm',
  },
  {
    id: 'anniversary',
    name: 'Anniversary',
    nameBn: 'অ্যানিভার্সারি',
    palette: { bg: '#FDF8F7', surface: '#F6E6E8', accent: '#7D2E3F', ink: '#2D161C', muted: '#83616A', border: '#E6CCD1' },
    tag: 'Milestone',
  },
  {
    id: 'valentine',
    name: 'Valentine',
    nameBn: 'ভ্যালেন্টাইন',
    palette: { bg: '#FFF5F6', surface: '#FDE2E6', accent: '#B3203A', ink: '#36131A', muted: '#8C5963', border: '#F0C3CB' },
    tag: 'Sweet',
  },
  {
    id: 'birthday',
    name: 'Birthday',
    nameBn: 'জন্মদিন',
    palette: { bg: '#FFFBF2', surface: '#F9EED4', accent: '#B86A28', ink: '#332211', muted: '#856B4E', border: '#EAD8B0' },
    tag: 'Celebration',
  },
  {
    id: 'simple-birthday',
    name: 'Simple Birthday',
    nameBn: 'সিম্পল বার্থডে',
    palette: { bg: '#FAF9F6', surface: '#EFECE6', accent: '#4C443D', ink: '#26221E', muted: '#7A7269', border: '#DDD7CC' },
    tag: 'Minimal',
  },
  {
    id: 'friendship',
    name: 'Friendship',
    nameBn: 'বন্ধুত্ব',
    palette: { bg: '#F6FAF6', surface: '#E4EFE5', accent: '#3D6B52', ink: '#1D2E25', muted: '#5D7A6A', border: '#C7DBC9' },
    tag: 'Besties',
  },
  {
    id: 'farewell',
    name: 'Farewell',
    nameBn: 'বিদায়',
    palette: { bg: '#F5F7FA', surface: '#E4EAF2', accent: '#3E5678', ink: '#1B2533', muted: '#607087', border: '#CBD5E3' },
    tag: 'Memories',
  },
]

const MAG_BY_ID = Object.fromEntries(MIX_MAGAZINES.map((mag) => [mag.id, mag]))

// Reusable editorial layout presets so every template page renders with realistic
// visual structure, photo boxes, and text slots even before real artwork images are added.
const LAYOUT_BLUEPRINTS = {
  frontEditorial: {
    layoutKind: 'front-editorial',
    photoSlots: [{ id: 'p1', x: 10, y: 24, w: 80, h: 58, radius: 2, label: 'Cover photo' }],
    textSlots: [
      { id: 't1', label: 'Magazine title', labelBn: 'ম্যাগাজিনের নাম', placeholder: 'OUR STORY', placeholderBn: 'আমাদের গল্প', x: 8, y: 9, w: 84, align: 'center', style: 'display' },
      { id: 't2', label: 'Subtitle / Names', labelBn: 'নাম বা ছোট লাইন', placeholder: 'Forever & Always', placeholderBn: 'চিরদিনের স্মৃতি', x: 12, y: 85, w: 76, align: 'center', style: 'subtitle' },
    ],
  },
  frontFullBleed: {
    layoutKind: 'front-full',
    photoSlots: [{ id: 'p1', x: 6, y: 6, w: 88, h: 88, radius: 2, label: 'Full cover photo' }],
    textSlots: [
      { id: 't1', label: 'Headline', labelBn: 'শিরোনাম', placeholder: 'SPECIAL EDITION', placeholderBn: 'স্পেশাল এডিশন', x: 10, y: 12, w: 80, align: 'center', style: 'display-light' },
      { id: 't2', label: 'Bottom caption', labelBn: 'নিচের লেখা', placeholder: '2026 · Keepsake', placeholderBn: '২০২৬ · স্মৃতি', x: 14, y: 82, w: 72, align: 'center', style: 'caption-light' },
    ],
  },
  frontFramed: {
    layoutKind: 'front-framed',
    photoSlots: [{ id: 'p1', x: 15, y: 20, w: 70, h: 54, radius: 14, label: 'Portrait cover photo' }],
    textSlots: [
      { id: 't1', label: 'Cover title', labelBn: 'কভার টাইটেল', placeholder: 'HAPPY BIRTHDAY', placeholderBn: 'শুভ জন্মদিন', x: 10, y: 8, w: 80, align: 'center', style: 'display' },
      { id: 't2', label: 'Name & date', labelBn: 'নাম ও তারিখ', placeholder: 'For You · 2026', placeholderBn: 'তোমার জন্য', x: 14, y: 79, w: 72, align: 'center', style: 'subtitle' },
    ],
  },
  innerHeroOne: {
    layoutKind: 'inner-hero-1',
    photoSlots: [{ id: 'p1', x: 10, y: 14, w: 80, h: 62, radius: 2, label: 'Feature photo' }],
    textSlots: [
      { id: 't1', label: 'Page heading', labelBn: 'পেজ শিরোনাম', placeholder: 'A favourite moment', placeholderBn: 'একটি প্রিয় মুহূর্ত', x: 10, y: 79, w: 80, align: 'center', style: 'heading' },
      { id: 't2', label: 'Short note', labelBn: 'ছোট নোট', placeholder: 'Write a memory about this day…', placeholderBn: 'এই দিনের স্মৃতি লিখুন…', x: 12, y: 87, w: 76, align: 'center', style: 'body' },
    ],
  },
  innerDuoStack: {
    layoutKind: 'inner-duo-2',
    photoSlots: [
      { id: 'p1', x: 10, y: 10, w: 80, h: 35, radius: 2, label: 'Top photo' },
      { id: 'p2', x: 10, y: 49, w: 80, h: 35, radius: 2, label: 'Bottom photo' },
    ],
    textSlots: [
      { id: 't1', label: 'Caption', labelBn: 'ক্যাপশন', placeholder: 'Two frames, one story', placeholderBn: 'দুই ফ্রেমে এক গল্প', x: 10, y: 88, w: 80, align: 'center', style: 'caption' },
    ],
  },
  innerTrioCollage: {
    layoutKind: 'inner-trio-3',
    photoSlots: [
      { id: 'p1', x: 8, y: 14, w: 84, h: 38, radius: 2, label: 'Wide photo' },
      { id: 'p2', x: 8, y: 55, w: 40, h: 30, radius: 2, label: 'Left photo' },
      { id: 'p3', x: 52, y: 55, w: 40, h: 30, radius: 2, label: 'Right photo' },
    ],
    textSlots: [
      { id: 't1', label: 'Header label', labelBn: 'উপরের শিরোনাম', placeholder: 'LITTLE CHAPTERS', placeholderBn: 'ছোট ছোট অধ্যায়', x: 8, y: 6, w: 84, align: 'left', style: 'eyebrow' },
    ],
  },
  innerQuadGrid: {
    layoutKind: 'inner-quad-4',
    photoSlots: [
      { id: 'p1', x: 9, y: 15, w: 39, h: 33, radius: 2, label: 'Photo 1' },
      { id: 'p2', x: 52, y: 15, w: 39, h: 33, radius: 2, label: 'Photo 2' },
      { id: 'p3', x: 9, y: 52, w: 39, h: 33, radius: 2, label: 'Photo 3' },
      { id: 'p4', x: 52, y: 52, w: 39, h: 33, radius: 2, label: 'Photo 4' },
    ],
    textSlots: [
      { id: 't1', label: 'Grid title', labelBn: 'গ্রিড শিরোনাম', placeholder: 'SNAPSHOTS', placeholderBn: 'প্রিয় ছবিগুলো', x: 9, y: 7, w: 82, align: 'center', style: 'heading' },
    ],
  },
  innerPolaroidPair: {
    layoutKind: 'inner-polaroid-2',
    photoSlots: [
      { id: 'p1', x: 10, y: 12, w: 54, h: 38, radius: 2, label: 'Upper polaroid' },
      { id: 'p2', x: 36, y: 47, w: 54, h: 38, radius: 2, label: 'Lower polaroid' },
    ],
    textSlots: [
      { id: 't1', label: 'Note', labelBn: 'ছোট কথা', placeholder: 'Keep these forever', placeholderBn: 'সারাজীবন মনে থাকবে', x: 10, y: 89, w: 80, align: 'left', style: 'caption' },
    ],
  },
  innerLetterText: {
    layoutKind: 'inner-text-only',
    photoSlots: [],
    textSlots: [
      { id: 't1', label: 'Letter title', labelBn: 'চিঠির শিরোনাম', placeholder: 'A Note For You', placeholderBn: 'তোমার জন্য চিঠি', x: 14, y: 18, w: 72, align: 'center', style: 'heading' },
      { id: 't2', label: 'Your message / letter', labelBn: 'আপনার বার্তা / চিঠি', placeholder: 'Write a heartfelt letter, quote, or timeline of favourite memories here…', placeholderBn: 'মনের কথা, প্রিয় স্মৃতি বা ভালোবাসার চিঠি এখানে লিখুন…', x: 14, y: 31, w: 72, align: 'center', style: 'letter' },
      { id: 't3', label: 'Signed by', labelBn: 'ইতি / নাম', placeholder: '— Always yours', placeholderBn: '— ইতি, তোমার প্রিয়জন', x: 14, y: 78, w: 72, align: 'right', style: 'caption' },
    ],
  },
  backMinimal: {
    layoutKind: 'back-minimal',
    photoSlots: [{ id: 'p1', x: 24, y: 20, w: 52, h: 42, radius: 2, label: 'Back cover photo' }],
    textSlots: [
      { id: 't1', label: 'Closing quote', labelBn: 'শেষের লাইন', placeholder: 'Until our next chapter.', placeholderBn: 'পরবর্তী অধ্যায়ের অপেক্ষায়।', x: 14, y: 69, w: 72, align: 'center', style: 'subtitle' },
    ],
  },
  backTextQuote: {
    layoutKind: 'back-quote',
    photoSlots: [],
    textSlots: [
      { id: 't1', label: 'Back cover quote', labelBn: 'ব্যাক কভার কোট', placeholder: 'Made with love & memories.', placeholderBn: 'ভালোবাসা ও স্মৃতিতে গড়া।', x: 16, y: 40, w: 68, align: 'center', style: 'heading' },
      { id: 't2', label: 'Year / Footer', labelBn: 'সাল / ফুটার', placeholder: 'PITTYBLOOM EDITION', placeholderBn: 'পিটিব্লুম এডিশন', x: 16, y: 82, w: 68, align: 'center', style: 'eyebrow' },
    ],
  },
}

function buildTemplatePages() {
  const frontCycle = ['frontEditorial', 'frontFullBleed', 'frontFramed']
  const backCycle = ['backMinimal', 'backTextQuote']
  const innerSets = [
    ['innerHeroOne', 'innerDuoStack', 'innerTrioCollage', 'innerQuadGrid', 'innerLetterText'],
    ['innerPolaroidPair', 'innerTrioCollage', 'innerHeroOne', 'innerQuadGrid', 'innerLetterText'],
    ['innerDuoStack', 'innerQuadGrid', 'innerPolaroidPair', 'innerHeroOne', 'innerLetterText'],
  ]

  const pages = []
  MIX_MAGAZINES.forEach((mag, magIndex) => {
    const frontPreset = LAYOUT_BLUEPRINTS[frontCycle[magIndex % frontCycle.length]]
    pages.push({
      id: `${mag.id}-front`,
      magazineId: mag.id,
      magazineName: mag.name,
      magazineNameBn: mag.nameBn,
      pageNumber: 1,
      role: 'front',
      title: `${mag.name} Cover`,
      image: '', // Drop real cover artwork URL here when ready
      palette: mag.palette,
      ...frontPreset,
    })

    const innerPresets = innerSets[magIndex % innerSets.length]
    innerPresets.forEach((presetKey, idx) => {
      const preset = LAYOUT_BLUEPRINTS[presetKey]
      pages.push({
        id: `${mag.id}-p${idx + 2}`,
        magazineId: mag.id,
        magazineName: mag.name,
        magazineNameBn: mag.nameBn,
        pageNumber: idx + 2,
        role: 'inner',
        title: `${mag.name} · p${idx + 2}`,
        image: '', // Drop real inner page artwork URL here when ready
        palette: mag.palette,
        ...preset,
      })
    })

    const backPreset = LAYOUT_BLUEPRINTS[backCycle[magIndex % backCycle.length]]
    pages.push({
      id: `${mag.id}-back`,
      magazineId: mag.id,
      magazineName: mag.name,
      magazineNameBn: mag.nameBn,
      pageNumber: innerPresets.length + 2,
      role: 'back',
      title: `${mag.name} Back`,
      image: '', // Drop real back cover artwork URL here when ready
      palette: mag.palette,
      ...backPreset,
    })
  })

  return pages
}

export const MIX_TEMPLATE_PAGES = buildTemplatePages()
export const MIX_PAGE_BY_ID = Object.fromEntries(MIX_TEMPLATE_PAGES.map((page) => [page.id, page]))
export const getMixMagazine = (id) => MAG_BY_ID[id] ?? MIX_MAGAZINES[0]

export const MIX_COPY = {
  en: {
    brandSub: 'Mix Magazine',
    langSwitch: 'বাংলা',
    pageTitle: 'Mix Magazine',
    lead: 'Make your own magazine: pick any pages from all our designs, in any order you like.',
    pagesLabel: 'Number of pages',
    priceLabel: 'Price',
    nextTier: (price) => `+4 pages = ৳${price}`,
    maxTier: 'Maximum 40 pages reached',
    guide1: 'Choose the number of pages (4 more at a time).',
    guide2: 'Tap each page to pick a design page for it. Use ‹ › to reorder.',
    guide3: 'Continue to add your photos and texts.',
    fillSample: 'Quick fill sample',
    clearAll: 'Clear',
    frontCover: 'Front cover',
    backCover: 'Back cover',
    pageN: (n) => `Page ${n}`,
    chooseFront: 'Choose front cover',
    chooseInner: 'Choose page',
    chooseBack: 'Choose back cover',
    pickerFront: 'Choose the front cover',
    pickerBack: 'Choose the back cover',
    pickerPage: (n) => `Choose page ${n}`,
    done: 'Done',
    allMagazines: 'All magazines',
    used: 'used',
    textBadge: 'text',
    pagesChosen: (chosen, total) => `${chosen}/${total} pages chosen`,
    photosCount: (count) => `${count} photos`,
    continueToPhotos: 'Continue to photos',
    shrinkConfirm: 'Tap − again to remove the last 4 pages',
    addedToFront: 'Front cover added ✓',
    addedToBack: 'Back cover added ✓',
    addedToPage: (n) => `Added to page ${n} ✓`,
    fillMissingToast: (label) => `Choose all pages first — ${label} is empty`,
    sampleFilled: 'Sample pages filled ✓',
    changePages: 'Change pages',
    step2Title: 'Add your photos & texts',
    step2Lead: 'Tap any photo frame on a page to upload, or add many photos at once.',
    bulkUpload: 'Add many photos at once',
    photosAdded: (done, total) => `${done}/${total} photos added`,
    tapToAddPhoto: 'Tap to add',
    replacePhoto: 'Replace',
    moveSwap: 'Move / Swap',
    cancelMove: 'Cancel move',
    removePhoto: 'Remove',
    movingHint: 'Tap another photo slot on any page to move or swap.',
    lowRes: 'Low res',
    spreadLabel: (left, right) => `Pages ${left}–${right}`,
    customerTitle: 'Your details',
    fullName: 'Full name',
    fullNamePlaceholder: 'Your name',
    whatsapp: 'WhatsApp number',
    whatsappPlaceholder: '01XXXXXXXXX',
    notes: 'Order notes (optional)',
    notesPlaceholder: 'Any colour or design instructions…',
    previewFlipbook: 'Preview flipbook',
    fillContactToast: 'Enter your name and WhatsApp number to preview',
    missingPhotosToast: (count) => `${count} photo slot${count === 1 ? '' : 's'} still empty — you can still preview or add them now`,
    backToEdit: 'Back to edit',
    reviewTitle: 'Preview your Mix Magazine',
    reviewLead: 'Flip or swipe the pages to check your layout, photos, and text.',
    summaryTitle: 'Order summary',
    submitOrder: 'Looks good — Submit order',
    orderConfirmed: 'Test order ready!',
    orderConfirmedNote: 'Preview mode — no live order was sent. Once you add your real template images, this connects straight to your order flow.',
    sendWhatsapp: 'Preview WhatsApp message',
    startAnother: 'Build another mix',
    editThisOrder: 'Back to edit',
    orderIdLabel: 'Test Order ID',
    previousPages: 'Previous pages',
    nextPages: 'Next pages',
  },
  bn: {
    brandSub: 'মিক্স ম্যাগাজিন',
    langSwitch: 'English',
    pageTitle: 'মিক্স ম্যাগাজিন',
    lead: 'নিজের মতো ম্যাগাজিন বানান: সব ডিজাইন থেকে পছন্দের যেকোনো পেজ নিজের ক্রমে সাজিয়ে নিন।',
    pagesLabel: 'পেজ সংখ্যা',
    priceLabel: 'মূল্য',
    nextTier: (price) => `+৪ পেজ = ৳${price}`,
    maxTier: 'সর্বোচ্চ ৪০ পেজ পূর্ণ হয়েছে',
    guide1: 'পেজ সংখ্যা বাছাই করুন (একবারে ৪ পেজ করে বাড়ে-কমে)।',
    guide2: 'প্রতিটি পেজে ট্যাপ করে ডিজাইন বাছুন। ‹ › দিয়ে ক্রম বদলান।',
    guide3: 'পরের ধাপে আপনার ছবি ও লেখা যোগ করুন।',
    fillSample: 'স্যাম্পল দিয়ে ভরুন',
    clearAll: 'মুছুন',
    frontCover: 'ফ্রন্ট কভার',
    backCover: 'ব্যাক কভার',
    pageN: (n) => `পেজ ${n}`,
    chooseFront: 'ফ্রন্ট কভার বাছুন',
    chooseInner: 'পেজ বাছুন',
    chooseBack: 'ব্যাক কভার বাছুন',
    pickerFront: 'ফ্রন্ট কভার বেছে নিন',
    pickerBack: 'ব্যাক কভার বেছে নিন',
    pickerPage: (n) => `পেজ ${n} বেছে নিন`,
    done: 'সম্পন্ন',
    allMagazines: 'সব ম্যাগাজিন',
    used: 'ব্যবহৃত',
    textBadge: 'টেক্সট',
    pagesChosen: (chosen, total) => `${chosen}/${total} পেজ বাছা হয়েছে`,
    photosCount: (count) => `${count}টি ছবি`,
    continueToPhotos: 'ছবি যোগ করতে এগোন',
    shrinkConfirm: 'শেষ ৪ পেজ বাদ দিতে আবার − ট্যাপ করুন',
    addedToFront: 'ফ্রন্ট কভার যোগ হয়েছে ✓',
    addedToBack: 'ব্যাক কভার যোগ হয়েছে ✓',
    addedToPage: (n) => `পেজ ${n}-এ যোগ হয়েছে ✓`,
    fillMissingToast: (label) => `আগে সব পেজ বাছাই করুন — ${label} খালি আছে`,
    sampleFilled: 'স্যাম্পল পেজ সাজানো হয়েছে ✓',
    changePages: 'পেজ পরিবর্তন করুন',
    step2Title: 'আপনার ছবি ও লেখা যোগ করুন',
    step2Lead: 'যেকোনো ছবির ঘরে ট্যাপ করে ছবি দিন, অথবা একসাথে অনেক ছবি আপলোড করুন।',
    bulkUpload: 'একসাথে অনেক ছবি যোগ করুন',
    photosAdded: (done, total) => `${done}/${total} ছবি যোগ হয়েছে`,
    tapToAddPhoto: 'ছবি দিন',
    replacePhoto: 'বদলান',
    moveSwap: 'সরান / বদলান',
    cancelMove: 'বাতিল',
    removePhoto: 'মুছুন',
    movingHint: 'ছবি সরাতে বা অদলবদল করতে অন্য যেকোনো ছবির ঘরে ট্যাপ করুন।',
    lowRes: 'লো রেজোলিউশন',
    spreadLabel: (left, right) => `পেজ ${left}–${right}`,
    customerTitle: 'আপনার তথ্য',
    fullName: 'পূর্ণ নাম',
    fullNamePlaceholder: 'আপনার নাম লিখুন',
    whatsapp: 'হোয়াটসঅ্যাপ নম্বর',
    whatsappPlaceholder: '01XXXXXXXXX',
    notes: 'অতিরিক্ত নোট (ঐচ্ছিক)',
    notesPlaceholder: 'রঙ বা ডিজাইন নিয়ে কোনো নির্দেশনা…',
    previewFlipbook: 'ফ্লিপবুক প্রিভিউ দেখুন',
    fillContactToast: 'প্রিভিউ দেখতে নাম ও হোয়াটসঅ্যাপ নম্বর লিখুন',
    missingPhotosToast: (count) => `${count}টি ছবির ঘর এখনো খালি আছে`,
    backToEdit: 'এডিটে ফিরে যান',
    reviewTitle: 'আপনার মিক্স ম্যাগাজিন প্রিভিউ',
    reviewLead: 'পেজ উল্টে বা সোয়াইপ করে আপনার ছবি ও লেখা যাচাই করুন।',
    summaryTitle: 'অর্ডার সারসংক্ষেপ',
    submitOrder: 'সব ঠিক আছে — অর্ডার সাবমিট করুন',
    orderConfirmed: 'টেস্ট অর্ডার তৈরি হয়েছে!',
    orderConfirmedNote: 'এটি টেস্ট প্রিভিউ মোড — কোনো লাইভ অর্ডার যায়নি। আসল টেমপ্লেট ছবি দেওয়ার পর এটি সরাসরি অর্ডার ফ্লোতে যুক্ত করা যাবে।',
    sendWhatsapp: 'হোয়াটসঅ্যাপ মেসেজ প্রিভিউ',
    startAnother: 'নতুন মিক্স বানান',
    editThisOrder: 'আবার এডিট করুন',
    orderIdLabel: 'টেস্ট অর্ডার আইডি',
    previousPages: 'আগের পেজ',
    nextPages: 'পরের পেজ',
  },
}
