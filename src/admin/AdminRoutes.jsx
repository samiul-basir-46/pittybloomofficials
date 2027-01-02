import { lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import { AdminAuthProvider } from './AdminAuthContext'
import { SECTIONS } from './sections'

const AdminLayout = lazy(() => import('./AdminLayout'))
const AdminLoginPage = lazy(() => import('./AdminLoginPage'))
const Dashboard = lazy(() => import('./Dashboard'))
const ItemManager = lazy(() => import('./ItemManager'))
const SettingsPage = lazy(() => import('./SettingsPage'))
const OrdersPage = lazy(() => import('./OrdersPage'))
const AddOrderPage = lazy(() => import('./AddOrderPage'))
const OrderDetailPage = lazy(() => import('./OrderDetailPage'))
const DraftDetailPage = lazy(() => import('./DraftDetailPage'))
const AdvancePaymentsPage = lazy(() => import('./AdvancePaymentsPage'))
const AdvancePaymentSettingsPage = lazy(() => import('./AdvancePaymentSettingsPage'))
const RevenuePage = lazy(() => import('./RevenuePage'))
const OrderSettingsPage = lazy(() => import('./OrderSettingsPage'))
const ManualOrderCatalogPage = lazy(() => import('./ManualOrderCatalogPage'))
const FrameSettingsPage = lazy(() => import('./FrameSettingsPage'))
const MiniMagazineSettingsPage = lazy(() => import('./MiniMagazineSettingsPage'))
const GiftCardSettingsPage = lazy(() => import('./GiftCardSettingsPage'))
const WishCardSettingsPage = lazy(() => import('./WishCardSettingsPage'))
const PolaroidSettingsPage = lazy(() => import('./PolaroidSettingsPage'))
const PhotoStripSettingsPage = lazy(() => import('./PhotoStripSettingsPage'))
const StickerSettingsPage = lazy(() => import('./StickerSettingsPage'))
const ProductStockPage = lazy(() => import('./ProductStockPage'))
const MagazineTemplatesPage = lazy(() => import('./MagazineTemplatesPage'))

export default function AdminRoutes() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="login" element={<AdminLoginPage />} />
        <Route element={<AdminLayout />}>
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
          <Route path="magazine-templates" element={<MagazineTemplatesPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </AdminAuthProvider>
  )
}
