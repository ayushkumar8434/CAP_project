// Reviews: only delivered orders, one per phone, public summary
import { api, check as chk, summary, makeUser as mk, db, oid } from './helpers.mjs'

const seller = await mk('revseller'), b1 = await mk('revbuyer1'), b2 = await mk('revbuyer2'), other = await mk('revother')
const mkphone = async (t) => (await api('POST', '/phones', seller.token, { title: t, brand: 'Apple', model: 'X', price: 10000, condition: 'Good', storage: '64GB' })).d.phone._id
const P1 = await mkphone('Rev Phone 1'), P2 = await mkphone('Rev Phone 2')
const CUST = { fullName: 'B', email: 'b@example.com', phone: '9876543210', address: '12 Test St', city: 'Mumbai', pincode: '400001' }
const order = async (u, ids) => (await api('POST', '/orders', u.token, { phoneIds: ids, customer: CUST, payment: { method: 'cod' } })).d.order
const setOrder = async (id, update) => (await db()).collection('orders').updateOne({ _id: oid(id) }, update)
const deliver = (id) => setOrder(id, { $set: { status: 'delivered' } })

const o1 = await order(b1, [P1]); const o2 = await order(b2, [P2])
chk('order item stores the seller', o1.items[0].seller === seller.id, JSON.stringify(o1.items[0]))
const review = (u, body) => api('POST', '/reviews', u.token, body)

chk('no auth -> 401', (await review({}, { orderId: o1._id, phoneId: P1, rating: 5 })).s === 401)
chk('review before delivery -> 400', (await review(b1, { orderId: o1._id, phoneId: P1, rating: 5 })).s === 400)
await deliver(o1._id); await deliver(o2._id)
chk('rating 0 -> 400', (await review(b1, { orderId: o1._id, phoneId: P1, rating: 0 })).s === 400)
chk('rating 6 -> 400', (await review(b1, { orderId: o1._id, phoneId: P1, rating: 6 })).s === 400)
chk('rating 3.5 -> 400', (await review(b1, { orderId: o1._id, phoneId: P1, rating: 3.5 })).s === 400)
chk('rating "5" string -> 400', (await review(b1, { orderId: o1._id, phoneId: P1, rating: '5' })).s === 400)
chk('bad ids -> 400', (await review(b1, { orderId: 'x', phoneId: P1, rating: 5 })).s === 400)
chk("someone else's order -> 404", (await review(other, { orderId: o1._id, phoneId: P1, rating: 5 })).s === 404)
chk('phone not in that order -> 404', (await review(b1, { orderId: o1._id, phoneId: P2, rating: 5 })).s === 404)
let r = await review(b1, { orderId: o1._id, phoneId: P1, rating: 5, comment: '  Great seller, phone as described.  ' })
chk('verified buyer reviews -> 201', r.s === 201 && r.d.review.rating === 5 && r.d.review.comment === 'Great seller, phone as described.', JSON.stringify(r.d))
chk('second review of same item -> 409', (await review(b1, { orderId: o1._id, phoneId: P1, rating: 1 })).s === 409)
r = await review(b2, { orderId: o2._id, phoneId: P2, rating: 3, comment: 'x'.repeat(900) })
chk('long comment is cut to 500 and accepted', r.s === 201 && r.d.review.comment.length === 500)

// ---- public summary
r = await api('GET', `/reviews/seller/${seller.id}`)
chk('public summary needs no login', r.s === 200)
chk('count 2, average 4', r.d.count === 2 && r.d.average === 4, JSON.stringify(r.d).slice(0, 200))
chk('breakdown 5->1, 3->1', r.d.breakdown['5'] === 1 && r.d.breakdown['3'] === 1 && r.d.breakdown['1'] === 0)
chk('shows first name only', r.d.reviews.every((x) => !/Kumar/.test(x.buyerName)) && r.d.reviews[0].buyerName.startsWith('revbuyer'), JSON.stringify(r.d.reviews[0]))
chk('review leaks no buyer id/email', !JSON.stringify(r.d).includes('@example.com') && !('buyer' in r.d.reviews[0]))
r = await api('GET', `/reviews/seller/${other.id}`)
chk('seller with no reviews: count 0, average null', r.d.count === 0 && r.d.average === null)
chk('bad seller id -> 400', (await api('GET', '/reviews/seller/zzz')).s === 400)

// ---- orders/mine carries the review
r = await api('GET', '/orders/mine', b1.token)
chk('my orders show my review on the item', r.d.orders[0].items[0].review?.rating === 5, JSON.stringify(r.d.orders[0].items[0]))
r = await api('GET', '/orders/mine', other.token)
chk('other user sees no orders', r.d.count === 0)

// ---- cancelled order cannot be reviewed; a seller cannot review own sale
const P3 = await mkphone('Rev Phone 3')
const o3 = await order(b1, [P3])
await api('PATCH', `/orders/${o3._id}/cancel`, b1.token)
await setOrder(o3._id, { $set: { status: 'cancelled' } })
chk('cancelled order cannot be reviewed -> 400', (await review(b1, { orderId: o3._id, phoneId: P3, rating: 5 })).s === 400)
// old-style order (no seller on the item) falls back to the listing
const P4 = await mkphone('Rev Phone 4')
const o4 = await order(b2, [P4])
await setOrder(o4._id, { $set: { status: 'delivered' }, $unset: { 'items.0.seller': '' } })
r = await review(b2, { orderId: o4._id, phoneId: P4, rating: 4 })
chk('order without stored seller still works', r.s === 201 && r.d.review.seller === seller.id, JSON.stringify(r.d))
process.exitCode = summary('REVIEWS') ? 1 : 0
