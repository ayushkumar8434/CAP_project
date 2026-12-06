import { useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import CancelOrderDialog from '../../components/CancelOrderDialog'
import { useToast } from '../../context/toastContext'
import { imageUrl, PLACEHOLDER_IMAGE } from '../../utils/images'
import { PAYMENT_LABELS, PAYMENT_STATUS } from '../orders/orderLabels'
import './OrderConfirmation.css'
import { usePageTitle } from '../../hooks/usePageTitle'

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

function OrderConfirmation() {
  usePageTitle('Order placed')
  const placed = useLocation().state?.order
  const { toast } = useToast()
  const [updated, setUpdated] = useState(null)
  const [cancelling, setCancelling] = useState(false)
  const order = updated ?? placed
  if (!order) return <Navigate to="/orders" replace />

  const pay = order.payment
  const cancelled = order.status === 'cancelled'
  return (
    <main className="oc-page">
      <div className="oc-inner">
        <div className="oc-hero">
          <div className="oc-confetti" aria-hidden="true">
            {Array.from({ length: 18 }, (_, i) => <span key={i} style={{ '--i': i }} />)}
          </div>
          <div className="oc-check" aria-hidden="true">
            <svg viewBox="0 0 52 52" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
              <path className="oc-tick" d="M14 27l8 8 16-17" />
            </svg>
          </div>
          <h1>{cancelled ? 'Order cancelled' : 'Order placed'}</h1>
          <p>
            Thank you, {order.customer.fullName}. We have sent the details to {order.customer.email}.
          </p>
          <p className="oc-ref">Order <strong>{order.reference}</strong></p>
        </div>

        <div className="oc-grid">
          <section className="oc-card">
            <h2>Your phones</h2>
            <ul className="oc-items">
              {order.items.map((i) => (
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
            <div className="oc-total"><span>Total</span><strong>{inr(order.total)}</strong></div>
          </section>

          <section className="oc-card">
            <h2>Delivery and payment</h2>
            <dl className="oc-dl">
              <div><dt>Deliver to</dt><dd>{order.customer.fullName}<br />{order.customer.address}, {order.customer.city} {order.customer.pincode}<br />{order.customer.phone}</dd></div>
              <div><dt>Payment</dt><dd>{PAYMENT_LABELS[pay.method]}{pay.detail ? ` (${pay.detail})` : ''}<br /><span className={`oc-pay oc-pay--${pay.status}`}>{PAYMENT_STATUS[pay.status]}</span></dd></div>
            </dl>
            {pay.status === 'pending' && (
              <p className="oc-note">
                Online payment for this method is not processed yet, so your order is saved as payment pending.
              </p>
            )}
          </section>
        </div>

        {cancelled ? (
          <p className="oc-note oc-note--ok">
            Your order was cancelled and the phone is back on sale.{pay.status === 'refunded' && ' Your card was refunded.'}
          </p>
        ) : (
          <p className="oc-cancel-line">
            Changed your mind? You can cancel for free until the order ships.{' '}
            <button type="button" onClick={() => setCancelling(true)}>Cancel this order</button>
          </p>
        )}
        <div className="oc-actions">
          <Link to="/orders" className="np-button np-button--primary">{cancelled ? 'My orders' : 'Track my order'}</Link>
          <Link to={`/orders/${order._id}/receipt`} className="np-button np-button--secondary">View receipt</Link>
          <Link to="/phones" className="np-button np-button--secondary">Continue shopping</Link>
        </div>
      </div>
      {cancelling && (
        <CancelOrderDialog
          order={order}
          onClose={() => setCancelling(false)}
          onCancelled={(o) => {
            setCancelling(false)
            setUpdated({ ...order, ...o })
            toast('Order cancelled')
          }}
        />
      )}
    </main>
  )
}

export default OrderConfirmation
