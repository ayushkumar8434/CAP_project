import { Link } from 'react-router-dom'
import { useReveal } from '../hooks/useReveal'
import './BrandSection.css'

const BRANDS = [
  { name: 'Apple', mark: 'A', color: '#111827' },
  { name: 'Samsung', mark: 'S', color: '#1d4ed8' },
  { name: 'OnePlus', mark: '1+', color: '#b91c1c' },
  { name: 'Google', mark: 'G', color: '#15803d' },
  { name: 'Xiaomi', mark: 'Mi', color: '#9a3412' },
  { name: 'Vivo', mark: 'V', color: '#2563eb' },
  { name: 'Oppo', mark: 'O', color: '#15803d' },
  { name: 'Realme', mark: 'R', color: '#a16207' },
  { name: 'Nothing', mark: 'N', color: '#374151' },
  { name: 'Motorola', mark: 'M', color: '#0369a1' },
]

function BrandSection() {
  const reveal = useReveal()
  return (
    <section className="np-container brands" aria-labelledby="brand-heading">
      <div className="section-head">
        <div>
          <p className="section-eyebrow">SHOP BY BRAND</p>
          <h2 id="brand-heading">Pick your favourite brand</h2>
        </div>
        <Link to="/phones" className="section-link">All phones →</Link>
      </div>
      <ul ref={reveal} className="brand-grid stagger">
        {BRANDS.map((b) => (
          <li key={b.name}>
            <Link to={`/phones?brand=${encodeURIComponent(b.name)}`} className="brand-tile">
              <span className="brand-mark" style={{ '--brand': b.color }} aria-hidden="true">{b.mark}</span>
              <span className="brand-name">{b.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default BrandSection
