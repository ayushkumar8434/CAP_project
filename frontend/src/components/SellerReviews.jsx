import { useCallback, useEffect, useState } from 'react'
import { API_BASE_URL } from '../config'
import { useToast } from '../context/toastContext'
import { Stars } from './Stars'
import './SellerReviews.css'

const REPORT_REASONS = ['Not a real buyer', 'Rude or abusive', 'Spam', 'Other']
const authHeaders = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('authToken')}` })

// One review, with the seller's reply under it. The seller can reply once, anyone else can report it.
function ReviewItem({ review, isSeller, loggedIn, onChanged }) {
  const { toast } = useToast()
  const [mode, setMode] = useState(null) // 'reply' | 'report'
  const [text, setText] = useState('')
  const [reason, setReason] = useState(REPORT_REASONS[0])
  const [busy, setBusy] = useState(false)

  async function send(path, body, done) {
    setBusy(true)
    try {
      const res = await fetch(`${API_BASE_URL}/reviews/${review._id}/${path}`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(body) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) throw new Error(data.message || 'Something went wrong. Please try again.')
      toast(done)
      setMode(null)
      setText('')
      onChanged()
    } catch (err) {
      toast(err.message, { type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <li>
      <div className="srv-who">
        <Stars value={review.rating} size={13} />
        <span>{review.buyerName}</span>
        <small>{new Date(review.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small>
      </div>
      {review.comment && <p>{review.comment}</p>}
      <small className="srv-verified">✓ Bought {review.phoneTitle} on PocketPhone</small>

      {review.reply && (
        <div className="srv-reply">
          <strong>Reply from the seller</strong>
          <p>{review.reply.text}</p>
        </div>
      )}

      {isSeller && !review.reply && mode !== 'reply' && (
        <button type="button" className="srv-link" onClick={() => setMode('reply')}>Reply</button>
      )}
      {!isSeller && loggedIn && mode !== 'report' && (
        <button type="button" className="srv-link srv-link--quiet" onClick={() => setMode('report')}>Report</button>
      )}

      {mode === 'reply' && (
        <form className="srv-form" onSubmit={(e) => { e.preventDefault(); send('reply', { text }, 'Reply posted') }}>
          <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={300} rows={2} placeholder="Say thanks, or explain what happened. You can reply once." aria-label="Your reply" />
          <div>
            <button type="submit" className="np-button np-button--primary" disabled={busy || !text.trim()}>Post reply</button>
            <button type="button" className="srv-link" onClick={() => setMode(null)}>Cancel</button>
          </div>
        </form>
      )}
      {mode === 'report' && (
        <form className="srv-form" onSubmit={(e) => { e.preventDefault(); send('report', { reason }, 'Thanks. We will take a look.') }}>
          <label>
            Why are you reporting this review?
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              {REPORT_REASONS.map((r) => <option key={r}>{r}</option>)}
            </select>
          </label>
          <div>
            <button type="submit" className="np-button np-button--secondary" disabled={busy}>Send report</button>
            <button type="button" className="srv-link" onClick={() => setMode(null)}>Cancel</button>
          </div>
        </form>
      )}
    </li>
  )
}

// The seller's rating and what verified buyers said, shown on the phone page and the seller dashboard.
function SellerReviews({ sellerId }) {
  const [data, setData] = useState(null)
  const [all, setAll] = useState(false)
  const loggedIn = Boolean(localStorage.getItem('authToken'))
  const me = (() => {
    try {
      return JSON.parse(localStorage.getItem('user') || '{}')._id || ''
    } catch {
      return ''
    }
  })()
  const isSeller = Boolean(me) && me === sellerId

  const load = useCallback(() => {
    fetch(`${API_BASE_URL}/reviews/seller/${sellerId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.success && setData(d))
      .catch(() => {})
  }, [sellerId])

  useEffect(() => {
    load()
  }, [load])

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
          <ReviewItem key={r._id} review={r} isSeller={isSeller} loggedIn={loggedIn} onChanged={load} />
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
