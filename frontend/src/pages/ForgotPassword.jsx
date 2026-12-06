import { useState } from 'react'
import { Link } from 'react-router-dom'
import { API_BASE_URL } from '../config'
import { usePageTitle } from '../hooks/usePageTitle'
import './AuthSimple.css'

function ForgotPassword() {
  usePageTitle('Forgot password')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await fetch(`${API_BASE_URL}/auth/forgot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 429) throw new Error('Too many tries. Please wait a minute.')
      if (!res.ok) throw new Error(data.message || 'Something went wrong. Please try again.')
      setDone(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="as-page">
      <div className="as-card">
        <p className="as-kicker">FORGOT PASSWORD</p>
        <h1>Reset your password</h1>
        {done ? (
          <p className="as-msg as-msg--ok" role="status">
            If {email} has an account, we have sent a link to choose a new password. It works for 1 hour. Check your spam folder too.
          </p>
        ) : (
          <form onSubmit={submit}>
            <p className="as-sub">Enter the email you signed up with and we will send you a link.</p>
            {error && <p className="as-msg as-msg--bad" role="alert">{error}</p>}
            <label className="as-field">
              <span>Email address</span>
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
            </label>
            <button type="submit" className="np-button np-button--primary as-submit" disabled={busy || !email}>
              {busy ? 'Sending...' : 'Send reset link'}
            </button>
          </form>
        )}
        <Link to="/login" className="as-back">Back to log in</Link>
      </div>
    </main>
  )
}

export default ForgotPassword
