import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { API_BASE_URL } from '../config'
import './TradeUp.css'

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

// Three simple descriptions of the old phone, mapped to the full quote answers on the server.
const SHAPES = [
  { id: 'great', label: 'Like new', answers: { screen: 'flawless', body: 'perfect', battery: 'excellent', age: '1-2' } },
  { id: 'good', label: 'Some wear', answers: { screen: 'scratches', body: 'dents', battery: 'good', age: '2-3' } },
  { id: 'worn', label: 'Worn out', answers: { screen: 'cracked', body: 'major', battery: 'weak', age: '3+' } },
]

// "Sell your old phone, pay less for this one." An estimate, not a deal: nothing is applied at checkout.
function TradeUp({ price }) {
  const [open, setOpen] = useState(false)
  const [catalog, setCatalog] = useState(null)
  const [brand, setBrand] = useState('')
  const [modelId, setModelId] = useState('')
  const [storage, setStorage] = useState('')
  const [shape, setShape] = useState('good')
  const [estimate, setEstimate] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open || catalog) return
    fetch(`${API_BASE_URL}/quotes/catalog`)
      .then((r) => r.json())
      .then((d) => d.success && setCatalog(d.brands))
      .catch(() => {})
  }, [open, catalog])

  const models = useMemo(() => (catalog && brand ? catalog[brand] || [] : []), [catalog, brand])
  const storages = models.find((m) => m.id === modelId)?.storages || []

  useEffect(() => {
    if (!modelId || !storage) return undefined
    let cancelled = false
    const answers = SHAPES.find((s) => s.id === shape).answers
    const timer = setTimeout(() => {
      setBusy(true)
      fetch(`${API_BASE_URL}/quotes/estimate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ modelId, storage, powersOn: true, warranty: 'expired', faults: [], accessories: [], ...answers }),
      })
        .then((r) => r.json())
        .then((d) => !cancelled && setEstimate(d.success ? d.quote.amount : null))
        .catch(() => !cancelled && setEstimate(null))
        .finally(() => !cancelled && setBusy(false))
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [modelId, storage, shape])

  const show = modelId && storage && estimate != null
  const net = show ? Math.max(0, price - estimate) : null

  return (
    <section className="tu">
      <button type="button" className="tu-head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="tu-icon" aria-hidden="true">⇄</span>
        <span>
          <strong>Trade up</strong>
          <small>Sell your old phone and see what this one would really cost you</small>
        </span>
        <span className="tu-caret" aria-hidden="true">{open ? '−' : '+'}</span>
      </button>

      {open && (
        <div className="tu-body">
          <div className="tu-row">
            <select aria-label="Your old phone's brand" value={brand} disabled={!catalog}
              onChange={(e) => { setBrand(e.target.value); setModelId(''); setStorage(''); setEstimate(null) }}>
              <option value="">{catalog ? 'Brand' : 'Loading...'}</option>
              {catalog && Object.keys(catalog).map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
            <select aria-label="Your old phone's model" value={modelId} disabled={!brand}
              onChange={(e) => { setModelId(e.target.value); setStorage(''); setEstimate(null) }}>
              <option value="">Model</option>
              {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <select aria-label="Storage" value={storage} disabled={!modelId}
              onChange={(e) => { setStorage(e.target.value); setEstimate(null) }}>
              <option value="">Storage</option>
              {storages.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          <div className="tu-shapes" role="radiogroup" aria-label="Condition of your old phone">
            {SHAPES.map((s) => (
              <button key={s.id} type="button" role="radio" aria-checked={shape === s.id}
                className={shape === s.id ? 'is-on' : ''} onClick={() => { setShape(s.id); setEstimate(null) }}>
                {s.label}
              </button>
            ))}
          </div>

          {busy && <p className="tu-hint">Working it out...</p>}

          {show && !busy && (
            <div className="tu-result">
              <div className="tu-sum">
                <span>This phone</span><strong>{inr(price)}</strong>
              </div>
              <div className="tu-sum tu-minus">
                <span>Your old phone, about</span><strong>-{inr(estimate)}</strong>
              </div>
              <div className="tu-sum tu-net">
                <span>You would pay about</span><strong>{inr(net)}</strong>
              </div>
              <p className="tu-hint">
                An estimate only. You sell your phone first and buy this one separately.{' '}
                <Link to={`/sell-quote?model=${encodeURIComponent(modelId)}`}>Get your exact price</Link>
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

export default TradeUp
