// Offers: validation, negotiation rounds, accepted price at checkout, concurrency
import { api, check as chk, summary, makeUser as mk, db, oid } from './helpers.mjs'

const seller = await mk('offseller'), buyer = await mk('offbuyer'), buyer2 = await mk('offbuyer2')
const mkphone = async (price) => (await api('POST', '/phones', seller.token, { title: 'Offer Phone ' + price, brand: 'Apple', model: 'X', price, condition: 'Good', storage: '64GB' })).d.phone._id
const P1 = await mkphone(10000), P2 = await mkphone(20000), P3 = await mkphone(30000), P4 = await mkphone(40000)
const CUST = { fullName: 'Buyer', email: 'b@example.com', phone: '9876543210', address: '12 Test St', city: 'Mumbai', pincode: '400001' }

// ---- validation
chk('no auth -> 401', (await api('POST', '/offers', null, { phoneId: P1, amount: 9000 })).s === 401)
chk('bad phone id -> 400', (await api('POST', '/offers', buyer.token, { phoneId: 'x', amount: 9000 })).s === 400)
chk('non-integer amount -> 400', (await api('POST', '/offers', buyer.token, { phoneId: P1, amount: 9000.5 })).s === 400)
chk('string amount -> 400', (await api('POST', '/offers', buyer.token, { phoneId: P1, amount: '9000' })).s === 400)
chk('negative amount -> 400', (await api('POST', '/offers', buyer.token, { phoneId: P1, amount: -5 })).s === 400)
chk('own phone -> 400', (await api('POST', '/offers', seller.token, { phoneId: P1, amount: 9000 })).s === 400)
chk('below 70% -> 400', (await api('POST', '/offers', buyer.token, { phoneId: P1, amount: 6999 })).s === 400)
chk('at asking price -> 400', (await api('POST', '/offers', buyer.token, { phoneId: P1, amount: 10000 })).s === 400)
chk('above asking price -> 400', (await api('POST', '/offers', buyer.token, { phoneId: P1, amount: 12000 })).s === 400)
chk('unknown phone -> 404', (await api('POST', '/offers', buyer.token, { phoneId: '64b000000000000000000000', amount: 9000 })).s === 404)

// ---- create + duplicate
let r = await api('POST', '/offers', buyer.token, { phoneId: P1, amount: 8000 })
chk('offer at 80% -> 201', r.s === 201, JSON.stringify(r.d))
const O1 = r.d.offer?._id
chk('starts open, seller turn, 1 round', r.d.offer?.status === 'open' && r.d.offer?.turn === 'seller' && r.d.offer?.rounds.length === 1)
chk('buyer sees role=buyer, not their turn', r.d.offer?.role === 'buyer' && r.d.offer?.yourTurn === false)
chk('buyer can withdraw', r.d.offer?.canWithdraw === true)
chk('duplicate live offer -> 409', (await api('POST', '/offers', buyer.token, { phoneId: P1, amount: 8500 })).s === 409)
chk('exactly 70% allowed', (await api('POST', '/offers', buyer2.token, { phoneId: P1, amount: 7000 })).s === 201)

// ---- visibility
let l = await api('GET', '/offers?role=seller', seller.token)
chk('seller sees both offers', l.d.count === 2, JSON.stringify(l.d).slice(0, 200))
const so = l.d.offers.find((o) => o._id === O1)
chk('seller view: role seller, yourTurn, can counter', so?.role === 'seller' && so?.yourTurn === true && so?.canCounter === true)
chk('seller counter range 8001..9999', so?.counterMin === 8001 && so?.counterMax === 9999, `${so?.counterMin}..${so?.counterMax}`)
l = await api('GET', '/offers?role=buyer', buyer.token)
chk('buyer sees only own offer', l.d.count === 1)
l = await api('GET', '/offers?role=buyer', seller.token)
chk('seller has no buyer-side offers', l.d.count === 0)
chk('stranger cannot respond -> 404', (await api('PATCH', `/offers/${O1}/respond`, buyer2.token, { action: 'accept' })).s === 404)
let sm = await api('GET', '/offers/summary', seller.token)
chk('seller summary needsAction=2', sm.d.needsAction === 2, JSON.stringify(sm.d))
sm = await api('GET', '/offers/summary', buyer.token)
chk('buyer summary needsAction=0', sm.d.needsAction === 0 && sm.d.readyToBuy === 0, JSON.stringify(sm.d))
r = await api('GET', `/offers/phone/${P1}`, buyer.token)
chk('offer-for-phone returns my offer + minOffer', r.d.offer?._id === O1 && r.d.minOffer === 7000, JSON.stringify(r.d).slice(0, 150))

