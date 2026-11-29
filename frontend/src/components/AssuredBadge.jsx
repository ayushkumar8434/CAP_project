import { ASSURED_POINTS } from './assuredPoints'
import './AssuredBadge.css'

function ShieldIcon({ size }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  )
}

// The small label that sits on top of a phone.
export function AssuredBadge({ size = 'md' }) {
  return (
    <span className={`assured assured--${size}`} title="PocketPhone Assured: price locked, one buyer per phone, cancel before dispatch, pay on delivery">
      <ShieldIcon size={size === 'sm' ? 11 : 14} />
      <span><b>Pocket</b>Phone <em>Assured</em></span>
    </span>
  )
}

// The full explanation, shown on the phone's own page.
export function AssuredInfo() {
  return (
    <section className="assured-info" aria-labelledby="assured-heading">
      <div className="assured-info-head">
        <span className="assured-info-icon"><ShieldIcon size={22} /></span>
        <div>
          <h2 id="assured-heading"><b>Pocket</b>Phone <em>Assured</em></h2>
          <p>What we stand behind when you buy here</p>
        </div>
      </div>
      <ul>
        {ASSURED_POINTS.map((p) => (
          <li key={p.title}>
            <strong>{p.title}</strong>
            <span>{p.text}</span>
          </li>
        ))}
      </ul>
      <p className="assured-info-note">
        Assured covers how you buy. It is not an inspection or a warranty on the phone, so check the photos, condition and seller before you order.
      </p>
    </section>
  )
}
