import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { API_BASE_URL } from '../config'
import { usePageTitle } from '../hooks/usePageTitle'
import './AuthSimple.css'

function VerifyEmail() {
  usePageTitle('Confirm your email')
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [state, setState] = useState(token ? { status: 'working' } : { status: 'bad', message: 'This link is missing its token.' })
  // The link works once, so ask the server only once. In development React runs effects twice, which would use the link up and show a false error.
  const asked = useRef(false)

  useEffect(() => {
    if (!token || asked.current) return
    asked.current = true
    fetch(`${API_BASE_URL}/auth/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => ({ ok: res.ok, data: await res.json().catch(() => ({})) }))
      .then(({ ok, data }) => {
        if (ok && data.success) {
          // If this browser is logged in, stop showing the banner.
          try {
            const user = JSON.parse(localStorage.getItem('user') || 'null')
            if (user) localStorage.setItem('user', JSON.stringify({ ...user, emailVerified: true }))
          } catch {
            // nothing to update
          }
          setState({ status: 'ok' })
        } else {
          setState({ status: 'bad', message: data.message || 'This link is not valid.' })
        }
      })
      .catch(() => setState({ status: 'bad', message: 'Network error. Please try again.' }))
  }, [token])

  return (
    <main className="as-page">
      <div className="as-card">
        <p className="as-kicker">EMAIL</p>
        <h1>Confirm your email</h1>
        {state.status === 'working' && <p className="as-sub">Checking your link...</p>}
        {state.status === 'ok' && (
          <>
            <p className="as-msg as-msg--ok" role="status">Your email is confirmed. You can list phones, make offers and place orders.</p>
            <Link to="/phones" className="np-button np-button--primary as-submit" style={{ textAlign: 'center' }}>Browse phones</Link>
          </>
        )}
        {state.status === 'bad' && (
          <>
            <p className="as-msg as-msg--bad" role="alert">{state.message}</p>
            <Link to="/login" className="as-back">Log in to get a new link</Link>
          </>
        )}
      </div>
    </main>
  )
}

export default VerifyEmail
