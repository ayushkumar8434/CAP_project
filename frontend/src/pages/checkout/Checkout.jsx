import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CardElement, useStripe, useElements } from '@stripe/react-stripe-js'
import './Checkout.css'

import { API_BASE_URL } from '../../config'
import { usePageTitle } from '../../hooks/usePageTitle'

const PAYMENT_METHODS = [
  { id: 'card', label: 'Credit / Debit Card', icon: '💳' },
  { id: 'upi', label: 'UPI', icon: '📱' },
  { id: 'netbanking', label: 'Net Banking', icon: '🏦' },
  { id: 'wallet', label: 'Wallets', icon: '👛' },
  { id: 'cod', label: 'Cash on Delivery', icon: '💵' },
]
const BANKS = ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank', 'Punjab National Bank', 'Bank of Baroda']
const WALLETS = ['Paytm', 'PhonePe', 'Amazon Pay', 'Mobikwik', 'Freecharge']

function Checkout() {
  usePageTitle('Checkout')
  const navigate = useNavigate()
  const stripe = useStripe()
  const elements = useElements()
  
  const [cart] = useState(() => JSON.parse(localStorage.getItem('cart') || '[]'))
  const [formData, setFormData] = useState(() => {
    const user = JSON.parse(localStorage.getItem('user') || '{}')
    return {
      fullName: user.name || '',
      email: user.email || '',
      phone: '',
      address: '',
      city: '',
      pincode: '',
    }
  })
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState('')
  const [paymentProcessing, setPaymentProcessing] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState('card')
  const [upiId, setUpiId] = useState('')
  const [bank, setBank] = useState('')
  const [wallet, setWallet] = useState('')


  const formatPrice = (price) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(price)
  }

  const total = cart.reduce((sum, item) => sum + item.price, 0)

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    })
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError('')

    if (cart.length === 0) {
      navigate('/cart', { replace: true })
      return
    }

    if (paymentMethod === 'upi' && !/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(upiId.trim())) {
      setFormError('Enter a valid UPI ID, e.g. name@okbank')
      return
    }
    if (paymentMethod === 'netbanking' && !bank) {
      setFormError('Please select your bank.')
      return
    }
    if (paymentMethod === 'wallet' && !wallet) {
      setFormError('Please select a wallet.')
      return
    }

    const token = localStorage.getItem('authToken')
    if (!token) {
      navigate('/login', { state: { from: '/checkout' } })
      return
    }
    const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }

    // Saves the order on the server. The server works out the price itself.
    async function placeOrder(payment) {
      const res = await fetch(`${API_BASE_URL}/orders`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ phoneIds: cart.map((p) => p._id), customer: formData, payment }),
      })
      const data = await res.json()
      if (res.status === 401) {
        navigate('/login', { state: { from: '/checkout' } })
        return null
      }
      if (!res.ok || !data.success) throw new Error(data.message || 'Could not place the order.')
      localStorage.setItem('cart', JSON.stringify([]))
      navigate('/order-confirmation', { state: { order: data.order } })
      return data.order
    }

    setLoading(true)
    try {
      if (paymentMethod !== 'card') {
        // UPI, net banking and wallets are not processed yet: the order is saved as "payment pending".
        const detail = { upi: upiId.trim(), netbanking: bank, wallet, cod: '' }[paymentMethod]
        await placeOrder({ method: paymentMethod, detail })
        return
      }

      if (!stripe || !elements) throw new Error('Stripe is not loaded yet. Please wait.')
      setPaymentProcessing(true)

      // Step 1: the server creates the payment for the real price of the phones in the cart.
      const intentRes = await fetch(`${API_BASE_URL}/payment/create-payment-intent`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ phoneIds: cart.map((p) => p._id) }),
      })
      const intentData = await intentRes.json()
      if (!intentRes.ok || !intentData.success) throw new Error(intentData.message || 'Failed to create payment')

      // Step 2: the card is confirmed with Stripe directly from the browser.
      const { error, paymentIntent } = await stripe.confirmCardPayment(intentData.clientSecret, {
        payment_method: {
          card: elements.getElement(CardElement),
          billing_details: {
            name: formData.fullName,
            email: formData.email,
            phone: formData.phone,
            address: { line1: formData.address, city: formData.city, postal_code: formData.pincode, country: 'IN' },
          },
        },
      })
      if (error) throw new Error(error.message)
      if (paymentIntent.status !== 'succeeded') throw new Error('Payment was not successful')

      // Step 3: the server checks with Stripe that this payment is real, then saves the order.
      await placeOrder({ method: 'card', intentId: paymentIntent.id })
    } catch (err) {
      setFormError(err.message || 'Payment failed. Please try again.')
      setPaymentProcessing(false)
      setLoading(false)
    }
  }

  if (cart.length === 0) {
    return (
      <main className="checkout-page">
        <div className="checkout-page-inner">
          <section className="checkout-empty">
            <div className="empty-icon" aria-hidden="true">🛒</div>
            <h1>Your cart is empty</h1>
            <p>Add phones to your cart before checking out.</p>
            <Link to="/phones" className="np-button np-button--primary">
              Browse Phones
            </Link>
          </section>
        </div>
      </main>
    )
  }

  const cardElementOptions = {
    style: {
      base: {
        fontSize: '16px',
        color: '#111827',
        '::placeholder': {
          color: '#9ca3af',
        },
        fontFamily: 'system-ui, -apple-system, sans-serif',
      },
      invalid: {
        color: '#dc2626',
      },
    },
  }

  return (
    <main className="checkout-page">
      <div className="checkout-page-inner">
        <Link className="checkout-back-link" to="/cart">
          ← Back to cart
        </Link>

        <header className="checkout-header">
          <p className="checkout-eyebrow">SECURE CHECKOUT</p>
          <h1>Checkout</h1>
          <p>Add your delivery details and choose how you want to pay.</p>
        </header>

        <div className="checkout-layout">
          <form className="checkout-form" onSubmit={handleSubmit}>
            <div className="form-section">
              <h2>Contact Information</h2>

              <label>
                Full Name <span className="required">*</span>
                <input
                  name="fullName"
                  type="text"
                  value={formData.fullName}
                  onChange={handleChange}
                  required
                  disabled={loading}
                />
              </label>

              <label>
                Email Address <span className="required">*</span>
                <input
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  disabled={loading}
                />
              </label>

              <label>
                Mobile Number <span className="required">*</span>
                <input
                  name="phone"
                  type="tel"
                  pattern="[0-9]{10}"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="10-digit mobile number"
                  required
                  disabled={loading}
                />
              </label>
            </div>

            <div className="form-section">
              <h2>Delivery Address</h2>

              <label>
                Address <span className="required">*</span>
                <textarea
                  name="address"
                  rows="3"
                  value={formData.address}
                  onChange={handleChange}
                  placeholder="House/Flat No., Street, Area"
                  required
                  disabled={loading}
                />
              </label>

              <div className="form-row">
                <label>
                  City <span className="required">*</span>
                  <input
                    name="city"
                    type="text"
                    value={formData.city}
                    onChange={handleChange}
                    required
                    disabled={loading}
                  />
                </label>

                <label>
                  PIN Code <span className="required">*</span>
                  <input
                    name="pincode"
                    type="text"
                    pattern="[0-9]{6}"
                    value={formData.pincode}
                    onChange={handleChange}
                    placeholder="6 digits"
                    required
                    disabled={loading}
                  />
                </label>
              </div>
            </div>

            <div className="form-section">
              <h2>Payment Information</h2>
              <div className="payment-methods" role="radiogroup" aria-label="Payment method">
                {PAYMENT_METHODS.map((m) => (
                  <label
                    key={m.id}
                    className={`payment-method${paymentMethod === m.id ? ' is-active' : ''}`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={m.id}
                      checked={paymentMethod === m.id}
                      onChange={() => setPaymentMethod(m.id)}
                      disabled={loading}
                    />
                    <span aria-hidden="true">{m.icon}</span>
                    <span>{m.label}</span>
                  </label>
                ))}
              </div>

              {paymentMethod === 'card' && (
                <>
                  <label>
                    Card Details <span className="required">*</span>
                    <div className="stripe-card-element">
                      <CardElement options={cardElementOptions} />
                    </div>
                  </label>
                  <p className="payment-note">
                    🔒 Your payment is secured by Stripe. We never store your card details.
                  </p>
                </>
              )}

              {paymentMethod === 'upi' && (
                <label>
                  UPI ID <span className="required">*</span>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="name@okbank"
                  />
                </label>
              )}

              {paymentMethod === 'netbanking' && (
                <label>
                  Select Bank <span className="required">*</span>
                  <select value={bank} onChange={(e) => setBank(e.target.value)} className="payment-select">
                    <option value="">Choose your bank</option>
                    {BANKS.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </label>
              )}

              {paymentMethod === 'wallet' && (
                <label>
                  Select Wallet <span className="required">*</span>
                  <select value={wallet} onChange={(e) => setWallet(e.target.value)} className="payment-select">
                    <option value="">Choose a wallet</option>
                    {WALLETS.map((w) => (
                      <option key={w} value={w}>{w}</option>
                    ))}
                  </select>
                </label>
              )}

              {paymentMethod === 'cod' && (
                <p className="payment-note">
                  Pay in cash when your phone is delivered.
                </p>
              )}
            </div>

            {formError && (
              <div className="form-error" role="alert">
                {formError}
              </div>
            )}

            <button
              type="submit"
              className="np-button np-button--primary checkout-submit-btn"
              disabled={loading || (paymentMethod === 'card' && !stripe)}
            >
              {paymentProcessing ? (
                <>
                  <span className="payment-spinner" />
                  Processing Payment...
                </>
              ) : paymentMethod === 'cod' ? (
                'Place Order'
              ) : (
                `Pay ${formatPrice(total)}`
              )}
            </button>

            {paymentMethod === 'card' && (
              <p className="test-card-note">
                <strong>Test Card:</strong> 4242 4242 4242 4242 | Any future date | Any 3-digit CVC
              </p>
            )}
          </form>

          <aside className="checkout-summary">
            <h2>Order Summary</h2>

            <div className="checkout-items">
              {cart.map((phone) => (
                <div key={phone._id} className="checkout-item">
                  <div className="checkout-item-info">
                    <p className="checkout-item-brand">{phone.brand}</p>
                    <p className="checkout-item-title">{phone.title}</p>
                    <p className="checkout-item-specs">
                      {phone.storage} • {phone.condition}
                    </p>
                  </div>
                  <p className="checkout-item-price">
                    {formatPrice(phone.price)}
                    {phone.listPrice > phone.price && <s className="checkout-item-was">{formatPrice(phone.listPrice)}</s>}
                  </p>
                </div>
              ))}
            </div>

            <div className="checkout-totals">
              <div className="checkout-total-row">
                <span>Subtotal ({cart.length} {cart.length === 1 ? 'item' : 'items'})</span>
                <span>{formatPrice(total)}</span>
              </div>
              <div className="checkout-total-row">
                <span>Delivery</span>
                <span className="free-delivery">FREE</span>
              </div>
              <div className="checkout-total-row checkout-grand-total">
                <span>Total</span>
                <span>{formatPrice(total)}</span>
              </div>
            </div>

            <div className="secure-payment-badge">
              <div>
                <strong>Secure Payment</strong>
                <p>Powered by Stripe</p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  )
}

export default Checkout
