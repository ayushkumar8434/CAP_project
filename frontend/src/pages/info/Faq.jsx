import { Link } from 'react-router-dom'
import { SUPPORT } from '../../config'
import './Info.css'
import { usePageTitle } from '../../hooks/usePageTitle'

const SECTIONS = [
  {
    title: 'Selling your phone',
    items: [
      ['How does the instant quote work?', 'Pick your phone model and storage, then answer a few questions about its condition. We calculate a price and show every addition and deduction, so you can see exactly how it was worked out. You do not need an account to see a price.'],
      ['Is the quote the final price?', 'No. It is an estimate based on your answers. The final offer is confirmed when your phone is checked at pickup, and it can be lower if the phone is in worse shape than you described.'],
      ['How does pickup work?', 'After you get a price, log in and choose a date (from tomorrow up to 14 days away) and a time slot. You can cancel the request from the Pickup requests page until the phone is picked up.'],
      ['What is the difference between selling to PocketPhone and listing it myself?', 'An instant quote is a fixed offer with a free pickup. Listing it yourself lets you set your own price and wait for a buyer, which can get more money but takes longer. We show both side by side when we have enough similar listings.'],
    ],
  },
  {
    title: 'Buying a phone',
    items: [
      ['What does the fair-price meter show?', 'It compares a phone’s price with similar phones. When there are not enough similar listings, it uses our own reference value for that model and condition, and says so. It is a guide, not a guarantee.'],
      ['How do I pay?', 'You can pay by card or choose cash on delivery. UPI, net banking and wallets are shown at checkout, but online payment for them is not processed yet, so those orders are saved as payment pending.'],
      ['Can I cancel an order?', 'Yes, from the Your orders page, as long as it has not shipped yet.'],
      ['Who sells the phones?', 'Phones are listed by PocketPhone and by other users. The seller’s name is shown on each phone page.'],
    ],
  },
]

function Faq() {
  usePageTitle('FAQ')
  return (
    <main className="info-page">
      <div className="info-inner">
        <p className="info-eyebrow">HELP</p>
        <h1>Frequently asked questions</h1>
        {SECTIONS.map((section) => (
          <section key={section.title} className="info-section">
            <h2>{section.title}</h2>
            {section.items.map(([q, a]) => (
              <details key={q} className="info-faq">
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </section>
        ))}
        <p className="info-foot">
          Still stuck?{' '}
          {SUPPORT.email ? <a href={`mailto:${SUPPORT.email}`}>Email {SUPPORT.email}</a> : 'Support details will be added here soon'}.
          {' '}See also our <Link to="/terms">terms</Link> and <Link to="/privacy">privacy policy</Link>.
        </p>
      </div>
    </main>
  )
}

export default Faq
