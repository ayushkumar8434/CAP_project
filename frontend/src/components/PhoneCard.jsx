import './PhoneCard.css'
import { Link } from 'react-router-dom'
import { firstImage, PLACEHOLDER_IMAGE } from '../utils/images'
import { AssuredBadge } from './AssuredBadge'
import HeartButton from './HeartButton'
import CompareButton from './CompareButton'
import { useTilt } from '../hooks/useTilt'

const inr = (price) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(price)

const CONDITION_CLASS = { Excellent: 'excellent', Good: 'good', Fair: 'fair', Poor: 'poor' }

// Only good news is shown on a card. "Priced high" is shown on the phone's own page.
function verdictChip(insight) {
  if (!insight) return null
  if (insight.verdict === 'great') return { text: `${Math.abs(insight.diffPercent)}% below typical`, tone: 'great' }
  if (insight.verdict === 'fair') return { text: 'Fair price', tone: 'fair' }
  return null
}

function PhoneCard({ phone, insight }) {
  // A price cut in the last 7 days beats the other chips.
  const cut = phone.recentDrop ? phone.recentDrop.from - phone.recentDrop.to : 0
  const chip = cut > 0 ? { text: `Dropped ${inr(cut)}`, tone: 'great' } : verdictChip(insight)
  const tilt = useTilt()
  return (
    <Link to={`/phones/${phone._id}`} className="phone-card" aria-label={`${phone.title}, ${inr(phone.price)}`} {...tilt}>
      <div className="phone-card-image-wrapper">
        <img
          src={firstImage(phone)}
          alt=""
          className="phone-card-image"
          loading="lazy"
          onError={(e) => { e.currentTarget.src = PLACEHOLDER_IMAGE }}
        />
        <span className="phone-card-assured"><AssuredBadge size="sm" /></span>
        <HeartButton phone={phone} className="phone-card-heart" />
        <CompareButton phone={phone} />
        <span className={`phone-card-condition ${CONDITION_CLASS[phone.condition] || 'good'}`}>
          {phone.condition}
        </span>
        {chip && <span className={`phone-card-chip phone-card-chip--${chip.tone}`}>{chip.text}</span>}
      </div>
      <div className="phone-card-content">
        <p className="phone-card-brand">{phone.brand} · {phone.storage}</p>
        <h3 className="phone-card-title">{phone.title}</h3>
      </div>
      <div className="phone-card-stub">
        <p className="phone-card-price">{inr(phone.price)}</p>
        <span className="phone-card-go" aria-hidden="true">→</span>
      </div>
    </Link>
  )
}

export default PhoneCard
