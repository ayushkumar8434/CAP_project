import { Link } from 'react-router-dom'
import { useReveal } from '../hooks/useReveal'
import './BudgetSection.css'

const BUDGETS = [
  { title: 'Under ₹15,000', text: 'Everyday phones that do the job', min: 0, max: 15000, tone: 'a' },
  { title: '₹15,000 - ₹30,000', text: 'Great cameras and smooth speed', min: 15000, max: 30000, tone: 'b' },
  { title: '₹30,000 - ₹60,000', text: 'Flagship feel for less', min: 30000, max: 60000, tone: 'c' },
  { title: 'Above ₹60,000', text: 'The best phones, pre-owned', min: 60000, max: 0, tone: 'd' },
]

function BudgetSection() {
  const reveal = useReveal()
  return (
    <section className="np-container budget" aria-labelledby="budget-heading">
      <div className="section-head">
        <div>
          <p className="section-eyebrow">SHOP BY BUDGET</p>
          <h2 id="budget-heading">What do you want to spend?</h2>
        </div>
      </div>
      <ul ref={reveal} className="budget-grid stagger">
        {BUDGETS.map((b) => {
          const p = new URLSearchParams()
          if (b.min) p.set('minPrice', b.min)
          if (b.max) p.set('maxPrice', b.max)
          return (
            <li key={b.title}>
              <Link to={`/phones?${p}`} className={`budget-card budget-card--${b.tone}`}>
                <strong>{b.title}</strong>
                <span>{b.text}</span>
                <em aria-hidden="true">Explore →</em>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default BudgetSection
