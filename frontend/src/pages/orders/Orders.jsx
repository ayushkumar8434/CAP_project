import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useToast } from '../../context/toastContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { API_BASE_URL } from '../../config'
import { imageUrl, PLACEHOLDER_IMAGE } from '../../utils/images'
import { Stars, StarInput } from '../../components/Stars'
import CancelOrderDialog from '../../components/CancelOrderDialog'
import { ORDER_FLOW, PAYMENT_LABELS, PAYMENT_STATUS } from './orderLabels'
import './Orders.css'

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

function Timeline({ order }) {
  if (order.status === 'cancelled') {
    return (
      <div className="ord-cancelled">
        <p>
          This order was cancelled{order.cancelReason ? `. Reason: ${order.cancelReason}` : ''}.
          {order.payment.status === 'refunded' && ' Your card was refunded.'}
        </p>
        <p className="ord-back">
          The phone is back on sale:{' '}
          {order.items.map((i, n) => (
            <span key={i.phone}>{n > 0 && ', '}<Link to={`/phones/${i.phone}`}>{i.title}</Link></span>
          ))}
        </p>
      </div>
    )
  }
  const reached = ORDER_FLOW.findIndex(([s]) => s === order.status)
  return (
    <ol className="ord-timeline">
      {ORDER_FLOW.map(([status, label], i) => {
        const at = order.history.find((h) => h.status === status)?.at
        return (
          <li key={status} className={i <= reached ? 'is-reached' : ''}>
            <span className="ord-dot" aria-hidden="true" />
            <strong>{label}</strong>
            {at && <small>{new Date(at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</small>}
          </li>
        )
      })}
    </ol>
  )
}

// Under a delivered phone: the buyer's rating, or a small form to rate the seller.
function RateSeller({ order, item, onDone }) {
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { toast } = useToast()

  if (item.review) {
    return (
      <div className="ord-rate">
        <Stars value={item.review.rating} size={15} />
        <span>Your rating{item.review.comment ? `: "${item.review.comment}"` : ''}</span>
      </div>
    )
  }
  if (!open) {
    return (
      <div className="ord-rate">
        <button type="button" className="ord-rate-btn" onClick={() => setOpen(true)}>★ Rate the seller</button>
      </div>
    )
  }
  async function submit(e) {
    e.preventDefault()
    if (!rating) {
      setError('Tap a star to rate.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await fetch(`${API_BASE_URL}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('authToken')}` },
        body: JSON.stringify({ orderId: order._id, phoneId: item.phone, rating, comment }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not save your review.')
      toast('Thanks for your review')
      onDone()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <form className="ord-rate ord-rate--form" onSubmit={submit}>
      <StarInput value={rating} onChange={setRating} />
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={500}
        rows={2}
        placeholder="How was the seller and the phone? (optional)"
        aria-label="Your review"
      />
      {error && <p className="ord-rate-error" role="alert">{error}</p>}
      <div>
        <button type="submit" className="np-button np-button--primary" disabled={busy}>Post review</button>
        <button type="button" className="ord-rate-cancel" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  )
}
function Orders() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [cancelling, setCancelling] = useState(null)
  // Copies a link anyone can open to see where the order is (no address, price or contact details).
  async function shareTracking(order) {
    const url = `${window.location.origin}/track/${order.trackToken}`
    try {
      if (navigator.share) await navigator.share({ title: `Order ${order.reference}`, url })
      else {
        await navigator.clipboard.writeText(url)
        toast('Tracking link copied')
      }
    } catch (err) {
      if (err?.name !== 'AbortError') toast(url)
    }
  }
  usePageTitle('Your orders')
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const headers = () => ({ Authorization: `Bearer ${localStorage.getItem('authToken')}` })

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/orders/mine`, { headers: headers() })
      if (res.status === 401) {
        navigate('/login', { state: { from: '/orders' } })
        return
      }
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message)
      setOrders(data.orders)
    } catch (e) {
      setError(e.message || 'Could not load your orders.')
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch on mount
    load()
  }, [load])

  return (
    <main className="ord-page">
      <div className="ord-inner">
        <header className="ord-head">
          <p className="ord-eyebrow">BUYING</p>
          <h1>Your orders</h1>
        </header>

        {error && <p className="ord-error" role="alert">{error}</p>}
        {loading && <p>Loading...</p>}

        {!loading && orders.length === 0 && (
          <div className="ord-empty">
            <div aria-hidden="true">🛍️</div>
            <h2>No orders yet</h2>
            <p>Phones you buy will show up here.</p>
            <Link to="/phones" className="np-button np-button--primary">Browse phones</Link>
          </div>
        )}

        {orders.map((o) => (
          <article key={o._id} className="ord-card">
            <header className="ord-card-head">
              <div>
                <p className="ord-ref">Order {o.reference}</p>
                <p className="ord-meta">
                  Placed on {new Date(o.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
              </div>
              <span className={`ord-pay ord-pay--${o.payment.status}`}>{PAYMENT_STATUS[o.payment.status]}</span>
            </header>

            <ul className="ord-items">
              {o.items.map((i) => (
                <li key={i.phone}>
                  <img src={imageUrl(i.image)} alt="" onError={(e) => { e.currentTarget.src = PLACEHOLDER_IMAGE }} />
                  <div>
                    <strong>{i.title}</strong>
                    <small>{i.brand} · {i.storage} · {i.condition}</small>
                  </div>
                  <span>{inr(i.price)}{i.listPrice > i.price && <s className="ord-was">{inr(i.listPrice)}</s>}</span>
                  {o.status === 'delivered' && <RateSeller order={o} item={i} onDone={load} />}
                </li>
              ))}
            </ul>

            <Timeline order={o} />

            <footer className="ord-foot">
              <p className="ord-meta">
                {PAYMENT_LABELS[o.payment.method]}{o.payment.detail ? ` (${o.payment.detail})` : ''} · Deliver to {o.customer.address}, {o.customer.city} {o.customer.pincode}
              </p>
              <div className="ord-foot-right">
                <strong>Total {inr(o.total)}</strong>
                <Link to={`/orders/${o._id}/receipt`} className="ord-receipt">Receipt</Link>
                {o.trackToken && (
                  <button type="button" className="ord-receipt" onClick={() => shareTracking(o)}>Share tracking</button>
                )}
                {o.status === 'placed' && (
                  <button type="button" className="ord-cancel" onClick={() => setCancelling(o)}>Cancel order</button>
                )}
              </div>
            </footer>
          </article>
        ))}
      </div>
      {cancelling && (
        <CancelOrderDialog
          order={cancelling}
          onClose={() => setCancelling(null)}
          onCancelled={() => {
            setCancelling(null)
            toast('Order cancelled')
            load()
          }}
        />
      )}
    </main>
  )
}

export default Orders
