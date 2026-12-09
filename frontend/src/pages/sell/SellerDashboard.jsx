import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { API_BASE_URL } from '../../config'
import { usePageTitle } from '../../hooks/usePageTitle'
import { Stars } from '../../components/Stars'
import SellerReviews from '../../components/SellerReviews'
import './SellerDashboard.css'

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

function Tile({ label, value, hint, to, tone }) {
  const body = (
    <>
      <small>{label}</small>
      <strong>{value}</strong>
      {hint && <span>{hint}</span>}
    </>
  )
  return to ? <Link to={to} className={`sd-tile sd-tile--link${tone ? ` sd-tile--${tone}` : ''}`}>{body}</Link> : <div className={`sd-tile${tone ? ` sd-tile--${tone}` : ''}`}>{body}</div>
}

// How the seller is doing: listings, offers, sales and rating, from the seller's own data.
function SellerDashboard() {
  usePageTitle('Seller dashboard')
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    fetch(`${API_BASE_URL}/seller/dashboard`, { headers: { Authorization: `Bearer ${localStorage.getItem('authToken')}` } })
      .then(async (res) => {
        if (res.status === 401) return navigate('/login', { state: { from: '/seller' } })
        const d = await res.json()
        if (!res.ok || !d.success) throw new Error(d.message || 'Could not load your dashboard.')
        if (!cancelled) setData(d)
      })
      .catch((err) => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [navigate])

  return (
    <main className="sd-page">
      <div className="sd-inner">
        <header className="sd-head">
          <p className="sd-eyebrow">SELLING</p>
          <h1>Seller dashboard</h1>
        </header>
        {error && <p className="sd-error" role="alert">{error}</p>}
        {!data && !error && <p>Loading...</p>}
        {data && data.listings.total === 0 && (
          <div className="sd-empty">
            <h2>You have not listed a phone yet</h2>
            <p>List one and your numbers show up here.</p>
            <Link to="/sell" className="np-button np-button--primary">List a phone</Link>
          </div>
        )}
        {data && data.listings.total > 0 && (
          <>
            <div className="sd-grid">
              <Tile label="Live listings" value={data.listings.available} hint={`Worth ${inr(data.listings.liveValue)}`} to="/my-listings" />
              <Tile
                label="Offers waiting for you"
                value={data.offers.needYou}
                hint={data.offers.needYou > 0 ? 'Answer within 48 hours' : 'Nothing to answer'}
                to="/offers"
                tone={data.offers.needYou > 0 ? 'hot' : undefined}
              />
              <Tile label="Phones sold" value={data.sales.count} hint={`${data.sales.delivered} delivered`} />
              <Tile label="Sales value" value={inr(data.sales.revenue)} hint={`${inr(data.sales.deliveredRevenue)} delivered`} />
              <Tile
                label="Deals through offers"
                value={data.offers.deals}
                hint={data.offers.avgDiscountPercent != null ? `Closed ${data.offers.avgDiscountPercent}% below asking on average` : `${data.offers.total} offers received`}
              />
              <div className="sd-tile">
                <small>Seller rating</small>
                {data.rating.count ? (
                  <>
                    <strong>{data.rating.average.toFixed(1)}</strong>
                    <Stars value={data.rating.average} size={15} />
                    <span>{data.rating.count} {data.rating.count === 1 ? 'review' : 'reviews'}</span>
                  </>
                ) : (
                  <>
                    <strong>-</strong>
                    <span>Reviews appear after delivery</span>
                  </>
                )}
              </div>
            </div>

            <section className="sd-card sd-reviews">
              <h2>Your reviews</h2>
              <SellerReviews sellerId={JSON.parse(localStorage.getItem('user') || '{}')._id} />
            </section>

            <section className="sd-card">
              <h2>Recent sales</h2>
              {data.recent.length === 0 ? (
                <p className="sd-muted">No sales yet. Phones with a fair price and clear photos sell faster.</p>
              ) : (
                <ul className="sd-recent">
                  {data.recent.map((r) => (
                    <li key={r.reference}>
                      <div>
                        <strong>{r.items.map((i) => i.title).join(', ')}</strong>
                        <small>{r.reference} · {new Date(r.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small>
                      </div>
                      <span>{inr(r.items.reduce((n, i) => n + i.price, 0))}</span>
                      <em className={`sd-pill sd-pill--${r.status}`}>{r.status}</em>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  )
}

export default SellerDashboard
