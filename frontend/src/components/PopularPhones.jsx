import { Link } from 'react-router-dom'
import { useLivePhones } from '../hooks/useLivePhones'
import PhoneCard from './PhoneCard'
import { CardSkeletons } from './Skeleton'
import { showcase } from '../utils/images'
import { usePhoneInsights } from '../hooks/usePhoneInsights'
import { useReveal } from '../hooks/useReveal'
import './PopularPhones.css'

function PopularPhones() {
  const { phones: all, loading, error } = useLivePhones('limit=30&sort=newest')
  const phones = showcase(all, 8)
  const insights = usePhoneInsights(phones)
  const reveal = useReveal()

  return (
    <section className="np-container popular" id="popular-phones" aria-labelledby="popular-heading">
      <div className="section-head">
        <div>
          <p className="section-eyebrow">JUST LISTED</p>
          <h2 id="popular-heading">Fresh on PocketPhone</h2>
        </div>
        <Link to="/phones" className="section-link">View all phones →</Link>
      </div>

      {loading && <CardSkeletons count={8} />}

      {!loading && (error || phones.length === 0) && (
        <div className="popular-empty" role="status">
          <h3>{error ? 'Could not load phones' : 'No phones available right now'}</h3>
          <p>{error ? 'Please check that the server is running and try again.' : 'Check back soon as new phones are listed.'}</p>
        </div>
      )}

      {!loading && phones.length > 0 && (
        <div ref={reveal} className="popular-grid stagger">
          {phones.map((phone) => (
            <PhoneCard key={phone._id} phone={phone} insight={insights[phone._id]} />
          ))}
        </div>
      )}
    </section>
  )
}

export default PopularPhones
