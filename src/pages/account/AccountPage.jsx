import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { LocateFixed, LogIn, LogOut, Save, ShoppingBag, X } from 'lucide-react'
import { useAuth } from '../../shared/context/AuthContext'
import { isIOSInAppBrowser } from '../../shared/services/firebaseClient'
import { useSettings } from '../../shared/context/SettingsContext'
import { customerProfileApi, ordersApi } from '../../shared/services/contentService'
import { whatsappNumber } from '../../shared/utils/social'
import useAsync from '../../shared/hooks/useAsync'
import OrderTrackingView, { OrderStatusBadge as OrderStatus, TrackingCard as Card, trackingDateText as dateText } from '../../shared/ui/OrderTrackingView'
import { paymentSummaryFor } from '../../shared/utils/advancePayment'
import { itemDisplayQty } from '../../shared/utils/orders'

const initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'A'
const GEOCODER_URL = import.meta.env.VITE_REVERSE_GEOCODER_URL || 'https://nominatim.openstreetmap.org/reverse'

function OrderListItem({ order, selected, onClick }) {
  const itemText = (order.items || []).map((item) => { const qty = itemDisplayQty(item); return `${item.name}${qty > 1 ? ` × ${qty}` : ''}` }).join(', ')
  const payment = paymentSummaryFor(order)
  const showPayTag = payment.requiredAdvance > 0 || Boolean(order.latestPayment) || payment.verifiedAdvance > 0
  return <button type="button" onClick={onClick} aria-current={selected ? 'true' : undefined} className={`mb-2 flex min-h-12 w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-colors ${selected ? 'border-[#532F30] bg-[#F6EFEE] shadow-[inset_0_0_0_1px_#532F30]' : 'border-[#E6E2D8] bg-[#FFFEFB] hover:bg-[#F7F5F0]'}`}>
    <div className="min-w-0 flex-1">
      <div className="truncate text-sm font-medium">#{order.id}</div>
      <div className="truncate text-xs text-[#6B665C]">{itemText || 'Order'} · {dateText(order.createdAt, { day: '2-digit', month: 'short' })}</div>
      {showPayTag && <span className={`mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${payment.meta.pill}`}>Advance: {payment.meta.label}</span>}
    </div>
    <OrderStatus status={order.status} />
  </button>
}

function GoogleAvatar({ user, name, size = 'size-10' }) {
  const photos = [...new Set([user?.photoURL, user?.providerData?.find((provider) => provider.providerId === 'google.com')?.photoURL].filter(Boolean))]
  const [photoIndex, setPhotoIndex] = useState(0)
  useEffect(() => setPhotoIndex(0), [user?.uid, photos.join('|')])
  if (!photos[photoIndex]) return <span className={`grid ${size} shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#8A5A5B] to-[#532F30] font-serif text-sm text-white`}>{initials(name)}</span>
  return <img src={photos[photoIndex]} alt={`${name} Google profile`} referrerPolicy="no-referrer" onError={() => setPhotoIndex((current) => current + 1)} className={`${size} shrink-0 rounded-full border border-[#E6E2D8] bg-[#F4F1EA] object-cover`} />
}

function OrderTracking({ order, helpUrl }) {
  if (!order) return <Card className="grid min-h-72 place-items-center text-center"><div><ShoppingBag className="mx-auto mb-3 text-[#9A8870]" size={28} /><h2 className="font-serif text-2xl">Your orders will appear here</h2><p className="mt-2 max-w-sm text-sm text-[#6B665C]">Once you place an order, you can follow its progress and delivery details from this page.</p><Link to="/magazines" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#532F30] px-5 text-sm font-medium text-white hover:bg-[#432526]">Explore the store</Link></div></Card>
  return <OrderTrackingView order={order} helpUrl={helpUrl} breadcrumbLabel="My orders" />
}

