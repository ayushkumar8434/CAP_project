import { useToast } from '../context/toastContext'
import './ShareButton.css'

// Share a phone on WhatsApp, or copy the link. Uses the phone's own page address.
function ShareButton({ title, price }) {
  const { toast } = useToast()
  const url = window.location.href
  const text = `${title}, ${new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(price)} on PocketPhone`

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      toast('Link copied')
    } catch {
      toast('Could not copy the link', { type: 'error' })
    }
  }

  return (
    <div className="share">
      <span>Share</span>
      <a
        className="share-btn share-btn--wa"
        href={`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on WhatsApp"
      >
        WhatsApp
      </a>
      <button type="button" className="share-btn" onClick={copy}>Copy link</button>
    </div>
  )
}

export default ShareButton
