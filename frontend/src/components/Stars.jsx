import './Stars.css'

// Read-only stars. Partial values (4.3) fill part of the fifth star.
export function Stars({ value = 0, size = 16 }) {
  const pct = Math.max(0, Math.min(5, value)) * 20
  return (
    <span className="stars" style={{ fontSize: size }} role="img" aria-label={`${value} out of 5 stars`}>
      <span className="stars-back" aria-hidden="true">★★★★★</span>
      <span className="stars-front" style={{ width: `${pct}%` }} aria-hidden="true">★★★★★</span>
    </span>
  )
}

// Five buttons the buyer taps to pick a rating.
export function StarInput({ value, onChange }) {
  return (
    <div className="star-input" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          className={n <= value ? 'is-on' : ''}
          onClick={() => onChange(n)}
        >
          ★
        </button>
      ))}
    </div>
  )
}
