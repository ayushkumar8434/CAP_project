// Cancel with a reason, cart availability, refund failure keeps the order
import { api, check as chk, summary, makeUser as mk, db, oid } from './helpers.mjs'

const seller = await mk('cnseller'), buyer = await mk('cnbuyer'), other = await mk('cnother')
const mkphone = async (t, price = 10000) => (await api('POST', '/phones', seller.token, { title: t, brand: 'Apple', model: 'X', price, condition: 'Good', storage: '64GB' })).d.phone._id
const CUST = { fullName: 'B', email: 'b@example.com', phone: '9876543210', address: '12 Test St', city: 'Mumbai', pincode: '400001' }
const order = async (u, ids) => (await api('POST', '/orders', u.token, { phoneIds: ids, customer: CUST, payment: { method: 'cod' } })).d.order
const setOrder = async (id, update) => (await db()).collection('orders').updateOne({ _id: oid(id) }, update)
const status = async (id) => (await api('GET', `/phones/${id}`)).d.phone.status

// ---- availability endpoint
const P1 = await mkphone('Cn Phone 1'), P2 = await mkphone('Cn Phone 2', 15000)
let r = await api('GET', `/phones/availability?ids=${P1},${P2}`)
chk('availability: public, both available with prices', r.s === 200 && r.d.phones.length === 2 && r.d.phones.every((p) => p.status === 'available') && r.d.phones[1].price === 15000, JSON.stringify(r.d))
chk('availability: no ids -> 400', (await api('GET', '/phones/availability')).s === 400)
chk('availability: bad id -> 400', (await api('GET', `/phones/availability?ids=${P1},zzz`)).s === 400)
chk('availability: 21 ids -> 400', (await api('GET', `/phones/availability?ids=${Array(21).fill(P1).join(',')}`)).s === 400)
r = await api('GET', `/phones/availability?ids=64b000000000000000000000`)
chk('availability: unknown phone reported as gone', r.d.phones[0].status === 'gone' && r.d.phones[0].price === null)
const o0 = await order(other, [P2])
r = await api('GET', `/phones/availability?ids=${P1},${P2}`)
chk('availability: sold phone shows sold', r.d.phones.find((p) => p._id === P2).status === 'sold')

// ---- cancel with a reason
const o1 = await order(buyer, [P1])
chk('phone sold after order', (await status(P1)) === 'sold')
chk('other user cannot cancel -> 404', (await api('PATCH', `/orders/${o1._id}/cancel`, other.token, { reason: 'Other' })).s === 404)
r = await api('PATCH', `/orders/${o1._id}/cancel`, buyer.token, { reason: 'Found a better price' })
chk('cancel with reason -> 200', r.s === 200 && r.d.order.status === 'cancelled' && r.d.order.cancelReason === 'Found a better price', JSON.stringify(r.d).slice(0, 200))
chk('phone back on sale after cancel', (await status(P1)) === 'available')
chk('cancel twice -> 400', (await api('PATCH', `/orders/${o1._id}/cancel`, buyer.token, {})).s === 400)
chk('orders/mine shows reason', (await api('GET', '/orders/mine', buyer.token)).d.orders[0].cancelReason === 'Found a better price')
// reason not on the list is ignored, cancel without body works
const P3 = await mkphone('Cn Phone 3'); const o3 = await order(buyer, [P3])
r = await api('PATCH', `/orders/${o3._id}/cancel`, buyer.token)
chk('cancel without a body works, no reason stored', r.s === 200 && r.d.order.cancelReason === undefined)
const P4 = await mkphone('Cn Phone 4'); const o4 = await order(buyer, [P4])
r = await api('PATCH', `/orders/${o4._id}/cancel`, buyer.token, { reason: '<script>alert(1)</script>' })
chk('made-up reason is ignored, cancel still works', r.s === 200 && r.d.order.cancelReason === undefined)
// shipped orders cannot be cancelled
const P5 = await mkphone('Cn Phone 5'); const o5 = await order(buyer, [P5])
await setOrder(o5._id, { $set: { status: 'shipped' } })
chk('shipped order cannot be cancelled -> 400', (await api('PATCH', `/orders/${o5._id}/cancel`, buyer.token, { reason: 'Other' })).s === 400)

// ---- card order: the refund fails (placeholder Stripe key), so nothing changes
const P6 = await mkphone('Cn Phone 6'); const o6 = await order(buyer, [P6])
await setOrder(o6._id, { $set: { 'payment.method': 'card', 'payment.status': 'paid', 'payment.intentId': 'pi_fake_123' } })
r = await api('PATCH', `/orders/${o6._id}/cancel`, buyer.token, { reason: 'Other' })
chk('card refund failure -> 502, order not cancelled', r.s === 502 && /refund/i.test(r.d.message), JSON.stringify(r.d))
const mine = (await api('GET', '/orders/mine', buyer.token)).d.orders.find((o) => o._id === o6._id)
chk('order still placed + paid, phone still sold', mine.status === 'placed' && mine.payment.status === 'paid' && (await status(P6)) === 'sold')
process.exitCode = summary('CANCEL') ? 1 : 0
