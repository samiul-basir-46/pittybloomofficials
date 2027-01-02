import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useMatch } from 'react-router-dom'
import { Banknote, BookOpen, Check, CircleCheck, Gift, CircleX, ClipboardList, ExternalLink, Image as ImageIcon, Layers, LayoutDashboard, LogOut, Menu, PackagePlus, PackageX, Settings, SlidersHorizontal, Truck, Upload, Wallet, X } from 'lucide-react'
import { SECTIONS } from './sections'
import { dismissBookUpload, getBookUploads, subscribeBookUploads } from '../shared/services/bookUploadQueue'
import { advancePaymentsApi } from '../shared/services/advancePaymentService'
import { getProductStock, ordersApi } from '../shared/services/contentService'
import { PAYMENT_STATUS } from '../shared/utils/advancePayment'
import { countStockOutProducts } from '../shared/utils/productStock'
import { useAdminAuth } from './AdminAuthContext'
import './admin.css'

const NAV_GROUPS = [
  { links: [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
    { to: '/admin/dispatched-orders', label: 'Dispatched orders', icon: Truck },
    { to: '/admin/advance-payments', label: 'Advance Payments', icon: Wallet },
    { to: '/admin/manual-order', label: 'Manual order', icon: PackagePlus },
    { to: '/admin/completed-orders', label: 'Completed orders', icon: CircleCheck },
    { to: '/admin/revenue', label: 'Revenue', icon: Banknote },
    { to: '/admin/cancelled-orders', label: 'Cancelled orders', icon: CircleX },
  ] },
  { title: 'Catalog', links: [
    { to: '/admin/product-stock', label: 'Product Stock', icon: PackageX },
    ...SECTIONS.filter((s) => ['best-selling', 'more-products', 'magazines', 'magazine-filters', 'song-books', 'addons'].includes(s.path)).map((s) => ({ to: `/admin/${s.path}`, label: s.title, icon: s.icon })),
    { to: '/admin/magazine-templates', label: 'Magazine templates', icon: Layers },
    { to: '/admin/sticker-settings', label: 'Sticker', icon: PackagePlus, iconSrc: '/images/sticker.png' },
    { to: '/admin/frame-settings', label: 'Frame settings', icon: ImageIcon },
    { to: '/admin/polaroid-settings', label: 'Polaroid settings', icon: ImageIcon, iconSrc: '/images/polaroid.png' },
    { to: '/admin/photo-strip-designs', label: 'Photo Strip', icon: ImageIcon, iconSrc: '/images/film-strip.png' },
    { to: '/admin/mini-magazine-settings', label: 'Mini pocket magazines', icon: BookOpen },
    { to: '/admin/gift-card-settings', label: 'Gift Card', icon: Gift },
    { to: '/admin/wish-card-settings', label: 'Wish Card', icon: Gift },
  ] },
  { title: 'Store setup', links: [
    { to: '/admin/order-settings', label: 'Order Settings', icon: SlidersHorizontal },
    { to: '/admin/advance-payment-settings', label: 'Advance Payment Settings', icon: Wallet },
    ...SECTIONS.filter((s) => ['sizes', 'occasions'].includes(s.path)).map((s) => ({ to: `/admin/${s.path}`, label: s.title, icon: s.icon })),
  ] },
  { title: 'Content', links: [
    ...SECTIONS.filter((s) => ['faq', 'policies', 'menu'].includes(s.path)).map((s) => ({ to: `/admin/${s.path}`, label: s.title, icon: s.icon })),
    { to: '/admin/settings', label: 'Site Settings', icon: Settings },
  ] },
]

const linkClass = (pillReady) => ({ isActive }) =>
  `relative z-10 flex items-center gap-3 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-medium transition-colors duration-200 ${
    isActive
      ? `${pillReady ? 'bg-transparent' : 'bg-brand shadow-[0_6px_16px_rgba(81,46,48,0.22)]'} text-white`
      : 'text-ink/80 hover:bg-sand/70 hover:text-ink'
  }`

