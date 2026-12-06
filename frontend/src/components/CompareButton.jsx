import { useToast } from '../context/toastContext'
import { MAX_COMPARE, toggleCompare, useCompareList } from '../utils/compareStore'
import './CompareButton.css'

// A small "Compare" toggle. Sits on phone cards (icon) and on the phone page (text).
function CompareButton({ phone, variant = 'icon', className = '' }) {
  const list = useCompareList()
  const { toast } = useToast()
  const on = list.some((p) => p._id === phone._id)

  const onClick = (e) => {
    // On a card this button sits inside a link: do not follow it.
    e.preventDefault()
    e.stopPropagation()
    if (toggleCompare(phone) === 'full') toast(`You can compare up to ${MAX_COMPARE} phones. Remove one first.`, { type: 'error' })
  }

  return (
    <button
      type="button"
      className={`cmp-btn cmp-btn--${variant}${on ? ' is-on' : ''} ${className}`}
      aria-pressed={on}
      aria-label={on ? `Remove ${phone.title} from compare` : `Compare ${phone.title}`}
      onClick={onClick}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4" />
      </svg>
      {variant === 'text' && <span>{on ? 'Added to compare' : 'Compare'}</span>}
    </button>
  )
}

export default CompareButton
