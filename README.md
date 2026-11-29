# PocketPhone

A marketplace to **sell** your old phone and **buy** pre-owned phones.

- **Sell:** get an instant quote with every rupee explained, book a free pickup, or list the phone yourself.
- **Buy:** browse phones, see how each price compares with similar phones, and order with cash on delivery or card.

```
.
├── frontend/   React 19 + Vite (the website)
├── backend/    Node.js + Express + MongoDB (the API)
└── DEPLOYMENT.md   How to put it online (Vercel + Render + Atlas)
```

## Run it on your computer

You need Node.js 18 or newer and MongoDB running locally.

**1. Backend** (port 5001)

```bash
cd backend
npm install
cp .env.example .env        # then fill in MONGO_URI and JWT_SECRET
npm start
```

**2. Frontend** (port 5173), in a second terminal

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The frontend talks to http://localhost:5001/api by default.
To point it somewhere else, set `VITE_API_URL` (see `frontend/.env.example`).

### Sample data

```bash
cd backend
node src/seedDummyPhones.js     # 16 phones with photos (safe to run again)
node src/seedPhones.js          # older sample phones
```

### Make yourself an admin

The admin panel is at `/admin`. Give an existing user the role, then log in again:

```bash
cd backend
node src/makeAdmin.js you@example.com
```

## Folder guide

| Folder | What is inside |
|---|---|
| `frontend/src/pages` | One folder per screen: quote, orders, admin, checkout, sell, info pages |
| `frontend/src/components` | Navbar, hero, phone card, footer and other shared pieces |
| `frontend/src/config.js` | API address, social links, support details (read from `.env`) |
| `backend/src/controllers` | The logic behind each API |
| `backend/src/models` | MongoDB models: User, Phone, Order, SellRequest |
| `backend/src/data/phoneCatalog.js` | Reference prices used by quotes and the fair-price check |

## Good to know

- Prices in `phoneCatalog.js` are **estimates**, not live market prices. Change them to suit your market.
- Card payments need real Stripe test keys in `backend/.env` (`STRIPE_SECRET_KEY`) and `frontend/.env` (`VITE_STRIPE_PUBLISHABLE_KEY`).
- UPI, net banking and wallets are shown at checkout, but online payment for them is not processed yet.
- Uploaded phone photos are stored in `backend/uploads/`. On hosts with a temporary disk (such as Render's free plan) they are lost on restart.

More: `DEPLOYMENT.md` (going live), `STRIPE_INTEGRATION_GUIDE.md` (card payments).
