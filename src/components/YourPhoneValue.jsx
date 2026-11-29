import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { API_BASE_URL } from '../config'
import './YourPhoneValue.css'

// A sample receipt, so visitors see what "every rupee explained" means before they try it.
const SAMPLE = [
  ['iPhone 13 128GB in flawless condition', '₹33,000', 'base'],
  ['Screen: Minor scratches', '-₹1,000', 'down'],
  ['Battery health: 80% to 90%', '-₹1,300', 'down'],
  ['Phone age: 1 to 2 years', '-₹1,000', 'down'],
  ['Original box included', '+₹500', 'up'],
]

function YourPhoneValue() {
  const navigate = useNavigate()
  const [catalog, setCatalog] = useState(null)
  const [brand, setBrand] = useState('')
  const [modelId, setModelId] = useState('')

  useEffect(() => {
    fetch(`${API_BASE_URL}/quotes/catalog`)
      .then((r) => r.json())
      .then((d) => d.success && setCatalog(d.brands))
      .catch(() => {})
  }, [])

  const models = useMemo(() => (catalog && brand ? catalog[brand] || [] : []), [catalog, brand])

  function go(e) {
    e.preventDefault()
    navigate(modelId ? `/sell-quote?model=${encodeURIComponent(modelId)}` : '/sell-quote')
  }

  return (
    <section className="np-container value" id="sell-quote" aria-labelledby="value-heading">
      <div className="value-panel">
        <div className="value-copy">
          <p className="value-eyebrow">SELL YOUR OLD PHONE</p>
          <h2 id="value-heading">See exactly how your price is worked out.</h2>
          <p>
            No black box. Tell us about your phone and we show every addition and deduction, then book a free pickup.
          </p>
          <form className="value-widget" onSubmit={go}>
            <select aria-label="Brand" value={brand} disabled={!catalog} onChange={(e) => { setBrand(e.target.value); setModelId('') }}>
              <option value="">{catalog ? 'Select brand' : 'Loading...'}</option>
              {catalog && Object.keys(catalog).map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
            <select aria-label="Model" value={modelId} disabled={!brand} onChange={(e) => setModelId(e.target.value)}>
              <option value="">Select model</option>
              {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <button type="submit" className="value-button">Get instant price</button>
          </form>
          <ul className="value-points">
            <li>Free doorstep pickup</li>
            <li>See the price before you sign up</li>
            <li>Compare with listing it yourself</li>
          </ul>
        </div>

        <div className="value-receipt" aria-label="Example price breakdown">
          <p className="value-receipt-title">Example quote</p>
          <ul>
            {SAMPLE.map(([label, amount, kind]) => (
              <li key={label} className={`is-${kind}`}>
                <span>{label}</span>
                <strong>{amount}</strong>
              </li>
            ))}
            <li className="is-total">
              <span>Your offer</span>
              <strong>₹30,200</strong>
            </li>
          </ul>
          <p className="value-receipt-note">Illustrative example. Your price depends on your phone.</p>
        </div>
      </div>
    </section>
  )
}

export default YourPhoneValue
