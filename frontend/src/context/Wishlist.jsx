import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { API_BASE_URL } from '../config'
import { WishlistContext } from './wishlistContext'
import { useToast } from './toastContext'

const loggedIn = () => Boolean(localStorage.getItem('authToken') && localStorage.getItem('user'))
const headers = () => ({ Authorization: `Bearer ${localStorage.getItem('authToken')}` })

// Keeps the ids of the phones the user saved, so every heart on every page agrees.
export function WishlistProvider({ children }) {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [ids, setIds] = useState([])
  // Changes when the user logs in or out, so we reload the list.
  const [session, setSession] = useState(() => localStorage.getItem('authToken') || '')

  useEffect(() => {
    const onStorage = () => setSession(localStorage.getItem('authToken') || '')
    window.addEventListener('storage', onStorage)
    // The app logs in and out in the same tab, where "storage" does not fire, so also check on focus and navigation.
    window.addEventListener('focus', onStorage)
    window.addEventListener('popstate', onStorage)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('focus', onStorage)
      window.removeEventListener('popstate', onStorage)
    }
  }, [])

  // Re-read the token whenever someone asks, which covers same-tab login and logout.
  const refreshSession = useCallback(() => setSession(localStorage.getItem('authToken') || ''), [])

  useEffect(() => {
    if (!session || !loggedIn()) return undefined
    let cancelled = false
    fetch(`${API_BASE_URL}/wishlist/ids`, { headers: headers() })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.success) setIds(d.ids)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [session])

  const isSaved = useCallback((id) => loggedIn() && ids.includes(id), [ids])

  const toggle = useCallback(
    async (phone) => {
      if (!loggedIn()) {
        navigate('/login', { state: { from: window.location.pathname + window.location.search } })
        return
      }
      const id = phone._id
      const saving = !ids.includes(id)
      // Update the heart straight away, undo if the server says no.
      setIds((list) => (saving ? [...list, id] : list.filter((x) => x !== id)))
      try {
        const res = await fetch(`${API_BASE_URL}/wishlist/${id}`, { method: saving ? 'PUT' : 'DELETE', headers: headers() })
        if (res.status === 401) {
          navigate('/login', { state: { from: window.location.pathname } })
          throw new Error('login')
        }
        if (!res.ok) throw new Error((await res.json()).message || 'failed')
        toast(saving ? 'Saved to your wishlist' : 'Removed from your wishlist')
      } catch (err) {
        setIds((list) => (saving ? list.filter((x) => x !== id) : [...list, id]))
        if (err.message !== 'login') toast(err.message || 'Could not update your wishlist', { type: 'error' })
      }
    },
    [ids, navigate, toast],
  )

  // Adds a phone without any toast (the caller says what happened). Safe to repeat. Returns true when it is saved.
  const save = useCallback(
    async (phone) => {
      if (!loggedIn()) return false
      if (ids.includes(phone._id)) return true
      setIds((list) => [...list, phone._id])
      try {
        const res = await fetch(`${API_BASE_URL}/wishlist/${phone._id}`, { method: 'PUT', headers: headers() })
        if (!res.ok) throw new Error('failed')
        return true
      } catch {
        setIds((list) => list.filter((x) => x !== phone._id))
        return false
      }
    },
    [ids],
  )
  const value = useMemo(() => ({ ids, isSaved, toggle, save, refreshSession }), [ids, isSaved, toggle, save, refreshSession])
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}
