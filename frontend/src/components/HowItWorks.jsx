import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { API_BASE_URL } from '../config'
import { useReveal } from '../hooks/useReveal'
import './HowItWorks.css'

const STEPS = [
  { n: '01', title: 'Tell us about your phone', text: 'Pick the model and answer a few quick questions about its condition.' },
  { n: '02', title: 'See your price, explained', text: 'Every addition and deduction is listed, so there are no surprises later.' },
  { n: '03', title: 'Book a free pickup', text: 'Choose a date and time slot. We come to you.' },
  { n: '04', title: 'Get paid after the check', text: 'The final offer is confirmed at pickup, once the phone is checked.' },
]

function HowItWorks() {
  const reveal = useReveal()
  const [stats, setStats] = useState(null)

  useEffect(() => {
    fetch(`${API_BASE_URL}/phones?limit=1`)
      .then((r) => r.json())
      .then((d) => d.success && setStats({ phones: d.totalPhones }))
      .catch(() => {})
  }, [])

  return (
    <section className="how-section" id="how-it-works">
      <div className="how-inner">
        <p className="how-eyebrow">HOW IT WORKS</p>
        <h2>Sell in four steps. Buy with a fair price check.</h2>
        <ol ref={reveal} className="how-steps stagger">
          {STEPS.map((s) => (
            <li key={s.n}>
              <span>{s.n}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>

        <div className="how-buy">
          <div>
            <h3>Buying? Know if the price is fair.</h3>
            <p>
              Phones show how their price compares with similar phones whenever we have enough to compare, so you can tell a good deal
              from an inflated one before you pay.
              {stats && <> There are <strong>{stats.phones}</strong> phones available right now.</>}
            </p>
          </div>
          <Link to="/phones" className="np-button np-button--primary">Browse phones</Link>
        </div>
      </div>
    </section>
  )
}

export default HowItWorks
