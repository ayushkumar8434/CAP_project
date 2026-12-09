import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../../config'
import './AdminOverview.css'

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)
const short = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })

// Plain SVG and HTML bars, so the page needs no chart library.
function Bars({ rows, label, value, format = (v) => v, tone = '#16a34a' }) {
  const max = Math.max(1, ...rows.map(value))
  return (
    <ul className="ao-hbars">
      {rows.map((r) => (
        <li key={label(r)}>
          <span>{label(r)}</span>
          <i><b style={{ width: `${(value(r) / max) * 100}%`, background: tone }} /></i>
          <em>{format(value(r))}</em>
        </li>
      ))}
    </ul>
  )
}

function AdminOverview() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    fetch(`${API_BASE_URL}/admin/stats`, { headers: { Authorization: `Bearer ${localStorage.getItem('authToken')}` } })
      .then(async (res) => {
        const d = await res.json().catch(() => ({}))
        if (!res.ok || !d.success) throw new Error(d.message || 'Could not load the overview.')
        if (!cancelled) setData(d)
      })
      .catch((err) => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [])

  if (error) return <p className="adm-error" role="alert">{error}</p>
  if (!data) return <p>Loading...</p>

  const { totals, perDay, topBrands, cancelReasons } = data
  const maxOrders = Math.max(1, ...perDay.map((d) => d.orders))
  const W = 1000
  const H = 150
  const slot = W / perDay.length
  const acceptRate = totals.offers ? Math.round((totals.offersAccepted / totals.offers) * 100) : null

  return (
    <div className="ao">
      <div className="ao-tiles">
        <div><small>Revenue (not cancelled)</small><strong>{inr(totals.revenue)}</strong></div>
        <div><small>Orders</small><strong>{totals.orders}</strong><span>{totals.cancelled} cancelled · {totals.refunds} refunded</span></div>
        <div><small>Phones</small><strong>{totals.phonesAvailable}</strong><span>on sale · {totals.phonesSold} sold</span></div>
        <div><small>Users</small><strong>{totals.users}</strong></div>
        <div><small>Offers</small><strong>{totals.offers}</strong><span>{acceptRate === null ? 'none yet' : `${acceptRate}% ended in a deal`}</span></div>
      </div>

      <section className="ao-card">
        <h2>Orders in the last 14 days</h2>
        <svg viewBox={`0 0 ${W} ${H + 24}`} className="ao-chart" role="img" aria-label="Orders per day for the last 14 days">
          {perDay.map((d, i) => {
            const h = (d.orders / maxOrders) * (H - 20)
            return (
              <g key={d.date}>
                <rect x={i * slot + 6} y={H - h} width={slot - 12} height={Math.max(h, 2)} rx="4" fill={d.orders ? '#16a34a' : '#e5e7eb'}>
                  <title>{`${short(d.date)}: ${d.orders} orders, ${inr(d.revenue)}`}</title>
                </rect>
                {d.orders > 0 && <text x={i * slot + slot / 2} y={H - h - 4} textAnchor="middle" fontSize="11" fill="#0b3d2e" fontWeight="700">{d.orders}</text>}
                {(i === 0 || i === perDay.length - 1 || i === 6) && <text x={i * slot + slot / 2} y={H + 16} textAnchor="middle" fontSize="10" fill="#6b7280">{short(d.date)}</text>}
              </g>
            )
          })}
        </svg>
      </section>

      <div className="ao-two">
        <section className="ao-card">
          <h2>Top brands sold</h2>
          {topBrands.length === 0 ? <p className="ao-none">No sales yet.</p> : <Bars rows={topBrands} label={(b) => b.brand} value={(b) => b.count} format={(v) => `${v} sold`} />}
        </section>
        <section className="ao-card">
          <h2>Why buyers cancel</h2>
          {cancelReasons.length === 0 ? <p className="ao-none">No cancellations with a reason yet.</p> : <Bars rows={cancelReasons} label={(r) => r.reason} value={(r) => r.count} tone="#f59e0b" />}
        </section>
      </div>
    </div>
  )
}

export default AdminOverview
