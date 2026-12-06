import { useEffect, useState } from 'react'
import { useToast } from '../../context/toastContext'
import { useWishlist } from '../../context/wishlistContext'
import { API_BASE_URL } from '../../config'
import { usePageTitle } from '../../hooks/usePageTitle'
import { Link, useNavigate } from 'react-router-dom'
import { firstImage, PLACEHOLDER_IMAGE } from '../../utils/images'
import './Cart.css'

const formatPrice = (price) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(price)

function Cart() {
  const navigate = useNavigate()
  const { toast, confirm } = useToast()
  const { save: saveToWishlist } = useWishlist()
  usePageTitle('Your cart')
  const [cart, setCart] = useState(() => JSON.parse(localStorage.getItem('cart') || '[]'))
  const loading = false
  // Phones in the cart that were sold or removed, and price changes we noticed (both only for this visit).
  const [gone, setGone] = useState([])
  const [notes, setNotes] = useState({})
  // Check the phones against the server once, so nobody pays for a phone that is already sold.
  useEffect(() => {
    const items = JSON.parse(localStorage.getItem('cart') || '[]').slice(0, 20)
    if (items.length === 0) return undefined
    let cancelled = false
    fetch(`${API_BASE_URL}/phones/availability?ids=${items.map((i) => i._id).join(',')}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d?.success) return
        const now = new Map(d.phones.map((p) => [p._id, p]))
        const nextNotes = {}
        const next = JSON.parse(localStorage.getItem('cart') || '[]').map((item) => {
          const p = now.get(item._id)
          if (!p || p.status !== 'available' || p.price === item.price) return item
          // An offer price only holds while the listing price is unchanged. Otherwise the server charges the new price.
          const wasOffer = item.listPrice && p.price === item.listPrice
          if (wasOffer) return item
          nextNotes[item._id] = `${p.price < item.price ? 'Price dropped' : 'Price changed'} from ${formatPrice(item.price)}`
          const { listPrice, offerId, ...rest } = item
          void listPrice
          void offerId
          return { ...rest, price: p.price }
        })
        setGone(d.phones.filter((p) => p.status !== 'available').map((p) => p._id))
        setNotes(nextNotes)
        if (Object.keys(nextNotes).length) {
          localStorage.setItem('cart', JSON.stringify(next))
          setCart(next)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])


  const updateCart = (nextCart) => {
    localStorage.setItem('cart', JSON.stringify(nextCart))
    setCart(nextCart)
  }

  // Puts a phone back where it was.
  const restore = (item, index) => {
    const current = JSON.parse(localStorage.getItem('cart') || '[]')
    if (current.some((i) => i._id === item._id)) return
    current.splice(Math.min(index, current.length), 0, item)
    updateCart(current)
  }
  const removeItem = (phone) => {
    const index = cart.findIndex((item) => item._id === phone._id)
    updateCart(cart.filter((item) => item._id !== phone._id))
    toast('Removed from your cart', {
      actions: [
        { label: 'Undo', onClick: () => restore(phone, index) },
        {
          label: 'Save to wishlist',
          onClick: async () => toast((await saveToWishlist(phone)) ? 'Saved to your wishlist' : 'Could not save it. Try again.', { type: 'success' }),
        },
      ],
    })
  }
  const moveToWishlist = async (phone) => {
    const index = cart.findIndex((item) => item._id === phone._id)
    if (!(await saveToWishlist(phone))) {
      toast('Could not save it to your wishlist. Try again.', { type: 'error' })
      return
    }
    updateCart(JSON.parse(localStorage.getItem('cart') || '[]').filter((item) => item._id !== phone._id))
    toast('Moved to your wishlist', {
      actions: [
        { label: 'Undo', onClick: () => restore(phone, index) },
        { label: 'View wishlist', onClick: () => navigate('/wishlist') },
      ],
    })
  }

  const clearCart = async () => {
    const yes = await confirm({ title: 'Clear your cart?', message: 'All phones will be removed from your cart.', confirmText: 'Clear cart', danger: true })
    if (yes) {
      updateCart([])
      toast('Cart cleared')
    }
  }

  // Only phones still in the cart can block checkout.
  const goneNow = gone.filter((id) => cart.some((item) => item._id === id))
  const buyable = cart.filter((item) => !goneNow.includes(item._id))
  const total = buyable.reduce((sum, item) => sum + item.price, 0)

  if (loading) {
    return (
      <main className="cart-page">
        <div className="cart-page-inner">
          <p>Loading cart...</p>
        </div>
      </main>
    )
  }

  return (
    <main className="cart-page">
      <div className="cart-page-inner">
        <div className="cart-header">
          <h1>Your Cart</h1>
          {cart.length > 0 && (
            <button
              type="button"
              className="clear-cart-btn"
              onClick={clearCart}
            >
              Clear Cart
            </button>
          )}
        </div>

        {cart.length === 0 ? (
          <section className="cart-empty">
            <div className="empty-cart-icon" aria-hidden="true">🛒</div>
            <h2>Your cart is empty</h2>
            <p>Start adding phones to your cart to see them here.</p>
            <Link to="/phones" className="np-button np-button--primary">
              Browse Phones
            </Link>
          </section>
        ) : (
          <div className="cart-layout">
            <div className="cart-items">
              {cart.map((phone) => (
                <article className={`cart-item${gone.includes(phone._id) ? ' is-gone' : ''}`} key={phone._id}>
                  <div className="cart-item-image">
                    <img
                      src={firstImage(phone)}
                      alt=""
                      onError={(e) => { e.currentTarget.src = PLACEHOLDER_IMAGE }}
                    />
                  </div>
                  <div className="cart-item-info">
                    <p className="cart-item-brand">{phone.brand}</p>
                    <h2 className="cart-item-title">{phone.title}</h2>
                    <div className="cart-item-specs">
                      <span>{phone.storage}</span>
                      <span>•</span>
                      <span>{phone.condition}</span>
                    </div>
                    <p className="cart-item-price">
                      {formatPrice(phone.price)}
                      {phone.listPrice > phone.price && (
                        <>
                          <s className="cart-item-was">{formatPrice(phone.listPrice)}</s>
                          <span className="cart-item-offer">Your offer</span>
                        </>
                      )}
                    </p>
                    {gone.includes(phone._id) && <p className="cart-item-note cart-item-note--bad">No longer available. Remove it to continue.</p>}
                    {notes[phone._id] && <p className="cart-item-note">{notes[phone._id]}</p>}
                  </div>
                  <div className="cart-item-actions">
                    {!gone.includes(phone._id) && (
                      <button type="button" className="wish-item-btn" onClick={() => moveToWishlist(phone)}>
                        ♡ Move to wishlist
                      </button>
                    )}
                    <button
                      type="button"
                      className="remove-item-btn"
                      onClick={() => removeItem(phone)}
                      aria-label={`Remove ${phone.title} from cart`}
                    >
                      Remove
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <div className="cart-summary">
              <div className="cart-summary-inner">
                <h2>Order Summary</h2>
                <div className="cart-summary-row">
                  <span>Subtotal ({buyable.length} {buyable.length === 1 ? 'item' : 'items'})</span>
                  <span>{formatPrice(total)}</span>
                </div>
                <div className="cart-summary-row cart-summary-total">
                  <span>Total</span>
                  <span>{formatPrice(total)}</span>
                </div>
                <button
                  type="button"
                  className="np-button np-button--primary checkout-btn"
                  onClick={() => navigate('/checkout')}
                  disabled={goneNow.length > 0 || buyable.length === 0}
                >
                  Proceed to Checkout
                </button>
                {goneNow.length > 0 && <p className="cart-block">Remove the unavailable phone{goneNow.length > 1 ? 's' : ''} to check out.</p>}
                <Link to="/phones" className="continue-shopping-link">
                  Continue Shopping
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}

export default Cart