function UploadActivity() {
  const jobs = useSyncExternalStore(subscribeBookUploads, getBookUploads, getBookUploads)
  const visible = jobs.filter((job) => job.status === 'uploading' || job.status === 'error' || job.status === 'complete').slice(0, 3)
  if (!visible.length) return null
  return (
    <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-[80] w-[min(24rem,calc(100vw-2rem))] space-y-2">
      {visible.map((job) => {
        const percent = job.total ? Math.round((job.done / job.total) * 100) : 0
        return (
          <div key={job.id} className="rounded-xl border border-sand bg-white p-3 shadow-xl">
            <div className="flex items-start gap-2">
              {job.status === 'complete' ? <Check size={17} className="mt-0.5 text-green-600" /> : <Upload size={17} className="mt-0.5 text-brand" />}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{job.name}</p>
                <p className={`text-xs ${job.status === 'error' ? 'text-red-600' : 'text-ink/60'}`}>
                  {job.status === 'uploading' ? `${job.phase}${job.total ? ` · ${percent}%` : '…'}` : job.status === 'complete' ? 'Upload complete. Save the item to keep this preview.' : job.error}
                </p>
              </div>
              {job.status !== 'uploading' && (
                <button type="button" aria-label="Dismiss upload status" onClick={() => dismissBookUpload(job.id)} className="rounded p-1 text-ink/50 hover:bg-sand">
                  <X size={15} />
                </button>
              )}
            </div>
            {job.status === 'uploading' && <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sand"><div className="h-full bg-brand transition-[width]" style={{ width: `${percent}%` }} /></div>}
          </div>
        )
      })}
    </div>
  )
}

export default function AdminLayout() {
  // An order's own page or magazine template library has room for wider columns
  const wideOrder = useMatch('/admin/orders/:id')
  const wideTemplates = useMatch('/admin/magazine-templates')
  const wide = Boolean(wideOrder || wideTemplates)
  const dashboard = useMatch({ path: '/admin', end: true })
  const ordersList = useMatch({ path: '/admin/orders', end: true })
  const dispatchedOrdersList = useMatch('/admin/dispatched-orders')
  const advancePaymentsList = useMatch('/admin/advance-payments')
  const completedOrdersList = useMatch('/admin/completed-orders')
  const cancelledOrdersList = useMatch('/admin/cancelled-orders')
  const wideList = ordersList || dispatchedOrdersList || advancePaymentsList || completedOrdersList || cancelledOrdersList
  const [menuOpen, setMenuOpen] = useState(false)
  const [pendingPayments, setPendingPayments] = useState(0)
  const [dispatchedCount, setDispatchedCount] = useState(0)
  const [stockOutCount, setStockOutCount] = useState(0)
  const navRef = useRef(null)
  const hasMeasuredPillRef = useRef(false)
  const [navPill, setNavPill] = useState({ top: 0, height: 0, visible: false, animate: false })
  const location = useLocation()
  const { user, loading, configured, isAdmin, signOut } = useAdminAuth()

  useLayoutEffect(() => {
    const measure = (allowAnimate) => {
      const nav = navRef.current
      if (!nav) return
      const active = nav.querySelector('a[aria-current="page"]')
      if (!active) {
        setNavPill((prev) => (prev.visible ? { ...prev, visible: false } : prev))
        return
      }
      const navRect = nav.getBoundingClientRect()
      const activeRect = active.getBoundingClientRect()
      if (activeRect.height <= 0) return
      const nextTop = activeRect.top - navRect.top
      const nextHeight = activeRect.height
      const shouldAnimate = allowAnimate && hasMeasuredPillRef.current
      hasMeasuredPillRef.current = true
      setNavPill({ top: nextTop, height: nextHeight, visible: true, animate: shouldAnimate })
    }

    measure(true)
    const onResize = () => measure(false)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [location.pathname, menuOpen, pendingPayments, dispatchedCount, stockOutCount])

  useEffect(() => {
    if (!user || !isAdmin || typeof getProductStock !== 'function') return undefined
    let active = true
    const loadStock = () => {
      Promise.resolve(getProductStock())
        .then((next) => { if (active) setStockOutCount(countStockOutProducts(next)) })
        .catch(() => {})
    }
    loadStock()
    const onStockUpdated = (event) => {
      if (event?.detail) setStockOutCount(countStockOutProducts(event.detail))
      else loadStock()
    }
    window.addEventListener('pb:stock-updated', onStockUpdated)
    return () => { active = false; window.removeEventListener('pb:stock-updated', onStockUpdated) }
  }, [user, isAdmin])

  useEffect(() => {
    if (!user || !isAdmin) return undefined
    return advancePaymentsApi.watchAll(
      (list) => setPendingPayments(list.filter((item) => item.status === PAYMENT_STATUS.PENDING).length),
      () => {},
    )
  }, [user, isAdmin])

  useEffect(() => {
    if (!user || !isAdmin) return undefined
    return ordersApi.watchAdmin?.(
      (list) => setDispatchedCount(list.filter((item) => item.status === 'Shipped').length),
      () => {},
    )
  }, [user, isAdmin])

  useEffect(() => setMenuOpen(false), [location.pathname])
  useEffect(() => {
    if (!menuOpen) return undefined
    const closeOnEscape = (event) => { if (event.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [menuOpen])

  if (loading) return <div className="grid min-h-screen place-items-center text-sm text-ink/60">Checking admin access…</div>
  if (!configured) return <div className="grid min-h-screen place-items-center p-6 text-center text-sm text-red-700">Admin sign-in is unavailable because Firebase is not configured.</div>
  if (!user || !isAdmin) return <Navigate to={`/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />

  return (
    <div className="min-h-dvh bg-cream md:flex">
      <header className="sticky top-0 z-30 flex items-center justify-start gap-3 border-b border-sand bg-white px-4 py-3 md:hidden">
        <button type="button" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="admin-navigation" onClick={() => setMenuOpen(!menuOpen)} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-sand text-brand transition hover:bg-sand/60">
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
        <div>
          <p className="font-serif text-xl font-bold leading-tight">Admin</p>
          <p className="text-xs text-ink/55">Manage your site content</p>
        </div>
      </header>

      {menuOpen && <button type="button" aria-label="Close navigation menu" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-40 bg-ink/35 md:hidden" />}
      <aside id="admin-navigation" className={`fixed inset-y-0 left-0 z-50 flex w-[min(19rem,88vw)] flex-col overflow-y-auto overscroll-contain border-r border-sand bg-white shadow-2xl transition-transform duration-200 md:sticky md:top-0 md:z-auto md:h-dvh md:w-64 md:shrink-0 md:translate-x-0 md:border-r md:shadow-none ${menuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        <div className="p-5 md:px-6 md:pb-5 md:pt-7">
          <div className="flex items-start justify-between">
            <div>
              <p className="font-serif text-2xl font-bold">Admin</p>
              <p className="text-xs text-ink/55">Manage your site content</p>
            </div>
            <button type="button" aria-label="Close navigation menu" onClick={() => setMenuOpen(false)} className="-mr-2 -mt-1 inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-ink/60 hover:bg-sand md:hidden"><X size={19} /></button>
          </div>
          <div className="mt-4">
          <Link
            to="/"
            className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-sand px-3.5 text-sm font-medium text-brand transition hover:bg-sand/60 md:w-auto"
          >
            <ExternalLink size={15} /> View site
          </Link>
          </div>
        </div>
        <nav ref={navRef} className="relative flex-1 px-3 pb-5 md:px-3 md:pb-6" aria-label="Admin navigation">
          <div
            aria-hidden="true"
            className="admin-nav-pill pointer-events-none absolute left-3 right-3 top-0 z-0 rounded-xl bg-brand shadow-[0_6px_18px_rgba(81,46,48,0.26)]"
            style={{
              transform: `translate3d(0, ${navPill.top}px, 0)`,
              height: navPill.height,
              opacity: navPill.visible ? 1 : 0,
              transition: navPill.animate
                ? 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), height 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease'
                : 'none',
            }}
          />
          {NAV_GROUPS.map((group, index) => (
            <div key={group.title ?? 'primary'} className={index ? 'mt-5' : ''}>
              {group.title && <p className="relative z-10 mb-2 px-3 text-xs font-medium tracking-wide text-ink/55">{group.title}</p>}
              <div className="space-y-1">
                {group.links.map(({ to, label, icon: Icon, iconSrc, end }) => (
                  <NavLink key={to} to={to} end={end} className={linkClass(navPill.visible)}>
                    {({ isActive }) => <>
                      {iconSrc
                        ? <img src={iconSrc} alt="" aria-hidden="true" className={`size-[17px] shrink-0 object-contain transition-all duration-200 ${isActive ? 'scale-105 brightness-0 invert' : ''}`} />
                        : <Icon size={17} strokeWidth={1.8} className={`shrink-0 transition-transform duration-200 ${isActive ? 'scale-105' : ''}`} />}
                      <span className="flex-1">{label}</span>
                      {to === '/admin/dispatched-orders' && dispatchedCount > 0 && (
                        <span className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums transition-colors duration-200 ${isActive ? 'bg-white text-brand' : 'bg-[#E1E8EE] text-[#33495C]'}`}>
                          {dispatchedCount}
                        </span>
                      )}
                      {to === '/admin/advance-payments' && pendingPayments > 0 && (
                        <span className={`inline-flex min-w-5 items-center justify-center gap-1 rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums transition-colors duration-200 ${isActive ? 'bg-white text-brand' : 'bg-brand text-white'}`}>
                          {!isActive && <span className="size-1.5 rounded-full bg-amber-300 animate-pulse" aria-hidden="true" />}
                          {pendingPayments}
                        </span>
                      )}
                      {to === '/admin/product-stock' && stockOutCount > 0 && (
                        <span className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums transition-colors duration-200 ${isActive ? 'bg-white text-red-700' : 'bg-red-100 text-red-700'}`}>
                          {stockOutCount}
                        </span>
                      )}
                    </>}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="border-t border-sand p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="mb-2 truncate px-3 text-xs text-ink/55" title={user.email}>{user.email}</div>
          <button type="button" onClick={() => signOut()} className="flex min-h-10 w-full items-center gap-3 rounded-xl px-4 text-sm font-medium text-ink/80 transition hover:bg-sand/70 hover:text-ink">
            <LogOut size={17} strokeWidth={1.8} /> Sign out
          </button>
        </div>
      </aside>
      <main className={`min-w-0 flex-1 p-4 sm:p-8 ${ordersList || dispatchedOrdersList ? 'lg:px-6 lg:py-8' : 'lg:p-10'}`}>
        <div key={location.pathname} className={`admin-page-enter mx-auto ${wide ? 'max-w-6xl' : wideList || dashboard ? 'max-w-none' : 'max-w-4xl'}`}>
          <Outlet />
        </div>
      </main>
      <UploadActivity />
    </div>
  )
}
