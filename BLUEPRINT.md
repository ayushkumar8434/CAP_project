# PocketPhone: project blueprint

A second-hand phone marketplace where **every price is explained**. You can sell a phone and see exactly how the offer was worked out, or buy one and see whether the price is fair, negotiate it, and rate the seller afterwards.

- Live site: https://cap-project-six.vercel.app (frontend on Vercel)
- Live API: https://pocket-phone.onrender.com (backend on Render, database on MongoDB Atlas)
- Repo: github.com/ayushkumar8434/CAP_project

---

## 1. How it is built

```
Browser (React 19 + Vite)  --->  Express API (Node)  --->  MongoDB
  frontend/  on Vercel             backend/  on Render       Atlas (live) / local (dev)
                                        |
                                        +--> Stripe (card payments, refunds)
```

| Part | Tech |
|---|---|
| Frontend | React 19, React Router, Vite, plain CSS, Stripe Elements |
| Backend | Node 18+, Express 5, Mongoose 9, JWT auth, bcrypt, multer + sharp (photos), nodemailer (email) |
| Database | MongoDB: users, phones (with price history), orders, offers, reviews, wishlists, sell requests, images |
| Payments | Stripe (cards). UPI, net banking and wallets are saved as "payment pending" |
| Hosting | Vercel (Root Directory `frontend`), Render (Root Directory `backend`, build `npm install`, start `npm start`) |

Rule used everywhere: **the server decides the price**. The browser only sends ids.

---

## 2. What is built

### Buying
| Feature | What it does |
|---|---|
| Browse and search | Search, brand, price, condition, storage filters, sort, pagination |
| Fair-price meter | Compares a phone with similar listings and says great, fair or high, only when there is enough data to compare |
| Phone page | Photos, specs, seller, share button, similar phones, trade-up estimate, **price history chart** |
| Compare phones | Pick up to 3 phones, see them side by side. The best value in each row is marked |
| Price-drop alerts | Save a phone and you get an email when the seller lowers the price. The saved card shows "Dropped ₹X" for 7 days |
| Make an offer | Negotiate the price (see section 3) |
| Cart | Live check against the server: sold phones are flagged, price changes are shown, checkout is blocked until fixed. Undo on remove, "Move to wishlist" |
| Wishlist | Saved on the server, so it follows the user to any device |
| Checkout | Card (Stripe), UPI, net banking, wallet, cash on delivery |
| Orders | Timeline (placed, shipped, delivered), receipt page, cancel with a reason |
| Reviews | Rate the seller after delivery |

### Selling
| Feature | What it does |
|---|---|
| Instant quote | Pick a model, answer condition questions, get a price. Every addition and deduction is listed |
| Phone X-ray | A drawing of the phone that changes with the answers. Hover a price line and that part of the phone lights up |
| Pickup request | Book a pickup slot after the quote |
| List a phone yourself | Photos (up to 4), price, condition. Manage under My Listings (mark sold, delete) |
| Offers inbox | Accept, decline or counter offers on your phones |
| Seller dashboard | Live listings, offers waiting, phones sold, sales value, deals closed through offers, rating, recent sales |

### Trust
- **PocketPhone Assured** badge. It claims only four things we can prove: price locked at checkout, one buyer per phone, cancel before shipping, pay on delivery. It states clearly that it is not an inspection or a warranty.
- **Verified reviews.** Only a buyer of a delivered order can review, once per phone. Only the first name is shown.

### Platform
- Accounts: forgot password and reset by email (token is hashed, works once, expires in 1 hour, same answer for unknown emails)
- Emails (SMTP optional): password reset, new offer, counter, accepted, declined, order placed, shipped, delivered, cancelled, a sale, price drop
- Photos stored in MongoDB, resized to 1200px WEBP (about 100 KB each), so they survive redeploys
- Admin panel: all orders, change status, all pickup requests (admin role is set with `node src/makeAdmin.js email`)
- Toasts with Undo, confirm dialogs, skeleton loading, page titles, receipts, FAQ, Terms, Privacy
- Motion: page fade, scroll reveal, 3D card tilt, cursor spotlight, price ticker, respects "reduce motion"
- Security basics: JWT, bcrypt, rate limits on public endpoints, upload file-signature check, CORS limited to the site, atomic "one buyer per phone"

---

## 3. What makes it different

| Idea | Why it matters |
|---|---|
| **Every rupee explained** (quote with a line per deduction, X-ray drawing) | Sellers distrust "black box" prices. This is the headline feature |
| **Offer negotiation** | Offer, counter, accept, with a 70% floor, 6 rounds, 48h to answer, 24h to buy at the agreed price. Needs no extra tools, and sellers keep control |
| **Cart that checks itself** | Nobody pays for a phone that was already sold. Most small marketplaces miss this |
| **Verified-purchase reviews** | Reviews cannot be faked by people who never bought |
| **Honest claims** | No made-up "32-point check" or warranty. Easy to defend in an interview |
| **Cancel with a reason, card refund included** | Reasons show sellers why buyers leave. Refund happens before the cancel |