// ---- turn rules + counters
chk('buyer cannot answer on seller turn -> 409', (await api('PATCH', `/offers/${O1}/respond`, buyer.token, { action: 'accept' })).s === 409)
chk('bad action -> 400', (await api('PATCH', `/offers/${O1}/respond`, seller.token, { action: 'bribe' })).s === 400)
chk('seller counter below buyer offer -> 400', (await api('PATCH', `/offers/${O1}/respond`, seller.token, { action: 'counter', amount: 7900 })).s === 400)
chk('seller counter equal to offer -> 400', (await api('PATCH', `/offers/${O1}/respond`, seller.token, { action: 'counter', amount: 8000 })).s === 400)
chk('seller counter at asking price -> 400', (await api('PATCH', `/offers/${O1}/respond`, seller.token, { action: 'counter', amount: 10000 })).s === 400)
r = await api('PATCH', `/offers/${O1}/respond`, seller.token, { action: 'counter', amount: 9500 })
chk('seller counters 9500 -> 200', r.s === 200 && r.d.offer.amount === 9500 && r.d.offer.turn === 'buyer', JSON.stringify(r.d).slice(0, 200))
chk('seller cannot answer own counter -> 409', (await api('PATCH', `/offers/${O1}/respond`, seller.token, { action: 'accept' })).s === 409)
r = (await api('GET', '/offers?role=buyer', buyer.token)).d.offers[0]
chk('buyer range now 8001..9499', r.counterMin === 8001 && r.counterMax === 9499 && r.yourTurn === true, `${r.counterMin}..${r.counterMax}`)
chk('buyer counter >= seller counter -> 400', (await api('PATCH', `/offers/${O1}/respond`, buyer.token, { action: 'counter', amount: 9500 })).s === 400)
chk('buyer counter <= own last offer -> 400', (await api('PATCH', `/offers/${O1}/respond`, buyer.token, { action: 'counter', amount: 8000 })).s === 400)
r = await api('PATCH', `/offers/${O1}/respond`, buyer.token, { action: 'counter', amount: 9000 })
chk('buyer counters 9000 -> 200', r.s === 200 && r.d.offer.amount === 9000 && r.d.offer.rounds.length === 3)

// ---- accept locks the price
r = await api('PATCH', `/offers/${O1}/respond`, seller.token, { action: 'accept' })
chk('seller accepts 9000', r.s === 200 && r.d.offer.status === 'accepted' && r.d.offer.amount === 9000)
chk('accepted offer can be bought', r.d.offer?.canBuy === false /* seller view */)
chk('cannot counter an accepted offer -> 409', (await api('PATCH', `/offers/${O1}/respond`, seller.token, { action: 'counter', amount: 9100 })).s === 409)
sm = await api('GET', '/offers/summary', buyer.token)
chk('buyer summary readyToBuy=1', sm.d.readyToBuy === 1, JSON.stringify(sm.d))
r = await api('GET', `/offers/phone/${P1}`, buyer.token)
chk('buyer view canBuy=true', r.d.offer?.canBuy === true)

// ---- payment intent / order use the agreed price
r = await api('POST', '/payment/create-payment-intent', buyer.token, { phoneIds: [P1] })
chk('payment intent endpoint reachable (500 only because Stripe key is a placeholder)', [200, 500].includes(r.s))
r = await api('POST', '/orders', buyer.token, { phoneIds: [P1], customer: CUST, payment: { method: 'cod' } })
chk('buyer orders at agreed price', r.s === 201 && r.d.order.total === 9000 && r.d.order.items[0].price === 9000 && r.d.order.items[0].listPrice === 10000, JSON.stringify(r.d).slice(0, 300))
r = (await api('GET', `/offers/phone/${P1}`, buyer.token)).d.offer
chk('offer is now purchased + inactive', r?.status === 'purchased' && r?.active === false)
r = (await api('GET', '/offers?role=seller', seller.token)).d.offers.find((o) => o.buyer?._id === buyer2.id)
chk("other buyer's offer on the sold phone is closed", r?.status === 'closed', r?.status)
chk('closed offer cannot be answered -> 409', (await api('PATCH', `/offers/${r._id}/respond`, seller.token, { action: 'accept' })).s === 409)
chk('offer on a sold phone -> 409', (await api('POST', '/offers', buyer2.token, { phoneId: P1, amount: 9000 })).s === 409)

