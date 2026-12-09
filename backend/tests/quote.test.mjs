// The sell quote: every rupee must be explained, and the server alone decides the price.
import { api, check as chk, summary } from './helpers.mjs'
import { computeQuote } from '../src/services/quoteEngine.js'

const best = { screen: 'flawless', body: 'perfect', battery: 'excellent', warranty: 'expired', age: '0-1', faults: [], accessories: [] }

// ---- catalog and ticker
let r = await api('GET', '/quotes/catalog')
chk('catalog lists brands with models and storages', r.s === 200 && Object.keys(r.d.brands).length >= 5 && r.d.brands.Apple[0].storages.length > 0)
chk('catalog lists the questions with options', Object.keys(r.d.questions).join() === 'screen,body,battery,warranty,age' && r.d.questions.screen.options.length >= 3)
chk('catalog has fault, accessory and pickup slot lists', r.d.faults.length > 0 && r.d.accessories.length > 0 && r.d.slots.length === 3)
const model = r.d.brands.Apple.find((m) => m.name === 'iPhone 13')
const storage = model.storages[0]
r = await api('GET', '/quotes/ticker')
chk('ticker has reference values and says they are references', r.s === 200 && r.d.items.length > 10 && /Reference|reference/.test(r.d.note) && r.d.items.every((i) => i.upTo > 0))

// ---- the quote adds up
const q = (extra = {}) => api('POST', '/quotes/estimate', null, { modelId: model.id, storage, powersOn: true, ...best, ...extra })
r = await q()
chk('estimate works without logging in', r.s === 200 && r.d.success)
chk('flawless phone gets the full reference value, no deductions', r.d.quote.amount === r.d.quote.base && r.d.quote.breakdown.length === 1)
r = await q({ screen: 'cracked', body: 'major', battery: 'weak', age: '3+', faults: ['camera', 'network'], accessories: ['box', 'charger'] })
const bd = r.d.quote.breakdown
chk('every line adds up to the final price (nothing hidden)', bd.reduce((n, l) => n + l.amount, 0) === r.d.quote.amount, JSON.stringify(bd))
chk('first line is the base, deductions are negative, bonuses positive', bd[0].kind === 'base' && bd.filter((l) => l.kind === 'deduction').every((l) => l.amount < 0) && bd.filter((l) => l.kind === 'bonus').every((l) => l.amount > 0))
chk('each line names what it is for', bd.every((l) => typeof l.label === 'string' && l.label.length > 3))
chk('all amounts are in steps of 50 rupees', bd.every((l) => l.amount % 50 === 0) && r.d.quote.amount % 50 === 0)
chk('a worse phone is worth less than a better one', r.d.quote.amount < (await q()).d.quote.amount)
chk('price range is at most the price and 95% of it, rounded', r.d.quote.max === r.d.quote.amount && r.d.quote.min <= r.d.quote.amount && r.d.quote.min >= r.d.quote.amount * 0.9)
r = await q({ powersOn: false })
chk('a phone that does not switch on is valued as parts', r.d.quote.amount < r.d.quote.base * 0.3 && r.d.quote.breakdown.some((l) => /does not switch on/.test(l.label)))
r = await q({ screen: 'faulty', body: 'back_cracked', battery: 'weak', age: '3+', faults: ['camera', 'speaker_mic', 'charging_port', 'buttons', 'biometrics', 'wifi_bluetooth', 'network'] })
chk('stacking every fault never goes below the 10% floor, and says so', r.d.quote.amount >= Math.round((r.d.quote.base * 0.1) / 50) * 50 && r.d.quote.breakdown.some((l) => /Minimum offer/.test(l.label)))
r = await q({ warranty: 'active', accessories: ['box', 'bill', 'charger'] })
chk('warranty and accessories add money', r.d.quote.amount > r.d.quote.base && r.d.quote.breakdown.some((l) => l.kind === 'bonus'))

// ---- bad input is refused, and the client cannot set a price
chk('unknown model -> 400', (await q({ modelId: 'no-such-phone' })).s === 400)
chk('storage the model does not have -> 400', (await q({ storage: '1TB' })).s === 400)
chk('invalid screen option -> 400', (await q({ screen: 'shiny' })).s === 400)
chk('unknown fault -> 400', (await q({ faults: ['made_up'] })).s === 400)
chk('unknown accessory -> 400', (await q({ accessories: ['gold'] })).s === 400)
chk('missing answers -> 400', (await api('POST', '/quotes/estimate', null, { modelId: model.id, storage, powersOn: true })).s === 400)
r = await q({ amount: 999999, base: 999999, price: 999999 })
chk('a price sent by the client is ignored', r.d.quote.amount === r.d.quote.base && r.d.quote.amount < 100000)
chk('duplicate faults count once', computeQuote({ modelId: model.id, storage, powersOn: true, ...best, faults: ['camera', 'camera', 'camera'] }).amount === computeQuote({ modelId: model.id, storage, powersOn: true, ...best, faults: ['camera'] }).amount)
chk('engine alone gives the same answer as the API', computeQuote({ modelId: model.id, storage, powersOn: true, ...best, screen: 'scratches' }).amount === (await q({ screen: 'scratches' })).d.quote.amount)

// ---- pickup requests need a login
chk('pickup request: login needed', (await api('POST', '/sell-requests', null, {})).s === 401)
chk('pickup request: empty body -> 400', (await api('POST', '/sell-requests', (await (await import('./helpers.mjs')).makeUser('quoteuser')).token, {})).s === 400)

process.exitCode = summary('QUOTE ENGINE') ? 1 : 0
