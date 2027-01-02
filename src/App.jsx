import { Suspense, lazy, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './shared/layout/Layout'
import ScrollToTop from './shared/layout/ScrollToTop'
import RouteSeo from './shared/seo/RouteSeo'
import { RoutePageSkeleton } from './shared/ui/Skeletons'
import HomePage from './pages/home/HomePage'
import MagazinesPage from './pages/magazines/MagazinesPage'
import MagazineDetailPage from './pages/magazine-detail/MagazineDetailPage'
import FaqPage from './pages/faq/FaqPage'
import PolicyPage from './pages/policy/PolicyPage'
import FramePage from './pages/frame/FramePage'
import MiniMagazinePage from './pages/mini-magazine/MiniMagazinePage'
import MiniMagazineDetailPage from './pages/mini-magazine/MiniMagazineDetailPage'
import MiniMagazineOrderPage from './pages/mini-magazine/MiniMagazineOrderPage'
import GiftCardPage from './pages/gift-card/GiftCardPage'
import GiftCardOrderPage from './pages/gift-card/GiftCardOrderPage'
import WishCardPage from './pages/wish-card/WishCardPage'
import WishCardOrderPage from './pages/wish-card/WishCardOrderPage'
import FrameOrderPage from './pages/frame/FrameOrderPage'
import FrameDetailPage from './pages/frame/FrameDetailPage'
import PolaroidsPage from './pages/polaroids/PolaroidsPage'
import PolaroidsOrderPage from './pages/polaroids/PolaroidsOrderPage'
import PolaroidDetailPage from './pages/polaroids/PolaroidDetailPage'
import StickerPage from './pages/sticker/StickerPage'
import PhotoStripPage from './pages/photo-strip/PhotoStripPage'
import PhotoStripOrderPage from './pages/photo-strip/PhotoStripOrderPage'
import CartPage from './pages/cart/CartPage'
import AccountPage from './pages/account/AccountPage'
import TrackOrderPage from './pages/track-order/TrackOrderPage'
import AdvancePaymentPage from './pages/advance-payment/AdvancePaymentPage'
import ProductPage from './pages/products/ProductPage'
import NotFoundPage from './pages/not-found/NotFoundPage'
const AdminLayout = lazy(() => import('./admin/AdminLayout'))
const Dashboard = lazy(() => import('./admin/Dashboard'))
const ItemManager = lazy(() => import('./admin/ItemManager'))
const SettingsPage = lazy(() => import('./admin/SettingsPage'))
const OrdersPage = lazy(() => import('./admin/OrdersPage'))
const AdvancePaymentsPage = lazy(() => import('./admin/AdvancePaymentsPage'))
const AdvancePaymentSettingsPage = lazy(() => import('./admin/AdvancePaymentSettingsPage'))
const RevenuePage = lazy(() => import('./admin/RevenuePage'))
const OrderDetailPage = lazy(() => import('./admin/OrderDetailPage'))
import OrderDetailsPage from './pages/order-details/OrderDetailsPage'
import OrderPage from './pages/order/OrderPage'
const OrderSettingsPage = lazy(() => import('./admin/OrderSettingsPage'))
import { SECTIONS } from './admin/sections'
import { RequireCustomer } from './shared/ui/RouteGuards'
const DraftDetailPage = lazy(() => import('./admin/DraftDetailPage'))
import ManualOrderPage from './pages/manual-order/ManualOrderPage'
const AdminLoginPage = lazy(() => import('./admin/AdminLoginPage'))
const ManualOrderCatalogPage = lazy(() => import('./admin/ManualOrderCatalogPage'))
import SongBookPage from './pages/song-book/SongBookPage'
import SongBookDetailPage from './pages/song-book/SongBookDetailPage'
import SongBookOrderPage from './pages/song-book/SongBookOrderPage'
const FrameSettingsPage = lazy(() => import('./admin/FrameSettingsPage'))
const MiniMagazineSettingsPage = lazy(() => import('./admin/MiniMagazineSettingsPage'))
const GiftCardSettingsPage = lazy(() => import('./admin/GiftCardSettingsPage'))
const WishCardSettingsPage = lazy(() => import('./admin/WishCardSettingsPage'))
const PolaroidSettingsPage = lazy(() => import('./admin/PolaroidSettingsPage'))
const PhotoStripSettingsPage = lazy(() => import('./admin/PhotoStripSettingsPage'))
const AddOrderPage = lazy(() => import('./admin/AddOrderPage'))
const StickerSettingsPage = lazy(() => import('./admin/StickerSettingsPage'))
const ProductStockPage = lazy(() => import('./admin/ProductStockPage'))
const MixMagazinePage = lazy(() => import('./pages/mix-magazine/MixMagazinePage'))
import { AdminAuthProvider } from './admin/AdminAuthContext'
import { notifyVisitorRoute, startVisitorTracking } from './shared/services/visitorAnalytics'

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
        <Route path="mix-magazine" element={<MixMagazinePage />} />
        <Route path="admin/login" element={<AdminAuthProvider><AdminLoginPage /></AdminAuthProvider>} />
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="order-form" element={<ManualOrderPage />} />
          <Route path="custom-order" element={<CustomOrderRedirect />} />

          <Route path="magazines" element={<MagazinesPage />} />
          <Route path="magazines/:id" element={<MagazineDetailPage />} />
          <Route path="magazines/:id/order" element={<RequireCustomer><OrderPage /></RequireCustomer>} />
          <Route path="magazines/:id/details" element={<OrderDetailsPage />} />
          <Route path="song-book" element={<Navigate to="/song-books" replace />} />
          <Route path="song-books" element={<SongBookPage />} />
          <Route path="song-books/:id" element={<SongBookDetailPage />} />
          <Route path="song-books/:id/order" element={<RequireCustomer><SongBookOrderPage /></RequireCustomer>} />

          {/* One page per product, each in its own folder under src/pages (placeholders for now) */}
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

        <Route path="admin" element={<AdminAuthProvider><AdminLayout /></AdminAuthProvider>}>
          <Route index element={<Dashboard />} />
          {SECTIONS.map((s) => (
            <Route key={s.path} path={s.path} element={<ItemManager key={s.path} {...s} />} />
          ))}
          <Route path="orders" element={<OrdersPage />} />
          <Route path="dispatched-orders" element={<OrdersPage fixedView="dispatched" />} />
          <Route path="advance-payments" element={<AdvancePaymentsPage />} />
          <Route path="advance-payment-settings" element={<AdvancePaymentSettingsPage />} />
          <Route path="completed-orders" element={<OrdersPage fixedView="completed" />} />
          <Route path="revenue" element={<RevenuePage />} />
          <Route path="cancelled-orders" element={<OrdersPage fixedView="cancelled" />} />
          <Route path="orders/new" element={<AddOrderPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="drafts/:id" element={<DraftDetailPage />} />
          <Route path="order-settings" element={<OrderSettingsPage />} />
          <Route path="manual-order" element={<ManualOrderCatalogPage />} />
          <Route path="frame-settings" element={<FrameSettingsPage />} />
          <Route path="mini-magazine-settings" element={<MiniMagazineSettingsPage />} />
          <Route path="gift-card-settings" element={<GiftCardSettingsPage />} />
          <Route path="wish-card-settings" element={<WishCardSettingsPage />} />
          <Route path="polaroid-settings" element={<PolaroidSettingsPage />} />
          <Route path="photo-strip-designs" element={<PhotoStripSettingsPage />} />
          <Route path="sticker-settings" element={<StickerSettingsPage />} />
          <Route path="product-stock" element={<ProductStockPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Routes>
      </Suspense>
    </>
  )
}
