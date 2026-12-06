import './Navbar.css'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useEffect, useRef, useState } from 'react'
import { useWishlist } from '../context/wishlistContext'
import { API_BASE_URL } from '../config'

function Logo({ onClick }) {
  return (
    <Link className="logo" to="/" onClick={onClick} aria-label="PocketPhone home">
      <span className="logo-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
          <path d="M11 18.5h2" />
        </svg>
      </span>
      <span className="logo-text">Pocket<b>Phone</b></span>
    </Link>
  )
}

function Navbar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [scrolled, setScrolled] = useState(false)
  const [, forceRender] = useState(0)
  const menuButtonRef = useRef(null)
  const { ids: savedIds, refreshSession } = useWishlist()
  const userRef = useRef(null)
  // Offers waiting for this user to answer, or accepted and ready to buy.
  const [offerCount, setOfferCount] = useState(0)

  // Login status and cart count are read on every render; the navbar re-renders on route change.
  const token = localStorage.getItem('authToken')
  const storedUser = localStorage.getItem('user')
  const isLoggedIn = Boolean(token && storedUser)
  let userName = ''
  if (isLoggedIn) {
    try {
      userName = JSON.parse(storedUser).name || 'User'
    } catch {
      userName = 'User'
    }
  }
  const isAdmin = (() => {
    try {
      return JSON.parse(storedUser || '{}').role === 'admin'
    } catch {
      return false
    }
  })()
  const cartCount = JSON.parse(localStorage.getItem('cart') || '[]').length

  const sessionToken = token
  useEffect(() => {
    if (!sessionToken) return undefined
    let cancelled = false
    const check = () =>
      fetch(`${API_BASE_URL}/offers/summary`, { headers: { Authorization: `Bearer ${sessionToken}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!cancelled) setOfferCount(d?.success ? d.needsAction + d.readyToBuy : 0)
        })
        .catch(() => {})
    check()
    const timer = setInterval(check, 60000)
    window.addEventListener('offers-changed', check)
    return () => {
      cancelled = true
      clearInterval(timer)
      window.removeEventListener('offers-changed', check)
    }
    // Re-check on every page change, so the badge is fresh after answering an offer.
  }, [sessionToken, pathname])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!menuOpen && !userOpen) return undefined
    function onKey(event) {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        setUserOpen(false)
        menuButtonRef.current?.focus()
      }
    }
    function onClick(event) {
      if (userOpen && userRef.current && !userRef.current.contains(event.target)) setUserOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [menuOpen, userOpen])

  function closeAll() {
    setMenuOpen(false)
    setUserOpen(false)
  }

  function handleLogout() {
    localStorage.removeItem('authToken')
    localStorage.removeItem('user')
    closeAll()
    forceRender((n) => n + 1)
    refreshSession()
    navigate('/')
  }

  function handleSearch(e) {
    e.preventDefault()
    const q = query.trim()
    closeAll()
    navigate(q ? `/phones?q=${encodeURIComponent(q)}` : '/phones')
  }

  if (pathname === '/login') {
    return (
      <nav className="navbar navbar-login" aria-label="Main navigation">
        <Logo onClick={closeAll} />
        <Link className="login-home-link" to="/">
          <span aria-hidden="true">&larr;</span> Back to Home
        </Link>
      </nav>
    )
  }

  return (
    <header className={`navbar${menuOpen ? ' is-menu-open' : ''}${scrolled ? ' is-scrolled' : ''}`}>
      <nav className="nb-inner" aria-label="Main navigation">
        <Logo onClick={closeAll} />

        <form className="nb-search" role="search" onSubmit={handleSearch}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search phones, e.g. iPhone 13"
            aria-label="Search phones"
          />
        </form>

        <button
          className="nav-menu-toggle"
          type="button"
          ref={menuButtonRef}
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>

        <div className="nav-links" id="primary-navigation">
          {isLoggedIn && <Link to="/phones" onClick={closeAll}>Buy</Link>}
          <Link to="/sell-quote" onClick={closeAll}>Sell</Link>

          {isLoggedIn && (
            <Link to="/cart" className="nav-cart-link" onClick={closeAll} aria-label={`Cart, ${cartCount} items`}>
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 4h2l2.2 11h10.5L20 8H6.2" />
                <circle cx="9" cy="19" r="1.4" />
                <circle cx="17" cy="19" r="1.4" />
              </svg>
              <span className="nav-cart-text">Cart</span>
              {cartCount > 0 && <span key={cartCount} className="cart-badge">{cartCount}</span>}
            </Link>
          )}

          {isLoggedIn ? (
            <div className="nav-user" ref={userRef}>
              <button
                type="button"
                className="nav-user-btn"
                aria-haspopup="menu"
                aria-expanded={userOpen}
                onClick={() => setUserOpen((open) => !open)}
              >
                <span className="nav-avatar" aria-hidden="true">{userName.charAt(0).toUpperCase()}</span>
                <span className="nav-user-name">{userName}</span>
                {offerCount > 0 && <span className="nav-dot" aria-label={`${offerCount} offers need you`} />}
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {userOpen && (
                <div className="nav-menu" role="menu">
                  {isAdmin && <Link role="menuitem" to="/admin" onClick={closeAll}>Admin panel</Link>}
                  <Link role="menuitem" to="/wishlist" onClick={closeAll}>Wishlist{savedIds.length > 0 ? ` (${savedIds.length})` : ''}</Link>
                  <Link role="menuitem" to="/offers" onClick={closeAll}>Offers{offerCount > 0 ? ` (${offerCount})` : ''}</Link>
                  <Link role="menuitem" to="/orders" onClick={closeAll}>Your orders</Link>
                  <Link role="menuitem" to="/my-listings" onClick={closeAll}>My listings</Link>
                  <Link role="menuitem" to="/seller" onClick={closeAll}>Seller dashboard</Link>
                  <Link role="menuitem" to="/sell-requests" onClick={closeAll}>Pickup requests</Link>
                  <button role="menuitem" type="button" className="nav-logout-btn" onClick={handleLogout}>
                    Log out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link to="/login" className="login-btn np-button np-button--primary" onClick={closeAll}>
              Login
            </Link>
          )}
        </div>
      </nav>
    </header>
  )
}

export default Navbar
