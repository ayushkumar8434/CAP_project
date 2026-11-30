import { Link } from 'react-router-dom'
import './Info.css'
import { usePageTitle } from '../../hooks/usePageTitle'

function Privacy() {
  usePageTitle('Privacy policy')
  return (
    <main className="info-page">
      <div className="info-inner info-prose">
        <p className="info-eyebrow">LEGAL</p>
        <h1>Privacy policy</h1>
        <p className="info-draft">Draft for review. Have this checked by a lawyer before you launch.</p>

        <h2>What we collect</h2>
        <p>When you sign up we store your name, email and a securely hashed password. For orders we store your delivery details. For pickup requests we store your pickup address, phone number and the answers you gave about your phone. Photos you upload for listings are stored on our server.</p>

        <h2>How we use it</h2>
        <p>We use this information to run your account, deliver orders, collect phones you sell, and show your listings. Your seller name is shown on your listings. Your email is not shown publicly.</p>

        <h2>Payments</h2>
        <p>Card details go directly to Stripe and never reach our servers.</p>

        <h2>Your choices</h2>
        <p>You can delete your listings from My Listings and cancel orders and pickup requests before they are processed. To ask for your data to be removed, contact support.</p>

        <p className="info-foot">See also the <Link to="/terms">terms of use</Link>.</p>
      </div>
    </main>
  )
}

export default Privacy
