import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../config'
import './PriceMeter.css'

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

const VERDICTS = {
  great: { label: 'Great price', note: 'below' },
  fair: { label: 'Fair price', note: 'close to' },
  high: { label: 'Priced high', note: 'above' },
}

// Shows how a listing's price compares with similar phones.
function PriceMeter({ phoneId, price }) {
  const [insight, setInsight] = useState(null)

  useEffect(() => {
    let cancelled = false
    fetch(`${API_BASE_URL}/phones/${phoneId}/insights`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setInsight(d.success ? d.insight : null)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [phoneId])

  if (!insight) return null
  const v = VERDICTS[insight.verdict]
  // Position of this price on a bar from 70% to 130% of the typical price.
  const pos = Math.min(100, Math.max(0, ((price / insight.median - 0.7) / 0.6) * 100))
  const source =
    insight.basis === 'listings'
      ? `${insight.count} similar ${insight.count === 1 ? 'listing' : 'listings'} on PocketPhone`
      : 'our reference value for this model and condition (an estimate)'

  return (
    <div className={`pm pm--${insight.verdict}`}>
      <div className="pm-head">
        <strong>{v.label}</strong>
        <span>
          {Math.abs(insight.diffPercent)}% {v.note} typical
        </span>
      </div>
      <div className="pm-bar" aria-hidden="true">
        <span className="pm-zone pm-zone--great" />
        <span className="pm-zone pm-zone--fair" />
        <span className="pm-zone pm-zone--high" />
        <span className="pm-pin" style={{ left: `${pos}%` }} />
      </div>
      <p className="pm-foot">
        Typical price: {inr(insight.low)} to {inr(insight.high)}. Based on {source}.
      </p>
    </div>
  )
}

export default PriceMeter
