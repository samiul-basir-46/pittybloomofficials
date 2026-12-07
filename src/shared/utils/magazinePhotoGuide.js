const PHOTO_RANGES_BY_PAGE_COUNT = {
  4: '8–12',
  8: '16–22',
  12: '25–30',
  16: '35–40',
  20: '45–50',
  24: '55–60',
  28: '60–70',
}

export const magazinePhotoGuide = (pages, fallback = '') => {
  const range = PHOTO_RANGES_BY_PAGE_COUNT[Number(pages)]
  return range ? `${range} photos` : fallback
}