### Engineering points for the resume
- Offers and orders use atomic Mongo updates, so two people cannot take the same phone or answer the same offer at once. This is covered by a concurrency test.
- A partial unique index allows one live offer per buyer and phone, and a unique index allows one review per phone in an order.
- The server recalculates price at checkout and also for the Stripe payment amount.
- Offers expire lazily on read, so no background job is needed.

---

## 4. Data model (MongoDB collections)

| Collection | Key fields |
|---|---|
| users | name, email, password (hashed), role |
| phones | title, brand, model, price, condition, storage, status (available, sold, reserved), images, seller |
| orders | user, reference, items (snapshot incl. seller, offer list price), total, customer, payment, status, history, cancelReason |
| offers | phone, buyer, seller, listPrice, amount, turn, status, rounds[], expiresAt |
| reviews | order, phone, buyer, seller, rating 1 to 5, comment |
| wishlists | user, phones[] |
| images | name, contentType, data (WEBP bytes), owner |
| sellrequests | user, quote snapshot, pickup slot, status |

---

## 5. Known gaps (be honest about these)

Fixed since the first version: photos lost on redeploy (now in MongoDB), no password reset, no notifications, tests missing from the repo, missing `og-image.png`.

| Gap | Impact | Fix |
|---|---|---|
| **Stripe keys are placeholders** | Card payment and card refund do not work live. The refund success path was never tested against real Stripe | Add Stripe test keys, then pay, cancel and check the refund |
| **Email needs SMTP settings on Render** | Without `SMTP_HOST` etc. the emails only appear in the server log, so password reset does not reach users | Add the SMTP variables (see `DEPLOYMENT.md`) |
| **UPI, net banking, wallet are not real** | Orders stay "payment pending" | Use Stripe or Razorpay for these, or hide them |
| **Sellers are never paid** | The sell flow ends at a pickup request. There is no inspection or payout | Out of scope for a demo. Say so clearly |
| **Old photos on Render are gone** | Listings uploaded before the change point to files that no longer exist | Re-upload, or delete those listings |
| **Render free plan sleeps** | First request after idle takes 30 to 60 seconds | Cron ping, or a paid plan |
| **Rate limits are in memory** | Reset on restart, not shared across servers | Fine for now |
| **No email verification** | Anyone can sign up with someone else's email | Send a confirm link |
| Social links and support email are defaults | Footer icons open the platform home pages | Set the `VITE_*` variables |
| Browser tests need Chrome on your machine | They do not run in CI | API tests do run in CI |

---

## 6. What to add next

Only buy and sell features.

### Do first
1. Add real **Stripe test keys** and run pay, cancel, refund once.
2. Add the **SMTP variables** on Render (Gmail app password is enough) and try "Forgot password" on the live site.
3. **Email verification** on sign up.

### Strong additions
4. **Saved searches with alerts**: "iPhone 13 under ₹30,000, 128GB". Email when a match is listed.
5. **Seller reply** to a review, and report a review.
6. **Make offers on several phones at once** from a seller (bundle price).
7. **Admin dashboard with charts** (orders per day, top brands, refunds).
8. **Order tracking page** with a shareable link.

### Nice to have
9. Search suggestions as you type, recently viewed phones.
10. PWA install and offline cart.
11. Accessibility pass and a Lighthouse score above 90.
12. Real payments for UPI and wallets through a gateway.

---

## 7. Resume bullets (copy and edit)

- Built **PocketPhone**, a second-hand phone marketplace (React, Node/Express, MongoDB, Stripe) with an instant sell quote that itemises every price adjustment.
- Designed a **price negotiation system** (offer, counter, accept) with atomic state transitions, auto-expiry and server-enforced checkout prices.
- Added **verified-purchase seller reviews** with unique-index guarantees and aggregated ratings.
- Made the cart **self-correcting**: it re-checks availability and price against the server and blocks checkout on sold phones.
- Added **price history and price-drop email alerts**, a **compare-phones** page and a **seller dashboard** built from MongoDB aggregations.
- Wrote **190+ API checks and 100+ browser checks**, run in CI (GitHub Actions) with a MongoDB service container.
- Deployed on Vercel, Render and MongoDB Atlas, with rate limiting, JWT auth, resized photo storage in MongoDB and hashed single-use password-reset tokens.

---

## 8. Run it locally

```
# Terminal 1: backend (local MongoDB must be running)
cd backend
MONGO_URI=mongodb://localhost:27017/newphone npm run dev     # http://localhost:5001

# Terminal 2: frontend
cd frontend
npm run dev                                                   # http://localhost:5173 (or the next free port)
```

Tests: `cd backend && npm test` (API, needs the backend running). `cd frontend && npm run test:e2e` (browser, needs Chrome and the dev server). CI runs the frontend lint and build and the API tests on every push.

Seed phones: `cd backend && node src/seedDummyPhones.js`. Make an admin: `node src/makeAdmin.js user@example.com`.
Deploy steps are in `DEPLOYMENT.md`.
