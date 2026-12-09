// Email verification, saved searches, review reply and report, admin overview, tracking link, search suggestions
import crypto from 'node:crypto'
import { api, check as chk, summary, makeUser as mk, makePhone, placeOrder, db, oid } from './helpers.mjs'
import { cleanParams, describe, matches } from '../src/services/savedSearches.js'
import { requireVerifiedEmail } from '../src/middleware/requireVerified.js'

const sha = (t) => crypto.createHash('sha256').update(t).digest('hex')
const col = async (name) => (await db()).collection(name)

// ---------------- email verification
const nu = await mk('verif')
let r = await api('POST', '/auth/login', null, { email: nu.email, password: 'Test@123456' })
chk('new account starts unverified', r.d.user.emailVerified === false)
chk('profile says unverified too', (await api('GET', '/users/me', nu.token)).d.user.emailVerified === false)
chk('verify: bad token -> 400', (await api('POST', '/auth/verify', null, { token: 'nope' })).s === 400)
chk('verify: unknown token -> 400', (await api('POST', '/auth/verify', null, { token: crypto.randomBytes(32).toString('hex') })).s === 400)
const vt = crypto.randomBytes(32).toString('hex')
await (await col('users')).updateOne({ _id: oid(nu.id) }, { $set: { verifyTokenHash: sha(vt), verifyExpires: new Date(Date.now() + 3600_000) } })
chk('verify: valid token -> 200', (await api('POST', '/auth/verify', null, { token: vt })).s === 200)
chk('verify: now verified', (await api('GET', '/users/me', nu.token)).d.user.emailVerified === true)
chk('verify: link works only once', (await api('POST', '/auth/verify', null, { token: vt })).s === 400)
chk('resend: needs login', (await api('POST', '/auth/resend-verification')).s === 401)
chk('resend: already confirmed says so', /already/i.test((await api('POST', '/auth/resend-verification', nu.token)).d.message))
const un = await mk('verif2')
r = await api('POST', '/auth/resend-verification', un.token)
chk('resend: unverified user gets a new link', r.s === 200 && /new link/.test(r.d.message))
const stored = await (await col('users')).findOne({ _id: oid(un.id) })
chk('a link hash is stored, not the link', /^[a-f0-9]{64}$/.test(stored.verifyTokenHash || '') && stored.verifyExpires > new Date())
const oldTok = crypto.randomBytes(32).toString('hex')
await (await col('users')).updateOne({ _id: oid(un.id) }, { $set: { verifyTokenHash: sha(oldTok), verifyExpires: new Date(Date.now() - 1000) } })
chk('verify: expired link -> 400', (await api('POST', '/auth/verify', null, { token: oldTok })).s === 400)
chk('login never leaks the token hash', !JSON.stringify((await api('POST', '/auth/login', null, { email: un.email, password: 'Test@123456' })).d).includes('verifyTokenHash'))
// the guard: only active with email set up, or REQUIRE_VERIFIED_EMAIL=true
const run = async (userId) => {
  let out = 'next'
  const res = { status: (c) => ({ json: (b) => { out = `${c}:${b.code}` } }) }
  await requireVerifiedEmail({ user: { id: userId } }, res, (e) => { if (e) out = 'error' })
  return out
}
delete process.env.REQUIRE_VERIFIED_EMAIL
chk('guard: off by default without email set up', (await run(un.id)) === 'next')
process.env.REQUIRE_VERIFIED_EMAIL = 'true'
chk('guard: unverified user blocked with email_not_verified', (await run(un.id)) === '403:email_not_verified')
chk('guard: verified user passes', (await run(nu.id)) === 'next')
const legacy = await mk('legacy')
await (await col('users')).updateOne({ _id: oid(legacy.id) }, { $unset: { emailVerified: '' } })
chk('guard: old account without the field passes', (await run(legacy.id)) === 'next')
delete process.env.REQUIRE_VERIFIED_EMAIL

// ---------------- saved searches (rules)
chk('cleanParams keeps only known keys and numbers', JSON.stringify(cleanParams({ q: ' iphone ', brand: '', maxPrice: '30000', evil: 'x', minPrice: '' })) === '{"q":"iphone","maxPrice":30000}')
chk('describe reads well', describe({ q: 'iphone', brand: 'Apple', storage: '128GB', maxPrice: 30000 }) === 'iphone · Apple · 128GB · up to ₹30,000')
const ph = { title: 'iPhone 13 128GB', brand: 'Apple', model: 'iPhone 13', price: 25000, condition: 'Good', storage: '128GB' }
chk('matches: word, brand, price, storage', matches(ph, { q: 'iphone', brand: 'apple', maxPrice: 30000, storage: '128GB' }))
chk('matches: price too high', !matches(ph, { maxPrice: 20000 }))
chk('matches: price too low', !matches(ph, { minPrice: 26000 }))
chk('matches: wrong brand', !matches(ph, { brand: 'Samsung' }))
chk('matches: wrong storage', !matches(ph, { storage: '256GB' }))
chk('matches: wrong condition', !matches(ph, { condition: 'Excellent' }))
chk('matches: no filters match everything', matches(ph, {}))

