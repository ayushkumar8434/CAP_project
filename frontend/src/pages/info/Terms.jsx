import { Link } from 'react-router-dom'
import './Info.css'
import { usePageTitle } from '../../hooks/usePageTitle'

function Terms() {
  usePageTitle('Terms of use')
  return (
    <main className="info-page">
      <div className="info-inner info-prose">
        <p className="info-eyebrow">LEGAL</p>
        <h1>Terms of use</h1>
        <p className="info-draft">Draft for review. Have this checked by a lawyer before you launch.</p>

        <h2>Using PocketPhone</h2>
        <p>PocketPhone lets you buy and sell pre-owned phones. You must give accurate information when you create an account, list a phone, request a quote or place an order.</p>

        <h2>Quotes</h2>
        <p>An instant quote is an estimate based on the answers you provide. The final offer is confirmed when the phone is checked at pickup and may be lower if the phone does not match your description.</p>

        <h2>Listings and orders</h2>
        <p>Sellers are responsible for the accuracy of their listings. A phone can be bought only once. You can cancel an order before it ships.</p>

        <h2>Payments</h2>
        <p>Card payments are handled by Stripe. We do not store your card details. Payment options other than card and cash on delivery may be shown as pending until they are enabled.</p>

        <h2>Changes</h2>
        <p>We may update these terms. Continuing to use the site means you accept the updated terms.</p>

        <p className="info-foot">Questions? Visit the <Link to="/faq">FAQ</Link>.</p>
      </div>
    </main>
  )
}

export default Terms
