import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../config'
import './PriceHistory.css'

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)
const day = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

// A small step chart of the prices a listing has had, so a buyer can see if it was cut or raised.
function PriceHistory({ phoneId, price }) {
  const [data, setData] = useState(null)

  useEffect(() => {
    let cancelled = false
    fetch(`${API_BASE_URL}/phones/${phoneId}/price-history`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.success) setData(d)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
    // price changes when the seller edits it, so reload then too
  }, [phoneId, price])

  if (!data) return null
  const { points, drop } = data

  if (points.length < 2) {
    return <p className="ph-note">Price has not changed since it was listed on {day(points[0].at)}.</p>
  }

  const W = 480
  const H = 64
  const t0 = new Date(points[0].at).getTime()
  const t1 = new Date(data.now).getTime()
  const span = Math.max(t1 - t0, 1)
  const lo = Math.min(...points.map((p) => p.price))
  const hi = Math.max(...points.map((p) => p.price))
  const x = (t) => 4 + ((new Date(t).getTime() - t0) / span) * (W - 8)
  const y = (v) => (hi === lo ? H / 2 : 6 + (1 - (v - lo) / (hi - lo)) * (H - 12))
  let d = `M ${x(points[0].at)} ${y(points[0].price)}`
  for (let i = 1; i < points.length; i++) d += ` H ${x(points[i].at)} V ${y(points[i].price)}`
  d += ` H ${W - 4}`

  return (
    <section className="ph" aria-label="Price history">
      <div className="ph-head">
        <strong>Price history</strong>
        {drop ? (
          <span className="ph-drop">▼ Dropped {inr(drop.from - drop.to)} on {day(drop.at)}</span>
        ) : (
          <span className="ph-flat">Lowest in 30 days {inr(data.lowest30)}</span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="ph-chart" role="img" aria-label={`Price went from ${inr(points[0].price)} to ${inr(price)}`}>
        <path d={d} fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={W - 4} cy={y(points[points.length - 1].price)} r="4" fill="#16a34a" />
      </svg>
      <div className="ph-axis">
        <span>{day(points[0].at)} · {inr(points[0].price)}</span>
        <span>Now · {inr(price)}</span>
      </div>
    </section>
  )
}

export default PriceHistory
