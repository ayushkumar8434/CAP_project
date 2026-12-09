import { useState } from 'react'
import { API_BASE_URL } from '../config'
import { useToast } from '../context/toastContext'
import './EmailBanner.css'

// A thin strip under the navbar while the logged-in user has not confirmed their email.
function EmailBanner() {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)
  let user = null
  try {
    user = JSON.parse(localStorage.getItem('user') || 'null')
  } catch {
    user = null
  }
  if (!user || !localStorage.getItem('authToken') || user.emailVerified !== false) return null

  async function resend() {
    setBusy(true)
    try {
      const res = await fetch(`${API_BASE_URL}/auth/resend-verification`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('authToken')}` },
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 429) throw new Error('Please wait a minute before asking again.')
      if (!res.ok) throw new Error(data.message || 'Could not send the link.')
      if (/already/i.test(data.message || '')) {
        localStorage.setItem('user', JSON.stringify({ ...user, emailVerified: true }))
        toast('Your email is already confirmed')
      } else {
        toast(data.message)
      }
    } catch (err) {
      toast(err.message, { type: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="eb" role="status">
      <span>Please confirm your email ({user.email}) to list phones, make offers and place orders.</span>
      <button type="button" onClick={resend} disabled={busy}>{busy ? 'Sending...' : 'Resend link'}</button>
    </div>
  )
}

export default EmailBanner
