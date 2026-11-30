import { useReveal } from '../hooks/useReveal'
import './TrustStrip.css'

const ITEMS = [
  { icon: 'M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a1.8 1.8 0 1 0 0-.01M17 19a1.8 1.8 0 1 0 0-.01', title: 'Free doorstep pickup', text: 'When you sell, we come to you' },
  { icon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', title: 'Price explained', text: 'Every deduction shown line by line' },
  { icon: 'M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6zM9 12l2 2 4-4', title: 'Fair-price check', text: 'Compared with similar phones' },
  { icon: 'M3 7h18v10H3zM12 12m-2.5 0a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M6 10v.01M18 14v.01', title: 'Cash on delivery', text: 'Pay when the phone reaches you' },
]

function TrustStrip() {
  const reveal = useReveal()
  return (
    <section className="trust" aria-label="Why PocketPhone">
      <ul ref={reveal} className="np-container trust-list stagger">
        {ITEMS.map((i) => (
          <li key={i.title}>
            <span className="trust-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={i.icon} />
              </svg>
            </span>
            <span>
              <strong>{i.title}</strong>
              <small>{i.text}</small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default TrustStrip
