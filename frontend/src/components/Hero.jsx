import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { API_BASE_URL } from '../config'
import { firstImage, PLACEHOLDER_IMAGE } from '../utils/images'
import { AssuredBadge } from './AssuredBadge'
import './Hero.css'

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

// Shown left to right in the hero.
const HERO_BRANDS = ['Oppo', 'Vivo', 'Apple']

const BUDGETS = [
  { label: 'Under ₹15,000', max: 15000 },
  { label: '₹15,000 - ₹30,000', min: 15000, max: 30000 },
  { label: '₹30,000 - ₹60,000', min: 30000, max: 60000 },
  { label: 'Above ₹60,000', min: 60000 },
]

// The brand signature: a price receipt that "prints" line by line.
const RECEIPT = [
  ['iPhone 13 128GB, flawless', '₹33,000', 'base'],
  ['Screen: minor scratches', '-₹1,000', 'down'],
  ['Battery health 80-90%', '-₹1,300', 'down'],
  ['Original box included', '+₹500', 'up'],
]

function Receipt() {
  return (
    <aside className="receipt" aria-label="Example price breakdown">
      <p className="receipt-title">Every rupee explained</p>
      <ul>
        {RECEIPT.map(([label, amount, kind], i) => (
          <li key={label} className={`is-${kind}`} style={{ '--i': i }}>
            <span>{label}</span>
            <strong>{amount}</strong>
          </li>
        ))}
        <li className="is-total" style={{ '--i': RECEIPT.length }}>
          <span>Your offer</span>
          <strong>₹31,200</strong>
        </li>
      </ul>
      <p className="receipt-note">Example</p>
    </aside>
  )
}

function Hero() {
  const navigate = useNavigate()
  const spotlight = (e) => {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty('--sx', `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty('--sy', `${e.clientY - r.top}px`)
  }
  const [tab, setTab] = useState('sell')
  const [catalog, setCatalog] = useState(null)
  const [brand, setBrand] = useState('')
  const [modelId, setModelId] = useState('')
  const [featured, setFeatured] = useState([])
  const [query, setQuery] = useState('')

  useEffect(() => {
    fetch(`${API_BASE_URL}/quotes/catalog`)
      .then((r) => r.json())
      .then((d) => d.success && setCatalog(d.brands))
      .catch(() => {})
    // One phone with a real photo from each of three brands.
    Promise.all(
      HERO_BRANDS.map((brand) =>
        fetch(`${API_BASE_URL}/phones?brand=${encodeURIComponent(brand)}&limit=20&sort=newest`)
          .then((r) => r.json())
          .then((d) => (d.success ? d.phones.find((p) => p.images?.length && p.status === 'available') : null))
          .catch(() => null),
      ),
    ).then((found) => setFeatured(found.filter(Boolean)))
  }, [])

  const models = useMemo(() => (catalog && brand ? catalog[brand] || [] : []), [catalog, brand])

  function submitSell(e) {
    e.preventDefault()
    navigate(modelId ? `/sell-quote?model=${encodeURIComponent(modelId)}` : '/sell-quote')
  }

  function submitBuy(e) {
    e.preventDefault()
    const q = query.trim()
    navigate(q ? `/phones?q=${encodeURIComponent(q)}` : '/phones')
  }

  const budgetLink = (b) => {
    const p = new URLSearchParams()
    if (b.min) p.set('minPrice', b.min)
    if (b.max) p.set('maxPrice', b.max)
    return `/phones?${p}`
  }

  return (
    <section className="hero" onPointerMove={spotlight}>
      <div className="hero-glow" aria-hidden="true" />
      <div className="np-container hero-grid">
        <div className="hero-copy">
          <p className="hero-pill">
            <span aria-hidden="true" /> Buy and sell pre-owned phones
          </p>
          <h1 className="hero-title">
            Sell your old phone.
            <span>Buy a better one.</span>
          </h1>
          <p className="hero-description">
            Get an instant price with every rupee explained. Or shop pre-owned phones with a fair-price check built in.
          </p>

          <div className="hero-card">
            <div className="hero-tabs" role="tablist" aria-label="What do you want to do?">
              <button type="button" role="tab" aria-selected={tab === 'sell'} className={tab === 'sell' ? 'is-on' : ''} onClick={() => setTab('sell')}>
                Sell my phone
              </button>
              <button type="button" role="tab" aria-selected={tab === 'buy'} className={tab === 'buy' ? 'is-on' : ''} onClick={() => setTab('buy')}>
                Buy a phone
              </button>
            </div>

            {tab === 'sell' ? (
              <form className="hero-form" onSubmit={submitSell}>
                <div className="hero-row">
                  <select aria-label="Brand" value={brand} disabled={!catalog} onChange={(e) => { setBrand(e.target.value); setModelId('') }}>
                    <option value="">{catalog ? 'Select brand' : 'Loading...'}</option>
                    {catalog && Object.keys(catalog).map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                  <select aria-label="Model" value={modelId} disabled={!brand} onChange={(e) => setModelId(e.target.value)}>
                    <option value="">Select model</option>
                    {models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </div>
                <button type="submit" className="hero-submit">Get instant price</button>
                <p className="hero-note">Free pickup. No sign-up needed to see your price.</p>
              </form>
            ) : (
              <form className="hero-form" onSubmit={submitBuy}>
                <input
                  type="search"
                  aria-label="Search phones"
                  placeholder="Search by model, e.g. Galaxy S24"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button type="submit" className="hero-submit">Search phones</button>
                <div className="hero-chips">
                  {BUDGETS.map((b) => (
                    <Link key={b.label} to={budgetLink(b)}>{b.label}</Link>
                  ))}
                </div>
              </form>
            )}
          </div>
        </div>

        <div className="hero-visual" aria-label="Phones available now">
          {featured.length > 0 ? (
            <>
              {featured.map((p, i) => (
                <Link key={p._id} to={`/phones/${p._id}`} className={`hero-phone hero-phone--${i + 1}`}>
                  <span className="hero-phone-assured"><AssuredBadge size="sm" /></span>
                  <img src={firstImage(p)} alt={p.title} onError={(e) => { e.currentTarget.src = PLACEHOLDER_IMAGE }} />
                  <span className="hero-phone-info">
                    <strong>{p.title}</strong>
                    <em>{inr(p.price)}</em>
                  </span>
                </Link>
              ))}
              <span className="hero-badge hero-badge--top">✓ Built-in fair-price check</span>
              <Receipt />
            </>
          ) : (
            <div className="hero-empty" aria-hidden="true" />
          )}
        </div>
      </div>
    </section>
  )
}

export default Hero
