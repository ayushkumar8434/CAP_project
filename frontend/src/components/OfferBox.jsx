import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useToast } from '../context/toastContext'
import { inr, offerApi, putOfferInCart, timeLeft } from '../utils/offers'
import './OfferBox.css'

// "Make an offer" on a phone page: place an offer, then follow it and buy at the agreed price.
function OfferBox({ phone }) {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [offer, setOffer] = useState(null)
  const [minOffer, setMinOffer] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const data = await offerApi('GET', `/phone/${phone._id}`)
      setOffer(data.offer)
      setMinOffer(data.minOffer || 0)
    } catch {
      // The box simply stays hidden if offers cannot be loaded.
    } finally {
      setLoaded(true)
    }
  }, [phone._id])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch on mount
    load()
  }, [load])

  // Quick picks at roughly 90%, 80% and 70% of the asking price.
  const chips = useMemo(() => {
    const picks = [0.9, 0.8, 0.7].map((r) => {
      const v = Math.round((phone.price * r) / 100) * 100
      return Math.min(Math.max(v, minOffer), phone.price - 1)
    })
    return [...new Set(picks)].filter((v) => v >= minOffer && v < phone.price)
  }, [phone.price, minOffer])

  if (!loaded || phone.price < 1000) return null

  const live = offer?.active ? offer : null

  async function run(task, success) {
    setBusy(true)
    setError('')
    try {
      const data = await task()
      if (data?.offer !== undefined) setOffer(data.offer)
      if (success) toast(success)
      return data
    } catch (err) {
      setError(err.message)
      return null
    } finally {
      setBusy(false)
    }
  }

  const send = (e) => {
    e.preventDefault()
    const value = Number(amount)
    if (!Number.isInteger(value) || value <= 0) {
      setError('Enter your offer in whole rupees.')
      return
    }
    run(() => offerApi('POST', '', { phoneId: phone._id, amount: value }), 'Offer sent to the seller').then((d) => d && setAmount(''))
  }

  const buyAtOffer = async () => {
    setBusy(true)
    setError('')
    try {
      await putOfferInCart(live)
      navigate('/checkout')
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <section className="ofb" aria-label="Make an offer">
      {live?.status === 'accepted' ? (
        <>
          <p className="ofb-kicker ofb-kicker--ok">Offer accepted</p>
          <p className="ofb-big">
            Buy at <strong>{inr(live.amount)}</strong>
            <s>{inr(live.listPrice)}</s>
          </p>
          <p className="ofb-note">
            This price is yours for {timeLeft(live.expiresAt).replace(' left', '')}. It is not a reservation. If someone else buys the phone first, the offer closes.
          </p>
          <div className="ofb-row">
            <button type="button" className="np-button np-button--primary" disabled={busy} onClick={buyAtOffer}>
              Buy at {inr(live.amount)}
            </button>
            <button type="button" className="ofb-link" disabled={busy} onClick={() => run(() => offerApi('PATCH', `/${live._id}/withdraw`), 'Offer withdrawn')}>
              Withdraw
            </button>
          </div>
        </>
      ) : live?.yourTurn ? (
        <>
          <p className="ofb-kicker">Seller countered</p>
          <p className="ofb-big">
            <strong>{inr(live.amount)}</strong>
            <s>{inr(live.listPrice)}</s>
          </p>
          <div className="ofb-row">
            <button type="button" className="np-button np-button--primary" disabled={busy} onClick={() => run(() => offerApi('PATCH', `/${live._id}/respond`, { action: 'accept' }), 'Offer accepted')}>
              Accept {inr(live.amount)}
            </button>
            <Link to="/offers" className="np-button np-button--secondary">Counter or decline</Link>
          </div>
        </>
      ) : live ? (
        <>
          <p className="ofb-kicker">Waiting for the seller</p>
          <p className="ofb-big">
            Your offer <strong>{inr(live.amount)}</strong>
          </p>
          <p className="ofb-note">The seller has {timeLeft(live.expiresAt).replace(' left', '')} to answer.</p>
          <div className="ofb-row">
            <Link to="/offers" className="np-button np-button--secondary">View in Offers</Link>
            <button type="button" className="ofb-link" disabled={busy} onClick={() => run(() => offerApi('PATCH', `/${live._id}/withdraw`), 'Offer withdrawn')}>
              Withdraw
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={send}>
          <p className="ofb-kicker">Make an offer</p>
          <p className="ofb-note">
            Offer between {inr(minOffer)} and {inr(phone.price - 1)}. The seller can accept, decline or counter.
            {offer && ` Your last offer was ${offer.status === 'purchased' ? 'used' : offer.status}.`}
          </p>
          <div className="ofb-chips">
            {chips.map((v) => (
              <button type="button" key={v} className={Number(amount) === v ? 'is-on' : ''} onClick={() => setAmount(String(v))}>
                {inr(v)}
              </button>
            ))}
          </div>
          <div className="ofb-row">
            <label className="ofb-input">
              <span aria-hidden="true">₹</span>
              <input
                type="number"
                inputMode="numeric"
                min={minOffer}
                max={phone.price - 1}
                step="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Your offer"
                aria-label="Your offer in rupees"
              />
            </label>
            <button type="submit" className="np-button np-button--primary" disabled={busy || !amount}>
              Send offer
            </button>
          </div>
        </form>
      )}
      {error && <p className="ofb-error" role="alert">{error}</p>}
    </section>
  )
}

export default OfferBox
