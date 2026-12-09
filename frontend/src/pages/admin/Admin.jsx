import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { API_BASE_URL } from '../../config'
import { PAYMENT_LABELS, PAYMENT_STATUS } from '../orders/orderLabels'
import './Admin.css'
import AdminOverview from './AdminOverview'
import AdminReviews from './AdminReviews'
import { usePageTitle } from '../../hooks/usePageTitle'

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

const ORDER_STATUSES = [
  ['placed', 'Placed'],
  ['shipped', 'Shipped'],
  ['delivered', 'Delivered'],
  ['cancelled', 'Cancelled'],
]

const SELL_STATUSES = [
  ['requested', 'Requested'],
  ['pickup_scheduled', 'Pickup scheduled'],
  ['picked_up', 'Picked up'],
  ['paid', 'Paid'],
  ['cancelled', 'Cancelled'],
]

function isAdmin() {
  try {
    return JSON.parse(localStorage.getItem('user') || '{}').role === 'admin'
  } catch {
    return false
  }
}

function Admin() {
  usePageTitle('Admin')
  const navigate = useNavigate()
  const [tab, setTab] = useState('overview')
  const [orders, setOrders] = useState([])
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('authToken')}` })

  const load = useCallback(async () => {
    try {
      const [o, r] = await Promise.all([
        fetch(`${API_BASE_URL}/admin/orders`, { headers: headers() }),
        fetch(`${API_BASE_URL}/admin/sell-requests`, { headers: headers() }),
      ])
      if (o.status === 401 || r.status === 401) {
        navigate('/login', { state: { from: '/admin' } })
        return
      }
      if (o.status === 403 || r.status === 403) {
        setError('Your session does not have admin access. Log out and log in again if you were just made an admin.')
        return
      }
      setOrders((await o.json()).orders || [])
      setRequests((await r.json()).requests || [])
    } catch {
      setError('Could not load admin data.')
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch on mount
    if (isAdmin()) load()
  }, [load])

  if (!isAdmin()) return <Navigate to="/" replace />

  async function setStatus(kind, id, status) {
    setError('')
    const url = kind === 'order' ? `${API_BASE_URL}/admin/orders/${id}/status` : `${API_BASE_URL}/sell-requests/${id}/status`
    const res = await fetch(url, { method: 'PATCH', headers: headers(), body: JSON.stringify({ status }) })
    if (res.ok) load()
    else setError((await res.json()).message || 'Could not update the status.')
  }

  const openOrders = orders.filter((o) => o.status === 'placed' || o.status === 'shipped').length
  const openRequests = requests.filter((r) => ['requested', 'pickup_scheduled', 'picked_up'].includes(r.status)).length

  return (
    <main className="adm-page">
      <div className="adm-inner">
        <header className="adm-head">
          <p className="adm-eyebrow">ADMIN</p>
          <h1>Operations</h1>
        </header>

        <div className="adm-stats">
          <div><strong>{orders.length}</strong><span>Orders</span></div>
          <div><strong>{openOrders}</strong><span>Open orders</span></div>
          <div><strong>{requests.length}</strong><span>Pickup requests</span></div>
          <div><strong>{openRequests}</strong><span>Open requests</span></div>
        </div>

        <div className="adm-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'overview'} className={tab === 'overview' ? 'is-on' : ''} onClick={() => setTab('overview')}>Overview</button>
          <button type="button" role="tab" aria-selected={tab === 'orders'} className={tab === 'orders' ? 'is-on' : ''} onClick={() => setTab('orders')}>Orders ({orders.length})</button>
          <button type="button" role="tab" aria-selected={tab === 'sell'} className={tab === 'sell' ? 'is-on' : ''} onClick={() => setTab('sell')}>Pickup requests ({requests.length})</button>
          <button type="button" role="tab" aria-selected={tab === 'reviews'} className={tab === 'reviews' ? 'is-on' : ''} onClick={() => setTab('reviews')}>Reported reviews</button>
        </div>

        {error && <p className="adm-error" role="alert">{error}</p>}
        {loading && <p>Loading...</p>}

        {!loading && tab === 'overview' && <AdminOverview />}
        {!loading && tab === 'reviews' && <AdminReviews />}
        {!loading && tab === 'orders' && (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr><th>Order</th><th>Customer</th><th>Phones</th><th>Total</th><th>Payment</th><th>Status</th></tr>
              </thead>
              <tbody>
                {orders.length === 0 && <tr><td colSpan="6" className="adm-empty">No orders yet.</td></tr>}
                {orders.map((o) => (
                  <tr key={o._id}>
                    <td><strong>{o.reference}</strong><small>{new Date(o.createdAt).toLocaleDateString('en-IN')}</small></td>
                    <td>{o.customer.fullName}<small>{o.customer.phone} · {o.customer.city}</small></td>
                    <td>{o.items.map((i) => i.title).join(', ')}</td>
                    <td>{inr(o.total)}</td>
                    <td>{PAYMENT_LABELS[o.payment.method]}<small>{PAYMENT_STATUS[o.payment.status]}</small></td>
                    <td>
                      <select value={o.status} onChange={(e) => setStatus('order', o._id, e.target.value)} aria-label={`Status of order ${o.reference}`}>
                        {ORDER_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && tab === 'sell' && (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr><th>Phone</th><th>Seller</th><th>Offer</th><th>Pickup</th><th>Status</th></tr>
              </thead>
              <tbody>
                {requests.length === 0 && <tr><td colSpan="5" className="adm-empty">No pickup requests yet.</td></tr>}
                {requests.map((r) => (
                  <tr key={r._id}>
                    <td><strong>{r.model}</strong><small>{r.brand} · {r.storage}</small></td>
                    <td>{r.pickup.name}<small>{r.pickup.phone} · {r.pickup.city}</small></td>
                    <td>{inr(r.quote.amount)}</td>
                    <td>{r.pickup.date}<small>{r.pickup.slot}</small></td>
                    <td>
                      <select value={r.status} onChange={(e) => setStatus('sell', r._id, e.target.value)} aria-label={`Status of ${r.model} request`}>
                        {SELL_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  )
}

export default Admin