// ---------------- saved searches (API)
const ss = await mk('searcher'), sl = await mk('searchsell')
chk('saved search: login needed', (await api('POST', '/saved-searches', null, { brand: 'Apple' })).s === 401)
chk('saved search: nothing chosen -> 400', (await api('POST', '/saved-searches', ss.token, {})).s === 400)
chk('saved search: bad condition -> 400', (await api('POST', '/saved-searches', ss.token, { condition: 'Brand New' })).s === 400)
chk('saved search: min above max -> 400', (await api('POST', '/saved-searches', ss.token, { minPrice: 9000, maxPrice: 100 })).s === 400)
r = await api('POST', '/saved-searches', ss.token, { brand: 'Apple', maxPrice: 15000 })
chk('saved search: created with a readable label', r.s === 201 && r.d.search.label === 'Apple · up to ₹15,000', JSON.stringify(r.d))
const sid = r.d.search._id
r = await api('POST', '/saved-searches', ss.token, { brand: 'Apple', maxPrice: 15000 })
chk('saved search: same search again is not duplicated', r.s === 200 && r.d.existed === true)
chk('saved search: starts with 0 new', (await api('GET', '/saved-searches', ss.token)).d.searches[0].newCount === 0)
await new Promise((x) => setTimeout(x, 30))
await makePhone(sl, 'Match One', 12000)
await makePhone(sl, 'Too Pricey', 20000)
r = await api('GET', '/saved-searches', ss.token)
chk('saved search: counts 1 new match (the other is above the price)', r.d.searches[0].newCount === 1, JSON.stringify(r.d.searches[0].newCount))
chk('saved search: only mine are listed', (await api('GET', '/saved-searches', sl.token)).d.count === 0)
chk('saved search: seen -> 404 for a stranger', (await api('PATCH', `/saved-searches/${sid}/seen`, sl.token)).s === 404)
await api('PATCH', `/saved-searches/${sid}/seen`, ss.token)
chk('saved search: opening it resets the count', (await api('GET', '/saved-searches', ss.token)).d.searches[0].newCount === 0)
chk('saved search: stranger cannot delete -> 404', (await api('DELETE', `/saved-searches/${sid}`, sl.token)).s === 404)
chk('saved search: owner deletes', (await api('DELETE', `/saved-searches/${sid}`, ss.token)).s === 200)
for (let i = 0; i < 10; i++) await api('POST', '/saved-searches', ss.token, { q: `word${i}` })
chk('saved search: the 11th is refused', (await api('POST', '/saved-searches', ss.token, { q: 'one more' })).s === 400)

// ---------------- review reply and report
const rs = await mk('rvsell'), rb = await mk('rvbuy'), rx = await mk('rvother')
const RP = await makePhone(rs, 'Reply Phone', 10000)
const ro = await placeOrder(rb, [RP])
await (await col('orders')).updateOne({ _id: oid(ro._id) }, { $set: { status: 'delivered' } })
const rev = (await api('POST', '/reviews', rb.token, { orderId: ro._id, phoneId: RP, rating: 2, comment: 'Slow to answer' })).d.review
chk('reply: empty -> 400', (await api('POST', `/reviews/${rev._id}/reply`, rs.token, { text: '  ' })).s === 400)
chk('reply: not the reviewed seller -> 404', (await api('POST', `/reviews/${rev._id}/reply`, rx.token, { text: 'hi' })).s === 404)
chk('reply: buyer cannot reply to own review -> 404', (await api('POST', `/reviews/${rev._id}/reply`, rb.token, { text: 'hi' })).s === 404)
r = await api('POST', `/reviews/${rev._id}/reply`, rs.token, { text: 'Sorry about that, I was travelling.' })
chk('reply: seller answers', r.s === 200 && r.d.review.reply.text === 'Sorry about that, I was travelling.')
chk('reply: only once -> 409', (await api('POST', `/reviews/${rev._id}/reply`, rs.token, { text: 'again' })).s === 409)
r = await api('GET', `/reviews/seller/${rs.id}`)
chk('public summary shows the reply', r.d.reviews[0].reply?.text === 'Sorry about that, I was travelling.')
chk('report: reviewer cannot report own review -> 400', (await api('POST', `/reviews/${rev._id}/report`, rb.token, { reason: 'Spam' })).s === 400)
chk('report: needs login', (await api('POST', `/reviews/${rev._id}/report`, null, { reason: 'Spam' })).s === 401)
r = await api('POST', `/reviews/${rev._id}/report`, rs.token, { reason: 'Not a real buyer' })
chk('report: seller can report', r.s === 201)
chk('report: same person twice -> 409', (await api('POST', `/reviews/${rev._id}/report`, rs.token, { reason: 'Spam' })).s === 409)
chk('report: a review is still shown until an admin acts', (await api('GET', `/reviews/seller/${rs.id}`)).d.count === 1)

