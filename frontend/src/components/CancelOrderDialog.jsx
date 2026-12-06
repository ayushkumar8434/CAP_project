import { useState } from 'react'
import { API_BASE_URL } from '../config'
import { CANCEL_REASONS } from '../pages/orders/orderLabels'
import './CancelOrderDialog.css'

// Asks why, then cancels the order. A card payment is refunded by the server before the order is cancelled.
function CancelOrderDialog({ order, onClose, onCancelled }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const card = order.payment.method === 'card' && order.payment.status === 'paid'

  async function submit() {
    setBusy(true)
    setError('')
    try {
      const res = await fetch(`${API_BASE_URL}/orders/${order._id}/cancel`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('authToken')}` },
        body: JSON.stringify({ reason }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not cancel the order.')
      onCancelled(data.order)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="cod-backdrop" onClick={busy ? undefined : onClose}>
      <div className="cod" role="dialog" aria-modal="true" aria-labelledby="cod-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="cod-title">Cancel order {order.reference}?</h2>
        <p className="cod-sub">
          {card
            ? 'Your card payment will be refunded in full. The phone goes back on sale.'
            : 'The phone goes back on sale. You will not be charged.'}
        </p>
        <fieldset className="cod-reasons">
          <legend>Why are you cancelling? (optional)</legend>
          {CANCEL_REASONS.map((r) => (
            <label key={r} className={reason === r ? 'is-on' : ''}>
              <input type="radio" name="cancel-reason" value={r} checked={reason === r} onChange={() => setReason(r)} />
              {r}
            </label>
          ))}
        </fieldset>
        {error && <p className="cod-error" role="alert">{error}</p>}
        <div className="cod-actions">
          <button type="button" className="cod-keep" disabled={busy} onClick={onClose}>Keep my order</button>
          <button type="button" className="cod-go" disabled={busy} onClick={submit}>
            {busy ? 'Cancelling...' : 'Cancel order'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default CancelOrderDialog
