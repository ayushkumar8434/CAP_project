import { useState } from 'react'
import { API_BASE_URL } from '../config'
import { useToast } from '../context/toastContext'
import { useNavigate } from 'react-router-dom'
import './SaveSearchButton.css'

const KEYS = ['q', 'brand', 'minPrice', 'maxPrice', 'condition', 'storage']

// "Tell me when a phone like this is listed." Shown when the browse page has at least one filter.
function SaveSearchButton({ searchParams }) {
  const { toast } = useToast()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const params = {}
  for (const k of KEYS) if (searchParams.get(k)) params[k] = searchParams.get(k)
  if (Object.keys(params).length === 0) return null

  async function save() {
    const token = localStorage.getItem('authToken')
    if (!token) {
      navigate('/login', { state: { from: window.location.pathname + window.location.search } })
      return
    }
    setBusy(true)
    try {
      const res = await fetch(`${API_BASE_URL}/saved-searches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(params),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not save this search.')
      toast(data.existed ? 'You already saved this search' : 'Saved. We will email you when a new phone matches.', {
        action: { label: 'My searches', onClick: () => navigate('/saved-searches') },
      })
    } catch (err) {
      toast(err.message, { type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <button type="button" className="ssb" onClick={save} disabled={busy}>
      <span aria-hidden="true">🔔</span> Alert me about new matches
    </button>
  )
}

export default SaveSearchButton
