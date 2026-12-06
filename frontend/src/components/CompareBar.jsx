import { Link, useLocation } from 'react-router-dom'
import { imageUrl, PLACEHOLDER_IMAGE } from '../utils/images'
import { clearCompare, removeFromCompare, useCompareList } from '../utils/compareStore'
import './CompareBar.css'

// A bar at the bottom of the screen while phones are picked for comparing.
function CompareBar() {
  const list = useCompareList()
  const { pathname } = useLocation()
  if (list.length === 0 || pathname === '/compare' || pathname === '/login') return null
  return (
    <div className="cb" role="region" aria-label="Phones to compare">
      <ul className="cb-list">
        {list.map((p) => (
          <li key={p._id}>
            <img src={imageUrl(p.image)} alt="" onError={(e) => { e.currentTarget.src = PLACEHOLDER_IMAGE }} />
            <span>{p.title}</span>
            <button type="button" aria-label={`Remove ${p.title}`} onClick={() => removeFromCompare(p._id)}>×</button>
          </li>
        ))}
      </ul>
      <div className="cb-actions">
        <button type="button" className="cb-clear" onClick={clearCompare}>Clear</button>
        {list.length >= 2 ? (
          <Link to={`/compare?ids=${list.map((p) => p._id).join(',')}`} className="np-button np-button--primary">
            Compare {list.length}
          </Link>
        ) : (
          <span className="cb-hint">Pick one more phone</span>
        )}
      </div>
    </div>
  )
}

export default CompareBar
