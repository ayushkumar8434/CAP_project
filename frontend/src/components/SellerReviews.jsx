import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../config'
import { Stars } from './Stars'
import './SellerReviews.css'

// The seller's rating and what verified buyers said, shown on the phone page.
function SellerReviews({ sellerId }) {
  const [data, setData] = useState(null)
  const [all, setAll] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetch(`${API_BASE_URL}/reviews/seller/${sellerId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.success) setData(d)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [sellerId])

  if (!data) return null
  if (data.count === 0) return <p className="srv-none">No reviews yet. Buyers can rate this seller after delivery.</p>

  const shown = all ? data.reviews : data.reviews.slice(0, 3)
  return (
    <div className="srv">
      <div className="srv-top">
        <div className="srv-score">
          <strong>{data.average.toFixed(1)}</strong>
          <Stars value={data.average} size={15} />
          <small>{data.count} {data.count === 1 ? 'review' : 'reviews'}</small>
        </div>
        <ul className="srv-bars" aria-label="Rating breakdown">
          {[5, 4, 3, 2, 1].map((n) => (
            <li key={n}>
              <span>{n}★</span>
              <i><b style={{ width: `${(data.breakdown[n] / data.count) * 100}%` }} /></i>
              <em>{data.breakdown[n]}</em>
            </li>
          ))}
        </ul>
      </div>
      <ul className="srv-list">
        {shown.map((r) => (
          <li key={r._id}>
            <div className="srv-who">
              <Stars value={r.rating} size={13} />
              <span>{r.buyerName}</span>
              <small>{new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small>
            </div>
            {r.comment && <p>{r.comment}</p>}
            <small className="srv-verified">✓ Bought {r.phoneTitle} on PocketPhone</small>
          </li>
        ))}
      </ul>
      {data.reviews.length > 3 && (
        <button type="button" className="srv-more" onClick={() => setAll((v) => !v)}>
          {all ? 'Show fewer' : `Show all ${data.reviews.length}`}
        </button>
      )}
    </div>
  )
}

export default SellerReviews
