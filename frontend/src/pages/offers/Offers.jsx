import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useToast } from '../../context/toastContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { imageUrl, PLACEHOLDER_IMAGE } from '../../utils/images'
import { inr, offerApi, putOfferInCart, STATUS_LABEL, timeLeft } from '../../utils/offers'
import './Offers.css'

const FINISHED_NOTE = {
  declined: 'Declined',
  withdrawn: 'Withdrawn by the buyer',
  expired: 'Nobody answered in time',
  closed: 'The listing was sold or changed',
  purchased: 'Bought at the agreed price',
}

function Ladder({ offer }) {
  return (
    <ol className="off-ladder" aria-label="Offer history">
      <li className="is-ask"><small>Asking</small><strong>{inr(offer.listPrice)}</strong></li>
      {offer.rounds.map((r, i) => (
        <li key={i} className={r.by === 'buyer' ? 'is-buyer' : 'is-seller'}>
          <small>{r.by === 'buyer' ? 'Buyer' : 'Seller'}</small>
          <strong>{inr(r.amount)}</strong>
        </li>
      ))}
    </ol>
  )
}

function OfferCard({ offer, busy, onAct }) {
  const [counter, setCounter] = useState('')
  const [counterOpen, setCounterOpen] = useState(false)
  const other = offer.role === 'buyer' ? offer.seller : offer.buyer
  const finished = !offer.active

  return (
    <article className={`off-card${finished ? ' is-finished' : ''}`}>
      <div className="off-top">
        <img
          src={imageUrl(offer.phoneImage)}
          alt=""
          onError={(e) => { e.currentTarget.src = PLACEHOLDER_IMAGE }}
        />
        <div className="off-info">
          <Link to={`/phones/${offer.phone}`} className="off-title">{offer.phoneTitle}</Link>
          <p className="off-meta">
            {offer.role === 'buyer' ? 'Seller' : 'Buyer'}: {other?.name || 'User'}
            {offer.active && <> · {timeLeft(offer.expiresAt)}</>}
          </p>
        </div>
        <span className={`off-chip off-chip--${offer.status}`}>{STATUS_LABEL[offer.status]}</span>
      </div>

      <Ladder offer={offer} />

      {finished && <p className="off-note">{FINISHED_NOTE[offer.status]}</p>}

      {offer.status === 'open' && !offer.yourTurn && (
        <p className="off-note">Waiting for the {offer.role === 'buyer' ? 'seller' : 'buyer'} to answer.</p>
      )}

      {offer.status === 'accepted' && offer.role === 'seller' && (
        <p className="off-note">You accepted {inr(offer.amount)}. The buyer has {timeLeft(offer.expiresAt).replace(' left', '')} to buy.</p>
      )}

      <div className="off-actions">
        {offer.yourTurn && (
          <>
            <button type="button" className="np-button np-button--primary" disabled={busy} onClick={() => onAct(offer, 'accept')}>
              Accept {inr(offer.amount)}
            </button>
            {offer.canCounter && (
              <button type="button" className="np-button np-button--secondary" disabled={busy} onClick={() => setCounterOpen((v) => !v)}>
                Counter
              </button>
            )}
            <button type="button" className="off-link off-link--danger" disabled={busy} onClick={() => onAct(offer, 'decline')}>
              Decline
            </button>
          </>
        )}
        {offer.canBuy && (
          <button type="button" className="np-button np-button--primary" disabled={busy} onClick={() => onAct(offer, 'buy')}>
            Buy at {inr(offer.amount)}
          </button>
        )}
        {offer.canWithdraw && (
          <button type="button" className="off-link" disabled={busy} onClick={() => onAct(offer, 'withdraw')}>
            Withdraw
          </button>
        )}
      </div>

      {offer.yourTurn && offer.canCounter && counterOpen && (
        <form
          className="off-counter"
          onSubmit={(e) => {
            e.preventDefault()
            onAct(offer, 'counter', Number(counter))
          }}
        >
          <label>
            <span>₹</span>
            <input
              type="number"
              inputMode="numeric"
              min={offer.counterMin}
              max={offer.counterMax}
              step="1"
              value={counter}
              onChange={(e) => setCounter(e.target.value)}
              placeholder={`${offer.counterMin} to ${offer.counterMax}`}
              aria-label="Your counter price"
            />
          </label>
          <button type="submit" className="np-button np-button--primary" disabled={busy || !counter}>Send</button>
          <small>Between {inr(offer.counterMin)} and {inr(offer.counterMax)}</small>
        </form>
      )}
      {offer.yourTurn && !offer.canCounter && (
        <p className="off-note">This is the last round. You can accept or decline.</p>
      )}
    </article>
  )
}

