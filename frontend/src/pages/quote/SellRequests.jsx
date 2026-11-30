import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useToast } from '../../context/toastContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { API_BASE_URL } from '../../config'
import './SellRequests.css'

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

const FLOW = [
  ['requested', 'Request received'],
  ['pickup_scheduled', 'Pickup scheduled'],
  ['picked_up', 'Phone picked up'],
  ['paid', 'Payment done'],
]

function Timeline({ request }) {
  if (request.status === 'cancelled') {
    return <p className="sr-cancelled">This request was cancelled.</p>
  }
  const reached = FLOW.findIndex(([s]) => s === request.status)
  return (
    <ol className="sr-timeline">
      {FLOW.map(([status, label], i) => {
        const at = request.history.find((h) => h.status === status)?.at
        return (
          <li key={status} className={i <= reached ? 'is-reached' : ''}>
            <span className="sr-dot" aria-hidden="true" />
            <div>
              <strong>{label}</strong>
              {at && <small>{new Date(at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</small>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function SellRequests() {
  const navigate = useNavigate()
  const { toast, confirm } = useToast()
  usePageTitle('Pickup requests')
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const headers = () => ({ Authorization: `Bearer ${localStorage.getItem('authToken')}` })

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/sell-requests/mine`, { headers: headers() })
      if (res.status === 401) {
        navigate('/login')
        return
      }
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message)
      setRequests(data.requests)
    } catch (e) {
      setError(e.message || 'Could not load your requests.')
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch on mount
    load()
  }, [load])

  async function cancel(id) {
    const yes = await confirm({ title: 'Cancel this pickup?', message: 'You can always get a new quote later.', confirmText: 'Cancel pickup', danger: true })
    if (!yes) return
    setError('')
    const res = await fetch(`${API_BASE_URL}/sell-requests/${id}/cancel`, { method: 'PATCH', headers: headers() })
    if (res.ok) { load(); toast('Pickup request cancelled') }
    else setError((await res.json()).message || 'Could not cancel the request.')
  }

  return (
    <main className="sr-page">
      <div className="sr-inner">
        <header className="sr-head">
          <div>
            <p className="sr-eyebrow">SELLING</p>
            <h1>Pickup requests</h1>
            <p>Track the phones you are selling to PocketPhone.</p>
          </div>
          <Link to="/sell-quote" className="np-button np-button--primary">+ New quote</Link>
        </header>

        {error && <p className="sr-error" role="alert">{error}</p>}
        {loading && <p>Loading...</p>}

        {!loading && requests.length === 0 && (
          <div className="sr-empty">
            <div aria-hidden="true">📦</div>
            <h2>No pickup requests yet</h2>
            <p>Find out what your phone is worth in under a minute.</p>
            <Link to="/sell-quote" className="np-button np-button--primary">Get an instant quote</Link>
          </div>
        )}

        {requests.map((r) => (
          <article key={r._id} className="sr-card">
            <div className="sr-top">
              <div>
                <p className="sr-brand">{r.brand}</p>
                <h2>{r.model} <span>{r.storage}</span></h2>
                <p className="sr-meta">
                  Pickup {r.pickup.date}, {r.pickup.slot} · {r.pickup.city}
                </p>
              </div>
              <div className="sr-price">
                <small>Offer</small>
                <strong>{inr(r.quote.amount)}</strong>
              </div>
            </div>
            <Timeline request={r} />
            {['requested', 'pickup_scheduled'].includes(r.status) && (
              <button type="button" className="sr-cancel" onClick={() => cancel(r._id)}>Cancel request</button>
            )}
          </article>
        ))}
      </div>
    </main>
  )
}

export default SellRequests
