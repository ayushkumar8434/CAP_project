import { API_BASE_URL } from '../config'

export const inr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

export const authHeaders = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('authToken')}`,
})

/** Calls the offers API and throws an Error with the server's message when it says no. */
export async function offerApi(method, path, body) {
  const res = await fetch(`${API_BASE_URL}/offers${path}`, {
    method,
    headers: authHeaders(),
    body: body ? JSON.stringify(body) : undefined,
  })
  let data = {}
  try {
    data = await res.json()
  } catch {
    // keep the empty object, the status text below is enough
  }
  if (!res.ok || !data.success) {
    const err = new Error(data.message || 'Something went wrong. Please try again.')
    err.status = res.status
    throw err
  }
  // Tell the navbar badge to refresh.
  if (method !== 'GET') window.dispatchEvent(new Event('offers-changed'))
  return data
}

/** "23h left", "45m left", "Expired". */
export function timeLeft(iso) {
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return 'Expired'
  const mins = Math.floor(ms / 60000)
  if (mins < 60) return `${Math.max(mins, 1)}m left`
  const hours = Math.floor(mins / 60)
  return hours < 48 ? `${hours}h left` : `${Math.floor(hours / 24)}d left`
}

export const STATUS_LABEL = {
  open: 'Open',
  accepted: 'Accepted',
  declined: 'Declined',
  withdrawn: 'Withdrawn',
  expired: 'Expired',
  closed: 'Closed',
  purchased: 'Bought',
}

/**
 * Puts the phone in the cart at the agreed price and returns true.
 * The server still works out the price again at checkout, so this is only what the cart shows.
 */
export async function putOfferInCart(offer) {
  const res = await fetch(`${API_BASE_URL}/phones/${offer.phone?._id ?? offer.phone}`)
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !data.success) throw new Error('This phone is no longer available.')
  if (data.phone.status !== 'available') throw new Error('This phone was already sold.')
  const cart = JSON.parse(localStorage.getItem('cart') || '[]').filter((i) => i._id !== data.phone._id)
  cart.push({ ...data.phone, price: offer.amount, listPrice: data.phone.price, offerId: offer._id })
  localStorage.setItem('cart', JSON.stringify(cart))
  return true
}