function Offers() {
  const navigate = useNavigate()
  const { toast, confirm } = useToast()
  usePageTitle('Offers')
  const [tab, setTab] = useState('buyer')
  const [lists, setLists] = useState({ buyer: null, seller: null })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const picked = useRef(false)

  const load = useCallback(async () => {
    try {
      const [buyer, seller] = await Promise.all([offerApi('GET', '?role=buyer'), offerApi('GET', '?role=seller')])
      setLists({ buyer: buyer.offers, seller: seller.offers })
      // The first time, open the tab that needs attention.
      if (!picked.current) {
        picked.current = true
        const need = (l) => l.filter((o) => o.yourTurn || o.canBuy).length
        if (need(seller.offers) > need(buyer.offers)) setTab('seller')
      }
      setError('')
    } catch (err) {
      if (err.status === 401) navigate('/login', { state: { from: '/offers' } })
      else setError(err.message)
    }
  }, [navigate])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetch on mount
    load()
    const timer = setInterval(load, 30000)
    return () => clearInterval(timer)
  }, [load])

  async function act(offer, action, amount) {
    setBusy(true)
    setError('')
    try {
      if (action === 'buy') {
        await putOfferInCart(offer)
        navigate('/checkout')
        return
      }
      if (action === 'withdraw') {
        const yes = await confirm({ title: 'Withdraw this offer?', message: 'The seller will no longer see it.', confirmText: 'Withdraw', danger: true })
        if (!yes) return
        await offerApi('PATCH', `/${offer._id}/withdraw`)
        toast('Offer withdrawn')
      } else {
        if (action === 'decline') {
          const yes = await confirm({ title: 'Decline this offer?', message: 'This ends the negotiation.', confirmText: 'Decline', danger: true })
          if (!yes) return
        }
        await offerApi('PATCH', `/${offer._id}/respond`, { action, amount })
        toast({ accept: 'Offer accepted', decline: 'Offer declined', counter: 'Counter sent' }[action])
      }
      await load()
    } catch (err) {
      setError(err.message)
      load()
    } finally {
      setBusy(false)
    }
  }

  const current = lists[tab]
  const count = (l) => (l ? l.filter((o) => o.yourTurn || o.canBuy).length : 0)

  return (
    <main className="off-page">
      <div className="off-inner">
        <header className="off-head">
          <p className="off-eyebrow">NEGOTIATE</p>
          <h1>Offers</h1>
          <p>Name your price. The seller can accept, decline or counter. An accepted price is yours to buy at for 24 hours.</p>
        </header>

        <div className="off-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'buyer'} className={tab === 'buyer' ? 'is-on' : ''} onClick={() => setTab('buyer')}>
            Offers I made {count(lists.buyer) > 0 && <b>{count(lists.buyer)}</b>}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'seller'} className={tab === 'seller' ? 'is-on' : ''} onClick={() => setTab('seller')}>
            Offers on my phones {count(lists.seller) > 0 && <b>{count(lists.seller)}</b>}
          </button>
        </div>

        {error && <p className="off-error" role="alert">{error}</p>}
        {!current && !error && <p className="off-loading">Loading offers...</p>}

        {current && current.length === 0 && (
          <section className="off-empty">
            <div aria-hidden="true">🤝</div>
            <h2>{tab === 'buyer' ? 'No offers yet' : 'No offers on your phones yet'}</h2>
            <p>
              {tab === 'buyer'
                ? 'Open any phone and use "Make an offer" to try a lower price.'
                : 'When a buyer makes an offer on one of your listings, it shows up here.'}
            </p>
            <Link to={tab === 'buyer' ? '/phones' : '/my-listings'} className="np-button np-button--primary">
              {tab === 'buyer' ? 'Browse phones' : 'My listings'}
            </Link>
          </section>
        )}

        {current?.map((o) => (
          <OfferCard key={o._id} offer={o} busy={busy} onAct={act} />
        ))}
      </div>
    </main>
  )
}

export default Offers