export default function AccountPage() {
  const { user, loading, configured, signInWithGoogle, signOut } = useAuth()
  const { settings: site } = useSettings()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const [editingProfile, setEditingProfile] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [locating, setLocating] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileNotice, setProfileNotice] = useState('')
  const [savedProfile, setSavedProfile] = useState(null)
  const [liveOrders, setLiveOrders] = useState(null)
  const [liveSelectedOrder, setLiveSelectedOrder] = useState(null)
  const [profileForm, setProfileForm] = useState({ name: '', phone: '', instagram: '', address: '', city: '' })
  const next = params.get('next')
  const ordersQuery = useAsync(() => user ? ordersApi.listMine() : Promise.resolve([]), [user?.uid])
  const profileQuery = useAsync(() => customerProfileApi.get(user?.uid), [user?.uid])
  useEffect(() => {
    if (!user) {
      setLiveOrders(null)
      return undefined
    }
    setLiveOrders(null)
    return ordersApi.watch?.(
      (nextOrders) => setLiveOrders(nextOrders),
      (watchError) => console.error('Live customer order updates failed:', watchError),
    )
  }, [user?.uid])
  const orders = liveOrders ?? ordersQuery.data ?? []
  const selectedOrder = useMemo(() => orders.find((order) => order.id === params.get('order')) || orders[0] || null, [orders, params])
  useEffect(() => {
    if (!user || !selectedOrder?.id) {
      setLiveSelectedOrder(null)
      return undefined
    }
    setLiveSelectedOrder(null)
    return ordersApi.watchOne?.(
      selectedOrder.id,
      (updatedOrder) => setLiveSelectedOrder(updatedOrder),
      (watchError) => console.error(`Live updates failed for order ${selectedOrder.id}:`, watchError),
    )
  }, [user?.uid, selectedOrder?.id])
  const trackingOrder = liveSelectedOrder?.id === selectedOrder?.id ? liveSelectedOrder : selectedOrder
  const customer = trackingOrder?.customer || {}
  const displayName = user?.displayName || customer.name || user?.email || 'Your account'
  const supportNumber = whatsappNumber(site.whatsapp)
  const supportUrl = supportNumber ? `https://wa.me/${supportNumber}` : `mailto:${site.email}`
  const profile = savedProfile || (profileQuery.data && Object.keys(profileQuery.data).length ? profileQuery.data : {
    name: customer.name || user?.displayName || '', phone: customer.phone || '', instagram: customer.instagram || '',
    address: customer.address || '', city: selectedOrder?.deliveryInfo?.city || '',
  })

  useEffect(() => {
    setSavedProfile(null)
  }, [user?.uid])
  useEffect(() => {
    if (user && next) navigate(next.startsWith('/') && !next.startsWith('//') ? next : '/cart', { replace: true })
  }, [user, next, navigate])
  useEffect(() => {
    if (selectedOrder && params.get('order') !== selectedOrder.id) {
      const nextParams = new URLSearchParams(params)
      nextParams.set('order', selectedOrder.id)
      setParams(nextParams, { replace: true })
    }
  }, [selectedOrder, params, setParams])

  const login = async () => {
    setError(''); setBusy(true)
    try { await signInWithGoogle() }
    catch (e) {
      const code = e?.code || ''
      const msg = String(e?.message || '')
      if (code === 'auth/popup-closed-by-user') setError('Sign-in was cancelled.')
      else if (code === 'auth/popup-blocked' || /disallowed_useragent/i.test(msg)) {
        setError('Google sign-in is blocked inside this app browser. Open this page in Safari, or place a guest order without signing in.')
      } else {
        setError(msg || 'Google sign-in failed. Please try again.')
      }
    }
    finally { setBusy(false) }
  }
  const selectOrder = (order) => {
    const nextParams = new URLSearchParams(params)
    nextParams.set('order', order.id)
    setParams(nextParams)
  }
  const openProfileEditor = () => {
    setProfileError('')
    setProfileNotice('')
    setProfileForm({
      name: profile.name || user?.displayName || '', phone: profile.phone || '', instagram: profile.instagram || '',
      address: profile.address || '', city: profile.city || '',
    })
    setEditingProfile(true)
  }
  const setProfileField = (key) => (event) => setProfileForm((current) => ({ ...current, [key]: event.target.value }))
  const useCurrentLocation = () => {
    setProfileError('')
    if (!navigator.geolocation) { setProfileError('This browser does not support location access.'); return }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        const url = new URL(GEOCODER_URL)
        url.searchParams.set('format', 'jsonv2')
        url.searchParams.set('addressdetails', '1')
        url.searchParams.set('zoom', '18')
        url.searchParams.set('lat', String(coords.latitude))
        url.searchParams.set('lon', String(coords.longitude))
        const response = await fetch(url, { headers: { 'Accept-Language': 'en' } })
        if (!response.ok) throw new Error('Could not look up an address for this location.')
        const result = await response.json()
        const parts = result.address || {}
        const street = [parts.house_number, parts.road].filter(Boolean).join(' ')
        const area = parts.neighbourhood || parts.suburb || parts.quarter || parts.city_district || ''
        const address = [street, area].filter(Boolean).join(', ') || result.display_name || `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`
        const city = parts.city || parts.town || parts.village || parts.municipality || parts.county || parts.state || ''
        setProfileForm((current) => ({ ...current, address, city: city || current.city }))
        setProfileNotice('Location found. Please check the address before saving.')
      } catch (error) {
        setProfileError(error.message || 'Could not find an address for this location. Enter it manually.')
      } finally { setLocating(false) }
    }, (error) => {
      setLocating(false)
      setProfileError(error.code === error.PERMISSION_DENIED ? 'Location access was denied. Allow location permission in your browser, or enter the address manually.' : 'Could not get your location. Check your browser permission and try again.')
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 })
  }
  const saveProfile = async (event) => {
    event.preventDefault()
    setSavingProfile(true); setProfileError(''); setProfileNotice('')
    try {
      const result = await customerProfileApi.save(profileForm)
      setSavedProfile(result)
      setEditingProfile(false)
      profileQuery.reload()
    } catch (error) {
      setProfileError(error?.code === 'permission-denied'
        ? 'Profile saving was denied. Deploy the updated Firestore rules, then try again.'
        : error.message || 'Could not save your details. Please try again.')
    } finally { setSavingProfile(false) }
  }

  return <div className="min-h-[calc(100dvh-64px)] bg-[#F7F5F0] text-[#2A2824]" style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
    <div className="border-b border-[#E6E2D8] bg-[#FDFCF9] px-4 sm:px-6"><div className="mx-auto flex min-h-[60px] max-w-[1200px] items-center justify-between gap-4 sm:min-h-[68px]"><Link to="/" className="font-serif text-[22px] font-semibold">Your Store</Link><div className="flex items-center gap-3 sm:gap-4"><span className="text-xs text-[#6B665C] sm:text-sm">{user ? 'Orders' : 'Account'}</span>{user && <GoogleAvatar user={user} name={displayName} />}</div></div></div>
    <main className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6 sm:py-9">
      {!configured ? <div className="mx-auto max-w-lg rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9] p-6 sm:p-8"><h1 className="font-serif text-3xl">Your account</h1><p className="mt-3 text-sm leading-6 text-[#6B665C]">Firebase is not configured yet. Add the Firebase web app values to <code>.env</code> after setup.</p></div>
        : loading ? <p className="py-24 text-center text-sm text-[#6B665C]">Checking account…</p>
          : !user ? <section className="mx-auto max-w-lg rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9] p-6 sm:p-8"><h1 className="font-serif text-3xl">Welcome back</h1><p className="mt-3 text-sm leading-6 text-[#6B665C]">Sign in with Google to view your orders, track deliveries, save magazine drafts and submit orders across your devices.</p>{isIOSInAppBrowser && <div className="mt-4 rounded-xl border border-[#E7C992] bg-[#FFF8EB] p-3.5 text-xs leading-5 text-[#6B4A14]"><p className="font-semibold">Opening from Instagram or Facebook on iPhone?</p><p className="mt-1">Google sign-in works best in Safari. Tap the menu icon (•••) and choose <strong>Open in Safari</strong>, or order right away without logging in.</p><Link to="/order-form" className="mt-2 inline-flex font-semibold text-[#532F30] underline">Place a guest order without login →</Link></div>}<button className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#532F30] px-5 text-sm font-medium text-white hover:bg-[#432526] disabled:opacity-50" onClick={login} disabled={busy}><LogIn size={17} />{busy ? 'Opening Google sign-in…' : 'Continue with Google'}</button>{error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}<div className="mt-5 space-y-2 border-t border-dashed border-[#E0DBCE] pt-4 text-center text-sm text-[#6B665C]"><div>Want to order without signing in? <Link to="/order-form" className="font-medium text-[#532F30] underline">Order as a guest</Link></div><div>Ordered as a guest? <Link to="/track-order" className="font-medium text-[#532F30] underline">Track your order with Order ID</Link></div></div></section>
            : <div className="grid items-start gap-5 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-6">
              <aside className="flex flex-col gap-5">
                <Card><div className="flex items-center gap-4"><GoogleAvatar user={user} name={displayName} size="size-14" /><div className="min-w-0"><div className="truncate font-serif text-[22px] leading-tight">{displayName}</div><div className="mt-1 truncate text-xs text-[#6B665C]">{user.email}</div></div></div><div className="my-4 border-t border-dashed border-[#E0DBCE]"/><div className="mb-2 flex items-center justify-between"><h2 className="text-xs font-semibold uppercase tracking-[.08em] text-[#6B665C]">Saved details</h2><button type="button" onClick={openProfileEditor} className="text-sm font-medium text-[#532F30] hover:underline">Edit</button></div><div className="text-xs text-[#6B665C]">WhatsApp</div><div className="text-sm font-medium">{profile.phone || 'Not added yet'}</div><div className="mt-2.5 text-xs text-[#6B665C]">Instagram</div><div className="text-sm font-medium">{profile.instagram ? `@${profile.instagram.replace(/^@/, '')}` : 'Not added yet'}</div><div className="mt-2.5 text-xs text-[#6B665C]">Default address</div><div className="text-sm font-medium">{[profile.address, profile.city].filter(Boolean).join(', ') || 'Not added yet'}</div><button type="button" onClick={() => signOut()} className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#D9D4C7] bg-[#FDFCF9] text-sm font-medium hover:bg-[#F1EEE6]"><LogOut size={16} /> Sign out</button></Card>
                <Card><div className="mb-3 flex items-center justify-between"><h2 className="text-xs font-semibold uppercase tracking-[.08em] text-[#6B665C]">My orders</h2><span className="text-xs text-[#6B665C]">{orders.length} total</span></div>{ordersQuery.loading && !ordersQuery.data ? <p className="py-5 text-center text-sm text-[#6B665C]">Loading orders…</p> : ordersQuery.error ? <div className="rounded-xl bg-[#FCF1EF] p-3 text-sm text-[#8F3A31]">Your orders could not be loaded. Please refresh and try again.</div> : orders.length ? <>{(showAll ? orders : orders.slice(0, 4)).map((order) => <OrderListItem key={order.id} order={order} selected={selectedOrder?.id === order.id} onClick={() => selectOrder(order)} />)}{orders.length > 4 && <button type="button" onClick={() => setShowAll((shown) => !shown)} className="mt-1 min-h-11 w-full text-center text-sm font-medium text-[#532F30]">{showAll ? 'Show fewer orders' : 'View all orders'}</button>}</> : <p className="py-3 text-sm leading-6 text-[#6B665C]">You have not placed an order yet.</p>}</Card>
              </aside>
              <OrderTracking order={trackingOrder} helpUrl={supportUrl} />
            </div>}
    </main>
    {editingProfile && <div className="fixed inset-0 z-[100] grid cursor-pointer place-items-center overflow-y-auto overscroll-contain bg-black/45 p-3 sm:p-6" role="presentation" onClick={(event) => { if (event.target === event.currentTarget && !savingProfile) setEditingProfile(false) }}>
      <section role="dialog" aria-modal="true" aria-labelledby="profile-dialog-title" className="my-auto max-h-[min(92dvh,900px)] w-full max-w-2xl cursor-default overflow-y-auto overscroll-contain rounded-2xl border border-[#E6E2D8] bg-[#FDFCF9] p-5 shadow-2xl sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-4"><div><h2 id="profile-dialog-title" className="font-serif text-2xl sm:text-3xl">Edit saved details</h2><p className="mt-1 text-sm text-[#6B665C]">These details will be filled into your next order automatically.</p></div><button type="button" aria-label="Close" onClick={() => setEditingProfile(false)} disabled={savingProfile} className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#E6E2D8] hover:bg-[#F1EEE6]"><X size={18} /></button></div>
        <form onSubmit={saveProfile} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">{[['name','Your name'],['phone','WhatsApp number'],['instagram','Instagram username'],['city','City / District']].map(([key,label]) => <label key={key} className="block text-sm font-medium">{label}<input value={profileForm[key]} onChange={setProfileField(key)} autoComplete={key === 'phone' ? 'tel' : key === 'name' ? 'name' : 'off'} className="mt-1.5 min-h-11 w-full rounded-xl border border-[#D9D4C7] bg-white px-3.5 text-base font-normal outline-none focus:border-[#9A8870] focus:ring-2 focus:ring-[#9A8870]/15 sm:text-sm" /></label>)}</div>
          <label className="block text-sm font-medium">Default street address<textarea value={profileForm.address} onChange={setProfileField('address')} rows={3} autoComplete="street-address" className="mt-1.5 w-full rounded-xl border border-[#D9D4C7] bg-white px-3.5 py-3 text-base font-normal outline-none focus:border-[#9A8870] focus:ring-2 focus:ring-[#9A8870]/15 sm:text-sm" /></label>
          <div className="rounded-xl border border-[#E6E2D8] bg-[#F4F1EA] p-3.5"><button type="button" onClick={useCurrentLocation} disabled={locating || savingProfile} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#D9D4C7] bg-[#FDFCF9] px-3.5 text-sm font-medium hover:bg-white disabled:opacity-60"><LocateFixed size={16} />{locating ? 'Finding your location…' : 'Use my current location'}</button><p className="mt-2 text-xs leading-5 text-[#6B665C]">Your browser will ask permission. If allowed, your coordinates are sent to OpenStreetMap to find a nearby address. Check it before saving; location lookup may not identify your exact flat or house. © OpenStreetMap contributors.</p></div>
          {profileNotice && <p role="status" className="rounded-xl bg-green-50 px-3.5 py-2.5 text-sm text-green-800">{profileNotice}</p>}{profileError && <p role="alert" className="rounded-xl bg-[#FCF1EF] px-3.5 py-2.5 text-sm text-[#8F3A31]">{profileError}</p>}
          <div className="flex justify-end gap-2 border-t border-[#E6E2D8] pt-4"><button type="button" onClick={() => setEditingProfile(false)} disabled={savingProfile} className="min-h-11 rounded-xl border border-[#D9D4C7] px-4 text-sm font-medium hover:bg-[#F1EEE6]">Cancel</button><button type="submit" disabled={savingProfile} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#532F30] px-5 text-sm font-semibold text-white hover:bg-[#432526] disabled:opacity-60"><Save size={16} />{savingProfile ? 'Saving…' : 'Save details'}</button></div>
        </form>
      </section>
    </div>}
  </div>
}
