import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, LogOut, Menu, ShoppingCart, User, X } from 'lucide-react'
import Container from '../ui/Container'
import SmartImage from '../ui/SmartImage'
import useAsync from '../hooks/useAsync'
import { useCart } from '../context/CartContext'
import { useAuth } from '../context/AuthContext'
import { useSettings } from '../context/SettingsContext'
import { getNavLinks } from '../services/contentService'

const linkClass = ({ isActive }) =>
  `inline-flex whitespace-nowrap text-xs font-medium uppercase tracking-wide transition-[color,transform] duration-300 hover:-translate-y-0.5 hover:text-brand lg:text-sm ${isActive ? 'text-brand' : ''}`

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const { count } = useCart()
  const { user, signOut, configured } = useAuth()
  const { settings } = useSettings()
  const nav = useAsync(getNavLinks)
  const navItems = (() => {
    const list = [...(nav.data ?? [])]
    if (!list.length) return list
    if (!list.some((item) => item.to === '/track-order' || item.to === '/track')) {
      list.push({ id: 'track-order', label: 'Track Order', to: '/track-order' })
    }
    if (!list.some((item) => item.to === '/advance-payment' || item.to === '/submit-payment')) {
      list.push({ id: 'submit-payment', label: 'Submit Payment', to: '/advance-payment' })
    }
    return list
  })()
  const isManualOrderPage = location.pathname === '/order-form' || location.pathname === '/custom-order'

  // One Back button for every page, in the header next to Home. location.key is "default" when the page was opened directly.
  const showBack = location.pathname !== '/' && !isManualOrderPage
  const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate('/'))

  useEffect(() => setMenuOpen(false), [location.pathname])
  useEffect(() => {
    if (!menuOpen) return undefined
    const closeOnEscape = (event) => { if (event.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [menuOpen])

  return (
    <header className="relative z-50 border-b border-sand bg-white">
      <Container className="grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-3 sm:h-[120px]">
        {!isManualOrderPage && <nav className="hidden items-center gap-4 sm:flex lg:gap-6">
          {showBack && <button type="button" aria-label="Go back" onClick={goBack} className="inline-grid size-9 place-items-center rounded-full transition-[color,transform] duration-300 hover:-translate-x-0.5 hover:text-brand"><ArrowLeft size={18} /></button>}
          {navItems.map((l) => (
            <NavLink key={l.id} to={l.to} end className={linkClass}>
              {l.label}
            </NavLink>
          ))}
        </nav>}
        <Link
          to="/"
          aria-label={settings.name}
          className="absolute left-1/2 top-1/2 size-10 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-[#FFF0F0] transition-transform duration-300 hover:scale-110 sm:static sm:size-12 sm:translate-x-0 sm:translate-y-0 sm:justify-self-center motion-reduce:transform-none"
        >
          <SmartImage src={settings.logo} alt={settings.name} className="scale-125 rounded-full object-contain" />
        </Link>
        {!isManualOrderPage && <div className="col-start-3 flex items-center justify-end gap-4 sm:gap-5">
          <Link to="/cart" className="relative transition-transform duration-200 hover:scale-110" aria-label="Cart">
            <ShoppingCart size={20} />
            {count > 0 && (
              <span className="absolute -right-2 -top-2 grid size-4 place-items-center rounded-full bg-heart text-[10px] font-bold text-white">
                {count}
              </span>
            )}
          </Link>
          <Link to="/account" aria-label="Account" className="transition-transform duration-200 hover:scale-110">
            <User size={20} />
          </Link>
          {configured && user && <button onClick={signOut} className="hidden items-center gap-2 text-xs uppercase tracking-wide text-ink/70 sm:flex">
            <LogOut size={16} /> Logout
          </button>}
        </div>}
        {showBack && <button type="button" aria-label="Go back" onClick={goBack} className="absolute left-14 top-1/2 inline-grid size-10 -translate-y-1/2 place-items-center rounded-lg text-ink sm:hidden"><ArrowLeft size={20} /></button>}
        {!isManualOrderPage && <button type="button" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="mobile-site-navigation" onClick={() => setMenuOpen((open) => !open)} className="absolute left-4 top-1/2 inline-grid size-10 -translate-y-1/2 place-items-center rounded-lg text-ink sm:hidden">
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>}
      </Container>
      {!isManualOrderPage && menuOpen && <div id="mobile-site-navigation" className="absolute inset-x-0 top-full border-t border-sand bg-white px-4 py-3 shadow-lg sm:hidden">
        <nav aria-label="Main navigation" className="space-y-1">
          {navItems.map((link) => <NavLink key={link.id} to={link.to} end onClick={() => setMenuOpen(false)} className={({ isActive }) => `block rounded-lg px-3 py-2.5 text-sm font-medium uppercase tracking-wide ${isActive ? 'bg-cream text-brand' : 'text-ink hover:bg-cream'}`}>{link.label}</NavLink>)}
          <Link to="/account" onClick={() => setMenuOpen(false)} className="block rounded-lg px-3 py-2.5 text-sm font-medium text-ink hover:bg-cream">My account</Link>
          {configured && user && <button type="button" onClick={() => { setMenuOpen(false); signOut() }} className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium text-ink hover:bg-cream">Logout</button>}
        </nav>
      </div>}
    </header>
  )
}
