import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useToast } from '../../context/toastContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { API_BASE_URL } from '../../config'
import { imageUrl, PLACEHOLDER_IMAGE } from '../../utils/images'
import { ORDER_FLOW, PAYMENT_LABELS, PAYMENT_STATUS } from './orderLabels'
import './Orders.css'

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

function Timeline({ order }) {
  if (order.status === 'cancelled') return <p className="ord-cancelled">This order was cancelled.</p>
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

function Orders() {
  const navigate = useNavigate()
  const { toast, confirm } = useToast()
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

  async function cancel(id) {
    const yes = await confirm({ title: 'Cancel this order?', message: 'The phone goes back on sale.', confirmText: 'Cancel order', danger: true })
    if (!yes) return
    setError('')
    const res = await fetch(`${API_BASE_URL}/orders/${id}/cancel`, { method: 'PATCH', headers: headers() })
    if (res.ok) { load(); toast('Order cancelled') }
    else setError((await res.json()).message || 'Could not cancel the order.')
  }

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
                  <span>{inr(i.price)}</span>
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
                {o.status === 'placed' && (
                  <button type="button" className="ord-cancel" onClick={() => cancel(o._id)}>Cancel order</button>
                )}
              </div>
            </footer>
          </article>
        ))}
      </div>
    </main>
  )
}

export default Orders
