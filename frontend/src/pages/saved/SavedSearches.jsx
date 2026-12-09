import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { API_BASE_URL } from '../../config'
import { useToast } from '../../context/toastContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import './SavedSearches.css'

const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('authToken')}` })

// Turns the saved filters back into a browse page link.
function browseLink(params = {}) {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') q.set(k, v)
  return `/phones?${q.toString()}`
}

function SavedSearches() {
  usePageTitle('Saved searches')
  const navigate = useNavigate()
  const { toast, confirm } = useToast()
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/saved-searches`, { headers: headers() })
      if (res.status === 401) return navigate('/login', { state: { from: '/saved-searches' } })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message)
      setItems(data.searches)
    } catch (err) {
      setError(err.message || 'Could not load your searches.')
    }
  }, [navigate])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch on mount
    load()
  }, [load])

  async function open(s) {
    // Opening the search resets its "new" count.
    fetch(`${API_BASE_URL}/saved-searches/${s._id}/seen`, { method: 'PATCH', headers: headers() }).catch(() => {})
    navigate(browseLink(s.params))
  }

  async function remove(s) {
    const yes = await confirm({ title: 'Delete this saved search?', message: s.label, confirmText: 'Delete', danger: true })
    if (!yes) return
    const res = await fetch(`${API_BASE_URL}/saved-searches/${s._id}`, { method: 'DELETE', headers: headers() })
    if (res.ok) {
      toast('Saved search deleted')
      load()
    } else {
      toast('Could not delete it. Try again.', { type: 'error' })
    }
  }

  return (
    <main className="sv-page">
      <div className="sv-inner">
        <header className="sv-head">
          <p className="sv-eyebrow">ALERTS</p>
          <h1>Saved searches</h1>
          <p>We email you when a new phone matches one of these. On the browse page, set filters and tap "Alert me about new matches".</p>
        </header>
        {error && <p className="sv-error" role="alert">{error}</p>}
        {!items && !error && <p>Loading...</p>}
        {items && items.length === 0 && (
          <div className="sv-empty">
            <div aria-hidden="true">🔔</div>
            <h2>No saved searches yet</h2>
            <p>Look for something specific, like Apple phones under ₹20,000, and save it.</p>
            <Link to="/phones" className="np-button np-button--primary">Browse phones</Link>
          </div>
        )}
        {items?.map((s) => (
          <article key={s._id} className="sv-card">
            <div>
              <strong>{s.label}</strong>
              <small>Saved on {new Date(s.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</small>
            </div>
            {s.newCount > 0 && <span className="sv-new">{s.newCount} new</span>}
            <div className="sv-actions">
              <button type="button" className="np-button np-button--primary" onClick={() => open(s)}>View phones</button>
              <button type="button" className="sv-delete" onClick={() => remove(s)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
    </main>
  )
}

export default SavedSearches
