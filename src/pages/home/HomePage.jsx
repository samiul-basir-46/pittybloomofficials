import Hero from './components/Hero'
import BestSelling from './components/BestSelling'
import MoreProducts from './components/MoreProducts'
import AboutUs from './components/AboutUs'
import useAsync from '../../shared/hooks/useAsync'
import * as contentService from '../../shared/services/contentService'
import { areAllItemsInactive, isItemInactive, stockKeyForProductId } from '../../shared/utils/productStock'

const safeList = (fn) => (typeof fn === 'function' ? fn().catch(() => []) : Promise.resolve([]))

export default function Home() {
  const best = useAsync(contentService.getBestSelling)
  const more = useAsync(contentService.getMoreProducts)
  const inactiveKeysQuery = useAsync(async () => {
    const [magazines, frames, polaroids, miniMagazines, songBooks, giftCards, wishCards, products] = await Promise.all([
      safeList(contentService.getMagazines),
      safeList(contentService.getFrameProducts),
      safeList(contentService.getPolaroidProducts),
      safeList(contentService.getMiniMagazines),
      safeList(contentService.getSongBooks),
      safeList(contentService.getGiftCards),
      safeList(contentService.getWishCards),
      safeList(contentService.getProducts),
    ])
    const keys = new Set()
    if (areAllItemsInactive(magazines)) keys.add('magazines')
    if (areAllItemsInactive(frames)) keys.add('frames')
    if (areAllItemsInactive(polaroids)) keys.add('polaroids')
    if (areAllItemsInactive(miniMagazines)) keys.add('miniMagazines')
    if (areAllItemsInactive(songBooks)) keys.add('songBooks')
    if (areAllItemsInactive(giftCards)) keys.add('giftCards')
    if (areAllItemsInactive(wishCards)) keys.add('wishCards')
    for (const product of Array.isArray(products) ? products : []) {
      if (isItemInactive(product)) {
        const key = stockKeyForProductId(product.id)
        if (key) keys.add(key)
      }
    }
    return keys
  })
  const inactiveKeys = inactiveKeysQuery.data ?? new Set()

  return (
    <>
      <Hero />
      <BestSelling items={best.data ?? []} loading={best.loading} inactiveKeys={inactiveKeys} />
      <MoreProducts items={more.data ?? []} loading={more.loading} inactiveKeys={inactiveKeys} />
      <AboutUs />
    </>
  )
}
