import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { API_BASE_URL } from '../../config'
import { usePageTitle } from '../../hooks/usePageTitle'
import { PAYMENT_LABELS, PAYMENT_STATUS } from './orderLabels'
import './Receipt.css'

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

// A clean page the buyer can print or save as PDF. It is a receipt for the order, not a tax invoice.
function Receipt() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  usePageTitle(order ? `Receipt ${order.reference}` : 'Receipt')

  useEffect(() => {
    let cancelled = false
    fetch(`${API_BASE_URL}/orders/mine`, { headers: { Authorization: `Bearer ${localStorage.getItem('authToken')}` } })
      .then(async (res) => {
        if (res.status === 401) {
          navigate('/login', { state: { from: `/orders/${id}/receipt` } })
          return
        }
        const data = await res.json()
        const found = data.orders?.find((o) => o._id === id)
        if (cancelled) return
        if (found) setOrder(found)
        else setError('We could not find this order in your account.')
      })
      .catch(() => !cancelled && setError('Could not load the receipt.'))
    return () => {
      cancelled = true
    }
  }, [id, navigate])

  if (error) {
    return (
      <main className="rc-page"><div className="rc-error"><p>{error}</p><Link to="/orders" className="np-button np-button--primary">Back to your orders</Link></div></main>
    )
  }
  if (!order) return <main className="rc-page"><p className="rc-loading">Loading receipt...</p></main>

  const when = new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'long', timeStyle: 'short' })
  return (
    <main className="rc-page">
      <div className="rc-tools">
        <Link to="/orders" className="rc-back">← Your orders</Link>
        <button type="button" className="np-button np-button--primary" onClick={() => window.print()}>Print or save as PDF</button>
      </div>

      <article className="rc-sheet">
        <header className="rc-head">
          <div>
            <p className="rc-brand">Pocket<span>Phone</span></p>
            <p className="rc-sub">Order receipt</p>
          </div>
          <dl>
            <div><dt>Order</dt><dd>{order.reference}</dd></div>
            <div><dt>Date</dt><dd>{when}</dd></div>
            <div><dt>Status</dt><dd className="rc-cap">{order.status}</dd></div>
          </dl>
        </header>

        <section className="rc-cols">
          <div>
            <h2>Delivered to</h2>
            <p>{order.customer.fullName}<br />{order.customer.address}<br />{order.customer.city} {order.customer.pincode}<br />{order.customer.phone}<br />{order.customer.email}</p>
          </div>
          <div>
            <h2>Payment</h2>
            <p>{PAYMENT_LABELS[order.payment.method]}{order.payment.detail ? ` (${order.payment.detail})` : ''}<br />{PAYMENT_STATUS[order.payment.status]}</p>
          </div>
        </section>

        <table className="rc-table">
          <thead><tr><th>Phone</th><th>Details</th><th className="rc-right">Price</th></tr></thead>
          <tbody>
            {order.items.map((i) => (
              <tr key={i.phone}>
                <td>{i.title}</td>
                <td>{i.brand} · {i.storage} · {i.condition}</td>
                <td className="rc-right">{inr(i.price)}{i.listPrice > i.price && <small className="rc-offer"> offer price (was {inr(i.listPrice)})</small>}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr><td colSpan="2">Delivery</td><td className="rc-right">Free</td></tr>
            <tr className="rc-total"><td colSpan="2">Total</td><td className="rc-right">{inr(order.total)}</td></tr>
          </tfoot>
        </table>

        <p className="rc-note">
          This is a receipt for your order on PocketPhone. It is not a tax invoice. Keep it for your records.
        </p>
      </article>
    </main>
  )
}

export default Receipt
