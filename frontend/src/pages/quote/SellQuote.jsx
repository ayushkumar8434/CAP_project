import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { API_BASE_URL } from '../../config'
import { useCountUp } from '../../hooks/useCountUp'
import PhoneXray from '../../components/PhoneXray'
import './SellQuote.css'
import { usePageTitle } from '../../hooks/usePageTitle'

const DRAFT_KEY = 'quoteDraft'
const STEPS = ['Your phone', 'Condition', 'Your price', 'Pickup']

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

const emptyAnswers = {
  brand: '',
  modelId: '',
  storage: '',
  powersOn: true,
  screen: '',
  body: '',
  battery: '',
  warranty: '',
  age: '',
  faults: [],
  accessories: [],
}

function loadDraft() {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null')
  } catch {
    return null
  }
}

function SellQuote() {
  usePageTitle('Get an instant quote')
  const navigate = useNavigate()
  const [params] = useSearchParams()

  const [catalog, setCatalog] = useState(null)
  const [catalogError, setCatalogError] = useState('')
  const resumeDraft = params.get('resume') ? loadDraft() : null
  const [step, setStep] = useState(() => (resumeDraft?.result ? resumeDraft.step ?? 3 : 0))
  const [answers, setAnswers] = useState(() => {
    const draft = loadDraft()
    const modelId = params.get('model')
    return { ...emptyAnswers, ...(draft?.answers || {}), ...(modelId ? { modelId } : {}) }
  })
  const [result, setResult] = useState(() => resumeDraft?.result ?? null)
  const [calculating, setCalculating] = useState(false)
  const [hot, setHot] = useState(null)
  const [error, setError] = useState('')

  const [pickup, setPickup] = useState(() => {
    let name
    try {
      name = JSON.parse(localStorage.getItem('user') || '{}').name
    } catch {
      name = undefined
    }
    return { name: name || '', phone: '', address: '', city: '', pincode: '', date: '', slot: '' }
  })
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(null)

  const loggedIn = Boolean(localStorage.getItem('authToken') && localStorage.getItem('user'))

  // Load the catalog once.
  useEffect(() => {
    fetch(`${API_BASE_URL}/quotes/catalog`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.success) throw new Error()
        setCatalog(d)
      })
      .catch(() => setCatalogError('Could not load the phone list. Please check the server and try again.'))
  }, [])

  const brandFromModel = useMemo(() => {
    if (!catalog || !answers.modelId) return ''
    return Object.keys(catalog.brands).find((b) => catalog.brands[b].some((m) => m.id === answers.modelId)) || ''
  }, [catalog, answers.modelId])
  const brand = answers.brand || brandFromModel
  const models = useMemo(() => (catalog && brand ? catalog.brands[brand] || [] : []), [catalog, brand])
  const selectedModel = models.find((m) => m.id === answers.modelId)

  const set = (key, value) => setAnswers((a) => ({ ...a, [key]: value }))
  const toggle = (key, value) =>
    setAnswers((a) => ({ ...a, [key]: a[key].includes(value) ? a[key].filter((v) => v !== value) : [...a[key], value] }))

  const phoneStepReady = brand && answers.modelId && answers.storage
  const questionKeys = ['screen', 'body', 'battery', 'warranty', 'age']
  const unanswered = answers.powersOn ? questionKeys.filter((k) => !answers[k]).length : 0

  // Running price shown while the seller answers. Unanswered questions count as "best case".
  const [live, setLive] = useState(null)
  const liveKey = JSON.stringify([step, answers])
  useEffect(() => {
    if (step !== 1 || !answers.modelId || !answers.storage) return undefined
    let cancelled = false
    const best = { screen: 'flawless', body: 'perfect', battery: 'excellent', warranty: 'expired', age: '0-1' }
    const timer = setTimeout(() => {
      const body = { ...answers }
      for (const k of questionKeys) if (!body[k]) body[k] = best[k]
      fetch(`${API_BASE_URL}/quotes/estimate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
        .then((r) => r.json())
        .then((d) => {
          if (!cancelled) setLive(d.success ? d.quote.amount : null)
        })
        .catch(() => {})
    }, 200)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveKey])

  const shownPrice = useCountUp(result?.quote?.amount ?? 0, 900)
  const shownLive = useCountUp(live ?? 0, 450)

  const conditionReady =
    !answers.powersOn || (answers.screen && answers.body && answers.battery && answers.warranty && answers.age)

  async function getPrice() {
    setError('')
    setCalculating(true)
    try {
      const res = await fetch(`${API_BASE_URL}/quotes/estimate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(answers),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not calculate the price.')
      setResult(data)
      setStep(2)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      setError(e.message)
    } finally {
      setCalculating(false)
    }
  }

  function goToPickup() {
    if (!loggedIn) {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ answers, result, step: 3 }))
      navigate('/login', { state: { from: '/sell-quote?resume=1' } })
      return
    }
    setStep(3)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function submitPickup(e) {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const res = await fetch(`${API_BASE_URL}/sell-requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('authToken')}` },
        body: JSON.stringify({ ...answers, pickup }),
      })
      const data = await res.json()
      if (res.status === 401) {
        navigate('/login', { state: { from: '/sell-quote?resume=1' } })
        return
      }
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not schedule the pickup.')
      sessionStorage.removeItem(DRAFT_KEY)
      setDone(data.request)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const dateBounds = useMemo(() => {
    const fmt = (d) => d.toISOString().slice(0, 10)
    const min = new Date()
    min.setDate(min.getDate() + 1)
    const max = new Date()
    max.setDate(max.getDate() + 14)
    return { min: fmt(min), max: fmt(max) }
  }, [])

  if (catalogError) {
    return (
      <main className="quote-page">
        <div className="quote-inner quote-card">
          <h1>Instant Quote</h1>
          <p className="quote-error">{catalogError}</p>
        </div>
      </main>
    )
  }

  if (done) {
    return (
      <main className="quote-page">
        <div className="quote-inner quote-card quote-done">
          <div className="quote-done-icon" aria-hidden="true">✓</div>
          <h1>Pickup scheduled</h1>
          <p>
            We will collect your <strong>{done.model}</strong> on <strong>{done.pickup.date}</strong> between{' '}
            <strong>{done.pickup.slot}</strong>. Your offer is <strong>{inr(done.quote.amount)}</strong>, final after the
            phone is checked at pickup.
          </p>
          <div className="quote-actions">
            <Link to="/sell-requests" className="np-button np-button--primary">Track my request</Link>
            <Link to="/" className="np-button np-button--secondary">Back to home</Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="quote-page">
      <div className="quote-inner">
        <header className="quote-head">
          <p className="quote-eyebrow">INSTANT QUOTE</p>
          <h1>What is your phone worth?</h1>
          <p>Answer a few questions. See exactly how every rupee is calculated. No sign-up needed to get a price.</p>
        </header>

        <ol className="quote-steps" aria-label="Progress">
          {STEPS.map((label, i) => (
            <li key={label} className={i === step ? 'is-current' : i < step ? 'is-done' : ''}>
              <span>{i < step ? '✓' : i + 1}</span>
              {label}
            </li>
          ))}
        </ol>

        {!catalog && <p className="quote-loading">Loading phones...</p>}

        {catalog && step === 0 && (
          <section className="quote-card step-in">
            <h2>Which phone do you have?</h2>
            <div className="quote-field">
              <label htmlFor="q-brand">Brand</label>
              <select
                id="q-brand"
                value={brand}
                onChange={(e) => setAnswers((a) => ({ ...a, brand: e.target.value, modelId: '', storage: '' }))}
              >
                <option value="">Select brand</option>
                {Object.keys(catalog.brands).map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div className="quote-field">
              <label htmlFor="q-model">Model</label>
              <select
                id="q-model"
                value={answers.modelId}
                disabled={!brand}
                onChange={(e) => setAnswers((a) => ({ ...a, modelId: e.target.value, storage: '' }))}
              >
                <option value="">Select model</option>
                {models.map((m) => (
                  <option key={m.id} value={m.id}>{m.name} ({m.year})</option>
                ))}
              </select>
            </div>
            <div className="quote-field">
              <span className="quote-label">Storage</span>
              <div className="quote-chips">
                {(selectedModel?.storages || []).map((s) => (
                  <button
                    type="button"
                    key={s}
                    className={`quote-chip${answers.storage === s ? ' is-on' : ''}`}
                    onClick={() => set('storage', s)}
                  >
                    {s}
                  </button>
                ))}
                {!selectedModel && <span className="quote-hint">Choose a model first</span>}
              </div>
            </div>
            <div className="quote-actions">
              <button type="button" className="np-button np-button--primary" disabled={!phoneStepReady} onClick={() => setStep(1)}>
                Continue
              </button>
            </div>
          </section>
        )}

        {catalog && (step === 1 || (step === 2 && result)) && (
          <div className="quote-split">
            <aside className="quote-split-phone">
              <PhoneXray answers={answers} hot={hot} onHot={setHot} name={selectedModel?.name} />
              {step === 2 && <p className="quote-split-hint">Point at a line in the price to see which part of your phone it is about.</p>}
            </aside>
            <div className="quote-split-main">
        {catalog && step === 1 && (
          <section className="quote-card step-in">
            <h2>Tell us about its condition</h2>
            <div className="quote-field">
              <span className="quote-label">Does the phone switch on?</span>
              <div className="quote-chips">
                <button type="button" className={`quote-chip${answers.powersOn ? ' is-on' : ''}`} onClick={() => set('powersOn', true)}>Yes</button>
                <button type="button" className={`quote-chip${!answers.powersOn ? ' is-on' : ''}`} onClick={() => set('powersOn', false)}>No</button>
              </div>
            </div>

            {answers.powersOn &&
              Object.entries(catalog.questions).map(([key, q]) => (
                <div className="quote-field" key={key}>
                  <span className="quote-label">{q.label}</span>
                  <div className="quote-chips">
                    {q.options.map((o) => (
                      <button
                        type="button"
                        key={o.value}
                        className={`quote-chip${answers[key] === o.value ? ' is-on' : ''}`}
                        onClick={() => set(key, o.value)}
                      >
                        {o.text}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

            {answers.powersOn && (
              <>
                <div className="quote-field">
                  <span className="quote-label">Any of these problems? (select all that apply)</span>
                  <div className="quote-chips">
                    {catalog.faults.map((f) => (
                      <button
                        type="button"
                        key={f.value}
                        className={`quote-chip${answers.faults.includes(f.value) ? ' is-on' : ''}`}
                        onClick={() => toggle('faults', f.value)}
                      >
                        {f.text}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="quote-field">
                  <span className="quote-label">What comes with it?</span>
                  <div className="quote-chips">
                    {catalog.accessories.map((a) => (
                      <button
                        type="button"
                        key={a.value}
                        className={`quote-chip${answers.accessories.includes(a.value) ? ' is-on' : ''}`}
                        onClick={() => toggle('accessories', a.value)}
                      >
                        {a.text}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {live != null && (
              <div className="quote-live" aria-live="polite">
                <div>
                  <small>{unanswered > 0 ? 'Your price so far, up to' : 'Your price'}</small>
                  <strong>{inr(shownLive)}</strong>
                </div>
                <span>
                  {unanswered > 0
                    ? `${unanswered} ${unanswered === 1 ? 'question' : 'questions'} left. It can only go down from here.`
                    : 'All answered. Tap "Get my price" for the full breakdown.'}
                </span>
              </div>
            )}
            {error && <p className="quote-error" role="alert">{error}</p>}
            <div className="quote-actions">
              <button type="button" className="np-button np-button--secondary" onClick={() => setStep(0)}>Back</button>
              <button type="button" className="np-button np-button--primary" disabled={!conditionReady || calculating} onClick={getPrice}>
                {calculating ? 'Calculating...' : 'Get my price'}
              </button>
            </div>
          </section>
        )}

        {catalog && step === 2 && result && (
          <section className="quote-card step-in">
            <p className="quote-result-label">
              Your {result.quote.model.name} ({result.quote.storage}) is worth
            </p>
            <p className="quote-price">{inr(shownPrice)}</p>
            <p className="quote-range">
              Final offer is confirmed after a quick check at pickup. It can be as low as {inr(result.quote.min)} if the
              phone is in worse shape than described.
            </p>

            <h3>Where every rupee comes from</h3>
            <ul className="quote-breakdown">
              {result.quote.breakdown.map((line, i) => (
                <li
                  key={i}
                  className={`is-${line.kind}${line.zone && hot === line.zone ? ' is-hot' : ''}`}
                  onMouseEnter={() => line.zone && setHot(line.zone)}
                  onMouseLeave={() => setHot(null)}
                  onClick={() => line.zone && setHot((h) => (h === line.zone ? null : line.zone))}
                  tabIndex={line.zone ? 0 : undefined}
                  onFocus={() => line.zone && setHot(line.zone)}
                  onBlur={() => setHot(null)}
                >
                  <span>{line.label}</span>
                  <strong>
                    {line.amount > 0 && line.kind !== 'base' ? '+' : ''}
                    {inr(line.amount)}
                  </strong>
                </li>
              ))}
              <li className="is-total">
                <span>Your offer</span>
                <strong>{inr(result.quote.amount)}</strong>
              </li>
            </ul>

            {result.market ? (
              <div className="quote-compare">
                <div>
                  <p className="quote-compare-title">Sell now</p>
                  <p className="quote-compare-price">{inr(result.quote.amount)}</p>
                  <p className="quote-hint">Free pickup. Paid after the check.</p>
                </div>
                <div>
                  <p className="quote-compare-title">List it yourself</p>
                  <p className="quote-compare-price">~{inr(result.market.median)}</p>
                  <p className="quote-hint">
                    Median of {result.market.count} similar phone{result.market.count > 1 ? 's' : ''} listed on PocketPhone.
                    You wait for a buyer.
                  </p>
                </div>
              </div>
            ) : null}
            <p className="quote-hint quote-list-link">
              Prefer to wait for a better price? <Link to="/sell">List it yourself on PocketPhone</Link>.
            </p>

            <div className="quote-actions">
              <button type="button" className="np-button np-button--secondary" onClick={() => setStep(1)}>Change answers</button>
              <button type="button" className="np-button np-button--primary" onClick={goToPickup}>
                {loggedIn ? 'Schedule free pickup' : 'Log in to schedule pickup'}
              </button>
            </div>
            <p className="quote-hint quote-disclaimer">
              Estimates use reference values and your answers. They are not a guaranteed price.
            </p>
          </section>
        )}
            </div>
          </div>
        )}

        {catalog && step === 3 && result && (
          <form className="quote-card step-in" onSubmit={submitPickup}>
            <h2>Where should we pick it up?</h2>
            <p className="quote-hint">Offer: {inr(result.quote.amount)} for {result.quote.model.name} ({result.quote.storage})</p>
            <div className="quote-grid">
              <div className="quote-field">
                <label htmlFor="p-name">Full name</label>
                <input id="p-name" required value={pickup.name} onChange={(e) => setPickup({ ...pickup, name: e.target.value })} />
              </div>
              <div className="quote-field">
                <label htmlFor="p-phone">Mobile number</label>
                <input id="p-phone" required inputMode="numeric" pattern="[0-9]{10}" placeholder="10 digits" value={pickup.phone} onChange={(e) => setPickup({ ...pickup, phone: e.target.value })} />
              </div>
            </div>
            <div className="quote-field">
              <label htmlFor="p-address">Address</label>
              <textarea id="p-address" required rows="2" value={pickup.address} onChange={(e) => setPickup({ ...pickup, address: e.target.value })} />
            </div>
            <div className="quote-grid">
              <div className="quote-field">
                <label htmlFor="p-city">City</label>
                <input id="p-city" required value={pickup.city} onChange={(e) => setPickup({ ...pickup, city: e.target.value })} />
              </div>
              <div className="quote-field">
                <label htmlFor="p-pin">PIN code</label>
                <input id="p-pin" required inputMode="numeric" pattern="[0-9]{6}" placeholder="6 digits" value={pickup.pincode} onChange={(e) => setPickup({ ...pickup, pincode: e.target.value })} />
              </div>
            </div>
            <div className="quote-grid">
              <div className="quote-field">
                <label htmlFor="p-date">Pickup date</label>
                <input id="p-date" type="date" required min={dateBounds.min} max={dateBounds.max} value={pickup.date} onChange={(e) => setPickup({ ...pickup, date: e.target.value })} />
              </div>
              <div className="quote-field">
                <label htmlFor="p-slot">Time slot</label>
                <select id="p-slot" required value={pickup.slot} onChange={(e) => setPickup({ ...pickup, slot: e.target.value })}>
                  <option value="">Select a slot</option>
                  {catalog.slots.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
            {error && <p className="quote-error" role="alert">{error}</p>}
            <div className="quote-actions">
              <button type="button" className="np-button np-button--secondary" onClick={() => setStep(2)}>Back</button>
              <button type="submit" className="np-button np-button--primary" disabled={submitting}>
                {submitting ? 'Scheduling...' : 'Confirm pickup'}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  )
}

export default SellQuote
