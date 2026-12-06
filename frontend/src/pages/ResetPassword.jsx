import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { API_BASE_URL } from '../config'
import { usePageTitle } from '../hooks/usePageTitle'
import './AuthSimple.css'

function ResetPassword() {
  usePageTitle('Choose a new password')
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    if (password.length < 6) return setError('Password must be at least 6 characters.')
    if (password !== again) return setError('The two passwords do not match.')
    setBusy(true)
    setError('')
    try {
      const res = await fetch(`${API_BASE_URL}/auth/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not change the password.')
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
        <p className="as-kicker">NEW PASSWORD</p>
        <h1>Choose a new password</h1>
        {done ? (
          <>
            <p className="as-msg as-msg--ok" role="status">Password changed. You can log in with it now.</p>
            <Link to="/login" className="np-button np-button--primary as-submit" style={{ textAlign: 'center' }}>Log in</Link>
          </>
        ) : !token ? (
          <>
            <p className="as-msg as-msg--bad">This link is missing its token. Ask for a new one.</p>
            <Link to="/forgot-password" className="as-back">Send me a new link</Link>
          </>
        ) : (
          <form onSubmit={submit}>
            {error && <p className="as-msg as-msg--bad" role="alert">{error}</p>}
            <label className="as-field">
              <span>New password</span>
              <input type="password" required minLength={6} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" />
            </label>
            <label className="as-field">
              <span>Type it again</span>
              <input type="password" required autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
            </label>
            <button type="submit" className="np-button np-button--primary as-submit" disabled={busy}>
              {busy ? 'Saving...' : 'Change password'}
            </button>
            <Link to="/forgot-password" className="as-back">Link expired? Get a new one</Link>
          </form>
        )}
      </div>
    </main>
  )
}

export default ResetPassword
