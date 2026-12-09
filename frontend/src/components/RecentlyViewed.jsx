import { Link } from 'react-router-dom'
import { imageUrl, PLACEHOLDER_IMAGE } from '../utils/images'
import { getRecent } from '../utils/recent'
import './RecentlyViewed.css'

const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

// A strip of phones the user looked at before, so they can get back to them quickly.
function RecentlyViewed() {
  const list = getRecent()
  if (list.length === 0) return null
  return (
    <section className="rv" aria-label="Recently viewed phones">
      <h2>Recently viewed</h2>
      <ul>
        {list.map((p) => (
          <li key={p._id}>
            <Link to={`/phones/${p._id}`}>
              <img src={imageUrl(p.image)} alt="" loading="lazy" onError={(e) => { e.currentTarget.src = PLACEHOLDER_IMAGE }} />
              <span>{p.title}</span>
              <strong>{inr(p.price)}</strong>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default RecentlyViewed
