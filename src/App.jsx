import { Suspense, lazy, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './shared/layout/Layout'
import ScrollToTop from './shared/layout/ScrollToTop'
import RouteSeo from './shared/seo/RouteSeo'
import { RoutePageSkeleton } from './shared/ui/Skeletons'
import { RequireCustomer } from './shared/ui/RouteGuards'
import { notifyVisitorRoute, startVisitorTracking } from './shared/services/visitorAnalytics'

// Eagerly loaded landing & fallback views for instant first paint
import HomePage from './pages/home/HomePage'
import NotFoundPage from './pages/not-found/NotFoundPage'

// Lazy-loaded storefront routes (keeps initial homepage bundle lean & fast)
const MagazinesPage = lazy(() => import('./pages/magazines/MagazinesPage'))
const MagazineDetailPage = lazy(() => import('./pages/magazine-detail/MagazineDetailPage'))
const OrderPage = lazy(() => import('./pages/order/OrderPage'))
const ManualOrderPage = lazy(() => import('./pages/manual-order/ManualOrderPage'))
const MixMagazinePage = lazy(() => import('./pages/mix-magazine/MixMagazinePage'))

const SongBookPage = lazy(() => import('./pages/song-book/SongBookPage'))
const SongBookDetailPage = lazy(() => import('./pages/song-book/SongBookDetailPage'))
const SongBookOrderPage = lazy(() => import('./pages/song-book/SongBookOrderPage'))

const FramePage = lazy(() => import('./pages/frame/FramePage'))
const FrameDetailPage = lazy(() => import('./pages/frame/FrameDetailPage'))
const FrameOrderPage = lazy(() => import('./pages/frame/FrameOrderPage'))

const MiniMagazinePage = lazy(() => import('./pages/mini-magazine/MiniMagazinePage'))
const MiniMagazineDetailPage = lazy(() => import('./pages/mini-magazine/MiniMagazineDetailPage'))
const MiniMagazineOrderPage = lazy(() => import('./pages/mini-magazine/MiniMagazineOrderPage'))

const PolaroidsPage = lazy(() => import('./pages/polaroids/PolaroidsPage'))
const PolaroidDetailPage = lazy(() => import('./pages/polaroids/PolaroidDetailPage'))
const PolaroidsOrderPage = lazy(() => import('./pages/polaroids/PolaroidsOrderPage'))

const GiftCardPage = lazy(() => import('./pages/gift-card/GiftCardPage'))
const GiftCardOrderPage = lazy(() => import('./pages/gift-card/GiftCardOrderPage'))
const WishCardPage = lazy(() => import('./pages/wish-card/WishCardPage'))
const WishCardOrderPage = lazy(() => import('./pages/wish-card/WishCardOrderPage'))
const StickerPage = lazy(() => import('./pages/sticker/StickerPage'))
const PhotoStripPage = lazy(() => import('./pages/photo-strip/PhotoStripPage'))
const PhotoStripOrderPage = lazy(() => import('./pages/photo-strip/PhotoStripOrderPage'))
const ProductPage = lazy(() => import('./pages/products/ProductPage'))

const CartPage = lazy(() => import('./pages/cart/CartPage'))
const AccountPage = lazy(() => import('./pages/account/AccountPage'))
const TrackOrderPage = lazy(() => import('./pages/track-order/TrackOrderPage'))
const AdvancePaymentPage = lazy(() => import('./pages/advance-payment/AdvancePaymentPage'))
const FaqPage = lazy(() => import('./pages/faq/FaqPage'))
const PolicyPage = lazy(() => import('./pages/policy/PolicyPage'))

// Entire admin subtree loaded lazily so zero admin code ships to customer visitors
const AdminRoutes = lazy(() => import('./admin/AdminRoutes'))

function CustomOrderRedirect() {
  const { search } = useLocation()
  return <Navigate to={`/order-form${search}`} replace />
}

export default function App() {
  const { pathname } = useLocation()
  useEffect(() => startVisitorTracking(), [])
  useEffect(() => notifyVisitorRoute(pathname), [pathname])

  return (
    <>
      <ScrollToTop />
      <RouteSeo />
      <Suspense fallback={<RoutePageSkeleton />}>
        <Routes>
          <Route path="build-own-magazine" element={<MixMagazinePage />} />
          <Route path="admin/*" element={<AdminRoutes />} />

          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="order-form" element={<ManualOrderPage />} />
            <Route path="custom-order" element={<CustomOrderRedirect />} />

            <Route path="magazines" element={<MagazinesPage />} />
            <Route path="magazines/:id" element={<MagazineDetailPage />} />
            <Route path="magazines/:id/order" element={<RequireCustomer><OrderPage /></RequireCustomer>} />
            <Route path="magazines/:id/details" element={<Navigate to=".." relative="path" replace />} />

            <Route path="song-book" element={<Navigate to="/song-books" replace />} />
            <Route path="song-books" element={<SongBookPage />} />
            <Route path="song-books/:id" element={<SongBookDetailPage />} />
            <Route path="song-books/:id/order" element={<RequireCustomer><SongBookOrderPage /></RequireCustomer>} />

            <Route path="frame" element={<FramePage />} />
            <Route path="frame/:id" element={<FrameDetailPage />} />
            <Route path="frame/order" element={<RequireCustomer><FrameOrderPage /></RequireCustomer>} />
            <Route path="gift-card" element={<GiftCardPage />} />
            <Route path="gift-card/order" element={<RequireCustomer><GiftCardOrderPage /></RequireCustomer>} />
            <Route path="wish-card" element={<WishCardPage />} />
            <Route path="wish-card/order" element={<RequireCustomer><WishCardOrderPage /></RequireCustomer>} />
            <Route path="mini-magazines" element={<MiniMagazinePage />} />
            <Route path="pocket-magazine" element={<Navigate to="/mini-magazines" replace />} />
            <Route path="mini-magazines/order" element={<RequireCustomer><MiniMagazineOrderPage /></RequireCustomer>} />
            <Route path="mini-magazines/:id" element={<MiniMagazineDetailPage />} />
            <Route path="polaroids" element={<PolaroidsPage />} />
            <Route path="polaroids/order" element={<RequireCustomer><PolaroidsOrderPage /></RequireCustomer>} />
            <Route path="polaroids/:id" element={<PolaroidDetailPage />} />
            <Route path="sticker" element={<StickerPage />} />
            <Route path="photo-strip" element={<PhotoStripPage />} />
            <Route path="photo-strip/order" element={<RequireCustomer><PhotoStripOrderPage /></RequireCustomer>} />
            <Route path="products/:id" element={<ProductPage />} />

            <Route path="cart" element={<CartPage />} />
            <Route path="account" element={<AccountPage />} />
            <Route path="track-order" element={<TrackOrderPage />} />
            <Route path="track-order/:orderId" element={<TrackOrderPage />} />
            <Route path="track" element={<Navigate to="/track-order" replace />} />
            <Route path="advance-payment" element={<AdvancePaymentPage />} />
            <Route path="advance-payment/:orderId" element={<AdvancePaymentPage />} />
            <Route path="submit-payment" element={<Navigate to="/advance-payment" replace />} />
            <Route path="faq" element={<FaqPage />} />
            <Route path="policies/:id" element={<PolicyPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  )
}
