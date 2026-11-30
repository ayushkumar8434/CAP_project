import { Link } from 'react-router-dom'
import { useLivePhones } from '../hooks/useLivePhones'
import PhoneCard from './PhoneCard'
import { CardSkeletons } from './Skeleton'
import { showcase } from '../utils/images'
import { usePhoneInsights } from '../hooks/usePhoneInsights'
import { useReveal } from '../hooks/useReveal'
import './TodaysDrops.css'

function TodaysDrops() {
  const { phones: all, loading, error } = useLivePhones('limit=30&sort=price_asc')
  const phones = showcase(all, 4)
  const insights = usePhoneInsights(phones)
  const reveal = useReveal()

  return (
    <section className="drops" aria-labelledby="drops-heading">
      <div className="np-container">
        <div className="section-head">
          <div>
            <p className="section-eyebrow drops-eyebrow">BEST PRICES</p>
            <h2 id="drops-heading" className="drops-title">Lowest-priced phones right now</h2>
          </div>
          <Link to="/phones?sort=price_asc" className="section-link drops-link">See more deals →</Link>
        </div>

        {loading && <CardSkeletons count={4} className="skel-grid--dark" />}
        {!loading && (error || phones.length === 0) && (
          <p className="drops-status">{error ? 'Could not load offers. Please try again shortly.' : 'New phones will appear here.'}</p>
        )}

        {!loading && phones.length > 0 && (
          <div ref={reveal} className="drops-grid stagger">
            {phones.map((phone) => (
              <div key={phone._id} className="drops-item">
                <span className="drops-badge">Best price</span>
                <PhoneCard phone={phone} insight={insights[phone._id]} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

export default TodaysDrops
