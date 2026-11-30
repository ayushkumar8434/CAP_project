import { Link } from 'react-router-dom'
import { SOCIAL, SUPPORT } from '../config'
import './Footer.css'

const ICONS = {
  instagram: 'M7.5 3h9A4.5 4.5 0 0 1 21 7.5v9a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 16.5v-9A4.5 4.5 0 0 1 7.5 3zm4.5 5.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm5-1.5h.01',
  youtube: 'M3 8.5A3.5 3.5 0 0 1 6.5 5h11A3.5 3.5 0 0 1 21 8.5v7a3.5 3.5 0 0 1-3.5 3.5h-11A3.5 3.5 0 0 1 3 15.5zM10 9l5 3-5 3z',
  facebook: 'M14 8h3V4h-3a4 4 0 0 0-4 4v2H7v4h3v6h4v-6h3l1-4h-4V8.5A.5.5 0 0 1 14 8z',
  x: 'M4 4l16 16M20 4L4 20',
  linkedin: 'M6 9v11M6 5v.01M11 20v-7a3 3 0 0 1 6 0v7M11 9v11',
}

const SOCIALS = [
  ['instagram', 'Instagram'],
  ['youtube', 'YouTube'],
  ['facebook', 'Facebook'],
  ['x', 'X'],
  ['linkedin', 'LinkedIn'],
]

function Footer() {
  const year = new Date().getFullYear()

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-main">
          <div className="site-footer-brand">
            <Link className="site-footer-logo" to="/" aria-label="PocketPhone home">
              Pocket<span>Phone</span>
            </Link>
            <p className="site-footer-tagline">Sell your old phone. Buy a better one.</p>
            <p className="site-footer-description">
              A simple place to sell your phone with a clear price, and to buy pre-owned phones with a fair-price check.
            </p>

            <p className="site-footer-follow">Follow us</p>
            <ul className="site-footer-social">
              {SOCIALS.map(([key, label]) => (
                <li key={key}>
                  <a href={SOCIAL[key]} target="_blank" rel="noopener noreferrer" aria-label={`PocketPhone on ${label}`}>
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d={ICONS[key]} />
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <nav className="site-footer-nav" aria-label="Buy">
            <h2 className="site-footer-heading">Buy</h2>
            <Link to="/phones">All phones</Link>
            <Link to="/phones?brand=Apple">Apple</Link>
            <Link to="/phones?brand=Samsung">Samsung</Link>
            <Link to="/phones?maxPrice=15000">Under ₹15,000</Link>
            <Link to="/phones?sort=price_asc">Best prices</Link>
          </nav>

          <nav className="site-footer-nav" aria-label="Sell">
            <h2 className="site-footer-heading">Sell</h2>
            <Link to="/sell-quote">Get instant quote</Link>
            <Link to="/sell">List a phone yourself</Link>
            <Link to="/sell-requests">Pickup requests</Link>
            <Link to="/my-listings">My listings</Link>
          </nav>

          <nav className="site-footer-nav" aria-label="Help">
            <h2 className="site-footer-heading">Help</h2>
            <Link to="/faq">FAQ</Link>
            <Link to="/wishlist">Wishlist</Link>
            <Link to="/orders">Your orders</Link>
            <Link to="/terms">Terms of use</Link>
            <Link to="/privacy">Privacy policy</Link>
            {SUPPORT.email && <a href={`mailto:${SUPPORT.email}`}>{SUPPORT.email}</a>}
            {SUPPORT.phone && <a href={`tel:${SUPPORT.phone}`}>{SUPPORT.phone}</a>}
          </nav>
        </div>

        <div className="site-footer-bottom">
          <p>© {year} PocketPhone. All rights reserved.</p>
          <p>Made in India for smarter phone choices.</p>
        </div>
      </div>
    </footer>
  )
}

export default Footer