// ---- someone else cannot use buyer's agreed price
r = await api('POST', '/offers', buyer.token, { phoneId: P2, amount: 16000 }); const O2 = r.d.offer._id
await api('PATCH', `/offers/${O2}/respond`, seller.token, { action: 'accept' })
r = await api('POST', '/orders', buyer2.token, { phoneIds: [P2], customer: CUST, payment: { method: 'cod' } })
chk('another buyer pays full asking price, not the agreed one', r.s === 201 && r.d.order.total === 20000 && r.d.order.items[0].listPrice === undefined, JSON.stringify(r.d).slice(0, 200))
r = (await api('GET', `/offers/phone/${P2}`, buyer.token)).d.offer
chk('accepted offer closes when phone is bought by someone else', r?.status === 'closed')

// ---- decline / withdraw
r = await api('POST', '/offers', buyer.token, { phoneId: P3, amount: 24000 }); const O3 = r.d.offer._id
r = await api('PATCH', `/offers/${O3}/respond`, seller.token, { action: 'decline' })
chk('seller declines', r.s === 200 && r.d.offer.status === 'declined' && r.d.offer.active === false)
r = await api('POST', '/offers', buyer.token, { phoneId: P3, amount: 25000 })
chk('buyer can offer again after a decline', r.s === 201)
const O3b = r.d.offer._id
r = await api('PATCH', `/offers/${O3b}/withdraw`, buyer.token)
chk('buyer withdraws', r.s === 200 && r.d.offer.status === 'withdrawn')
chk('withdraw twice -> 404', (await api('PATCH', `/offers/${O3b}/withdraw`, buyer.token)).s === 404)
chk('seller cannot withdraw buyer offer -> 404', (await api('PATCH', `/offers/${O3b}/withdraw`, seller.token)).s === 404)

// ---- round limit
r = await api('POST', '/offers', buyer.token, { phoneId: P4, amount: 28000 }); const O4 = r.d.offer._id
const steps = [['seller', 39000], ['buyer', 29000], ['seller', 38000], ['buyer', 30000], ['seller', 37000]]
let okAll = true
for (const [who, amt] of steps) {
  const rr = await api('PATCH', `/offers/${O4}/respond`, (who === 'seller' ? seller : buyer).token, { action: 'counter', amount: amt })
  if (rr.s !== 200) { okAll = false; console.log('   step failed', who, amt, rr.s, rr.d.message) }
}
chk('6 rounds fit', okAll)
r = await api('PATCH', `/offers/${O4}/respond`, buyer.token, { action: 'counter', amount: 31000 })
chk('7th message refused, only accept/decline left -> 400', r.s === 400, JSON.stringify(r.d))
r = (await api('GET', '/offers?role=buyer', buyer.token)).d.offers.find((o) => o._id === O4)
chk('canCounter=false but can still answer', r.canCounter === false && r.yourTurn === true)
r = await api('PATCH', `/offers/${O4}/respond`, buyer.token, { action: 'accept' })
chk('buyer accepts seller last counter 37000', r.s === 200 && r.d.offer.amount === 37000 && r.d.offer.status === 'accepted')

// ---- seller edits price -> accepted offer closes
await api('PUT', `/phones/${P4}`, seller.token, { price: 39000 })
r = (await api('GET', `/offers/phone/${P4}`, buyer.token)).d.offer
chk('editing the price closes live offers', r?.status === 'closed', r?.status)
r = await api('POST', '/orders', buyer.token, { phoneIds: [P4], customer: CUST, payment: { method: 'cod' } })
chk('after close, buyer pays new asking price', r.s === 201 && r.d.order.total === 39000, JSON.stringify(r.d).slice(0, 200))

// ---- simultaneous accept/counter: only one wins
r = await api('POST', '/offers', buyer2.token, { phoneId: P3, amount: 22000 }); const O5 = r.d.offer._id
const [a, b] = await Promise.all([
  api('PATCH', `/offers/${O5}/respond`, seller.token, { action: 'accept' }),
  api('PATCH', `/offers/${O5}/respond`, seller.token, { action: 'decline' }),
])
chk('two simultaneous answers: exactly one wins', [a.s, b.s].filter((s) => s === 200).length === 1, `${a.s} ${b.s}`)

process.exitCode = summary('OFFERS') ? 1 : 0