// ---------------- admin: overview and hiding reviews
const admin = await mk('rvadmin')
chk('admin stats: normal user -> 403', (await api('GET', '/admin/stats', rs.token)).s === 403)
chk('admin reported: normal user -> 403', (await api('GET', '/admin/reviews/reported', rs.token)).s === 403)
await (await col('users')).updateOne({ _id: oid(admin.id) }, { $set: { role: 'admin' } })
const adminToken = (await api('POST', '/auth/login', null, { email: admin.email, password: 'Test@123456' })).d.token
r = await api('GET', '/admin/stats', adminToken)
chk('admin stats: 14 days, in order, with numbers', r.s === 200 && r.d.perDay.length === 14 && r.d.perDay[0].date < r.d.perDay[13].date && typeof r.d.totals.users === 'number', JSON.stringify(r.d.perDay?.[13]))
chk('admin stats: today shows the test orders', r.d.perDay[13].orders >= 1 && r.d.perDay[13].revenue >= 10000)
chk('admin stats: totals add up', r.d.totals.orders >= r.d.totals.cancelled && r.d.totals.revenue >= 10000)
r = await api('GET', '/admin/reviews/reported', adminToken)
chk('admin sees the reported review with its count', r.s === 200 && r.d.reviews.some((x) => x._id === rev._id && x.reportCount === 1))
chk('admin hide: needs a boolean -> 400', (await api('PATCH', `/admin/reviews/${rev._id}`, adminToken, { hidden: 'yes' })).s === 400)
chk('admin hide: normal user -> 403', (await api('PATCH', `/admin/reviews/${rev._id}`, rs.token, { hidden: true })).s === 403)
chk('admin hides the review', (await api('PATCH', `/admin/reviews/${rev._id}`, adminToken, { hidden: true })).d.review.hidden === true)
r = await api('GET', `/reviews/seller/${rs.id}`)
chk('hidden review leaves the public summary and the average', r.d.count === 0 && r.d.average === null)
chk('hidden review leaves the seller dashboard rating', (await api('GET', '/seller/dashboard', rs.token)).d.rating.count === 0)
await api('PATCH', `/admin/reviews/${rev._id}`, adminToken, { hidden: false })
chk('un-hiding brings it back', (await api('GET', `/reviews/seller/${rs.id}`)).d.count === 1)

// ---------------- tracking link
let mine = (await api('GET', '/orders/mine', rb.token)).d.orders[0]
chk('every order has a tracking token', /^[a-f0-9]{32}$/.test(mine.trackToken || ''), mine.trackToken)
r = await api('GET', `/track/${mine.trackToken}`)
chk('tracking is public and shows status and items', r.s === 200 && r.d.order.reference === mine.reference && r.d.order.status === 'delivered' && r.d.order.items[0].title === 'Reply Phone')
const body = JSON.stringify(r.d)
chk('tracking hides name, email, phone, address and price', !/b@example\.com|9876543210|12 Test St|Test Buyer|10000|payment/i.test(body), body)
chk('tracking shows only the city', r.d.order.city === 'Mumbai')
chk('tracking: wrong token -> 404', (await api('GET', `/track/${crypto.randomBytes(16).toString('hex')}`)).s === 404)
chk('tracking: odd token -> 404', (await api('GET', '/track/..%2Fadmin')).s === 404)
await (await col('orders')).updateOne({ _id: oid(mine._id) }, { $unset: { trackToken: '' } })
mine = (await api('GET', '/orders/mine', rb.token)).d.orders[0]
chk('an older order without a token gets one when listed', /^[a-f0-9]{32}$/.test(mine.trackToken || ''))
chk('and the new token works', (await api('GET', `/track/${mine.trackToken}`)).s === 200)

// ---------------- search suggestions
await makePhone(rs, 'Suggest Alpha', 11000)
chk('suggest: one letter -> empty list', (await api('GET', '/phones/suggest?q=a')).d.suggestions.length === 0)
r = await api('GET', '/phones/suggest?q=app')
chk('suggest: brand comes first', r.s === 200 && r.d.suggestions[0]?.type === 'brand' && r.d.suggestions[0]?.label === 'Apple', JSON.stringify(r.d.suggestions))
chk('suggest: at most 6 items', r.d.suggestions.length <= 6)
chk('suggest: regex characters are harmless', (await api('GET', '/phones/suggest?q=' + encodeURIComponent('.*(['))).s === 200)
chk('suggest: no match -> empty', (await api('GET', '/phones/suggest?q=zzzzqqq')).d.suggestions.length === 0)

process.exitCode = summary('EXTRAS: verification, saved searches, reviews, admin, tracking, suggestions') ? 1 : 0
