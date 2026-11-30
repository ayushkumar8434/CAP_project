import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../config'
import { usePhoneInsights } from '../hooks/usePhoneInsights'
import PhoneCard from './PhoneCard'
import './SimilarPhones.css'

// "More phones in this budget": other available phones close in price, same brand first.
function SimilarPhones({ phoneId }) {
  const [phones, setPhones] = useState([])
  const insights = usePhoneInsights(phones)

  useEffect(() => {
    let cancelled = false
    fetch(`${API_BASE_URL}/phones/${phoneId}/similar`)
      .then((r) => r.json())
      .then((d) => !cancelled && setPhones(d.success ? d.phones : []))
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [phoneId])

  if (phones.length === 0) return null
  return (
    <section className="similar" aria-labelledby="similar-heading">
      <h2 id="similar-heading">More phones in this budget</h2>
      <div className="similar-grid cards-in">
        {phones.slice(0, 4).map((p) => (
          <PhoneCard key={p._id} phone={p} insight={insights[p._id]} />
        ))}
      </div>
    </section>
  )
}

export default SimilarPhones
