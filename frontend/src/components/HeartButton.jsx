import { useWishlist } from '../context/wishlistContext'
import './HeartButton.css'

// Saves or removes a phone from the wishlist. Sits on top of a phone photo.
function HeartButton({ phone, className = '' }) {
  const { isSaved, toggle } = useWishlist()
  const saved = isSaved(phone._id)

  return (
    <button
      type="button"
      className={`heart${saved ? ' is-saved' : ''} ${className}`}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${phone.title} from wishlist` : `Save ${phone.title} to wishlist`}
      onClick={(e) => {
        // The card around it is a link: do not follow it.
        e.preventDefault()
        e.stopPropagation()
        toggle(phone)
      }}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" />
      </svg>
    </button>
  )
}

export default HeartButton
