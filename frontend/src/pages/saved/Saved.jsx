import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { API_BASE_URL } from '../../config'
import { useWishlist } from '../../context/wishlistContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { usePhoneInsights } from '../../hooks/usePhoneInsights'
import PhoneCard from '../../components/PhoneCard'
import './Saved.css'

function Saved() {
  const navigate = useNavigate()
  const { ids } = useWishlist()
  const [phones, setPhones] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const insights = usePhoneInsights(phones)
  usePageTitle('Your wishlist')

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/wishlist`, { headers: { Authorization: `Bearer ${localStorage.getItem('authToken')}` } })
      if (res.status === 401) {
        navigate('/login', { state: { from: '/wishlist' } })
        return
      }
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message)
      setPhones(data.phones)
    } catch (e) {
      setError(e.message || 'Could not load your wishlist.')
    } finally {
      setLoading(false)
    }
  }, [navigate])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch on mount
    load()
  }, [load])

  // A phone un-hearted on this page disappears from the page straight away.
  const shown = phones.filter((p) => ids.includes(p._id))

  return (
    <main className="saved-page">
      <div className="saved-inner">
        <header className="saved-head">
          <p className="saved-eyebrow">SAVED FOR LATER</p>
          <h1>Your wishlist</h1>
          {!loading && shown.length > 0 && <p>{shown.length} {shown.length === 1 ? 'phone' : 'phones'} you liked.</p>}
        </header>

        {error && <p className="saved-error" role="alert">{error}</p>}
        {loading && <p className="saved-loading">Loading...</p>}

        {!loading && shown.length === 0 && !error && (
          <div className="saved-empty">
            <div aria-hidden="true">♡</div>
            <h2>Nothing saved yet</h2>
            <p>Tap the heart on any phone to keep it here.</p>
            <Link to="/phones" className="np-button np-button--primary">Browse phones</Link>
          </div>
        )}

        <div className="saved-grid cards-in">
          {shown.map((phone) => (
            <PhoneCard key={phone._id} phone={phone} insight={insights[phone._id]} />
          ))}
        </div>
      </div>
    </main>
  )
}

export default Saved
