import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { API_BASE_URL } from '../../config'
import { usePageTitle } from '../../hooks/usePageTitle'
import { imageUrl, PLACEHOLDER_IMAGE } from '../../utils/images'
import { ORDER_FLOW } from './orderLabels'
import './Track.css'

// The page behind a tracking link. Anyone with the link can open it, so it shows progress only.
function Track() {
  usePageTitle('Track order')
  const { token } = useParams()
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    fetch(`${API_BASE_URL}/track/${token}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (!res.ok || !data.success) throw new Error(res.status === 404 ? 'We could not find this tracking link.' : 'Could not load this order.')
        if (!cancelled) setOrder(data.order)
      })
      .catch((err) => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [token])

  const reached = order ? ORDER_FLOW.findIndex(([s]) => s === order.status) : -1
  const fmt = (iso) => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })

  return (
    <main className="trk-page">
      <div className="trk-card">
        <p className="trk-kicker">ORDER TRACKING</p>
        {error && (
          <>
            <h1>Not found</h1>
            <p className="trk-sub">{error}</p>
            <Link to="/" className="np-button np-button--primary">Go to PocketPhone</Link>
          </>
        )}
        {!order && !error && <p>Loading...</p>}
        {order && (
          <>
            <h1>Order {order.reference}</h1>
            <p className="trk-sub">Placed on {fmt(order.placedAt)}{order.city ? ` · Delivering to ${order.city}` : ''}</p>
            <ul className="trk-items">
              {order.items.map((i, n) => (
                <li key={n}>
                  <img src={imageUrl(i.image)} alt="" onError={(e) => { e.currentTarget.src = PLACEHOLDER_IMAGE }} />
                  <div>
                    <strong>{i.title}</strong>
                    <small>{i.brand} · {i.storage} · {i.condition}</small>
                  </div>
                </li>
              ))}
            </ul>
            {order.status === 'cancelled' ? (
              <p className="trk-cancelled">This order was cancelled.</p>
            ) : (
              <ol className="trk-steps" aria-label="Order progress">
                {ORDER_FLOW.map(([status, label], i) => {
                  const at = order.history.find((h) => h.status === status)?.at
                  return (
                    <li key={status} className={i <= reached ? 'is-reached' : ''} aria-current={i === reached ? 'step' : undefined}>
                      <span className="trk-dot" aria-hidden="true" />
                      <strong>{label}</strong>
                      {at && <small>{fmt(at)}</small>}
                    </li>
                  )
                })}
              </ol>
            )}
            <p className="trk-note">This page shows progress only. It has no price, address or contact details.</p>
          </>
        )}
      </div>
    </main>
  )
}

export default Track
