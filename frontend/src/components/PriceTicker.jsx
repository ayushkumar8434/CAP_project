import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { API_BASE_URL } from '../config'
import './PriceTicker.css'

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

// A scrolling strip of what phones can sell for. These are reference values for a phone in flawless
// condition ("up to"), not live market prices, and the strip says so.
function PriceTicker() {
  const [items, setItems] = useState([])

  useEffect(() => {
    let cancelled = false
    fetch(`${API_BASE_URL}/quotes/ticker`)
      .then((r) => r.json())
      .then((d) => !cancelled && d.success && setItems(d.items))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  if (items.length === 0) return null

  const row = items.map((i) => (
    <Link key={i.id} to={`/sell-quote?model=${encodeURIComponent(i.id)}`} className="tick-item" tabIndex={-1}>
      <b>{i.name}</b>
      <span>{i.storage}</span>
      <em>up to {inr(i.upTo)}</em>
    </Link>
  ))

  return (
    <section className="ticker" aria-label="What phones can sell for. Reference values for phones in flawless condition.">
      <div className="ticker-label">
        <span aria-hidden="true" />
        Sell value, up to
      </div>
      <div className="ticker-track" aria-hidden="true">
        <div className="ticker-row">{row}{row}</div>
      </div>
      {/* the same list as plain links, for keyboards and screen readers */}
      <ul className="ticker-sr">
        {items.slice(0, 8).map((i) => (
          <li key={i.id}><Link to={`/sell-quote?model=${encodeURIComponent(i.id)}`}>{i.name} {i.storage}, up to {inr(i.upTo)}</Link></li>
        ))}
      </ul>
    </section>
  )
}

export default PriceTicker
