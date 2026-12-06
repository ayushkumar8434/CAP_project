// Browser test (Chrome + the running backend and dev server). Set CHROME_PATH if Chrome is not at the default Mac path.
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
const A = process.env.API_URL || 'http://localhost:5001/api', B = process.env.SITE_URL || 'http://localhost:5180', J = { 'Content-Type': 'application/json' }
let pass = 0, total = 0
const ok = (n, c, i = '') => { total++; if (c) pass++; console.log((c ? 'PASS ' : 'FAIL ') + n + (!c && i ? ' -> ' + String(i).slice(0, 200) : '')) }
const proc = spawn(process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--window-size=1366,1000', '--remote-debugging-port=9717', `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'pp-e2e-'))}`, 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch('http://localhost:9717/json')).json(); if (tabs.length) break } catch {} await sleep(250) }
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r))
let id = 0; const pend = {}; ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id] } }
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })) })
const ev = async (e) => (await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result?.result?.value
const go = async (u, w = 1800) => { await send('Page.navigate', { url: u }); await sleep(w) }
const click = (t) => ev(`(()=>{const b=[...document.querySelectorAll('button,a')].find(x=>x.innerText.replace(/\\s+/g,' ').trim().startsWith(${JSON.stringify(t)}));if(!b)return false;b.click();return true})()`)
const typeInto = (sel, v) => ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)});if(!el)return false;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,${JSON.stringify(String(v))});el.dispatchEvent(new Event('input',{bubbles:true}));return true})()`)
const text = (sel) => ev(`document.querySelector(${JSON.stringify(sel)})?.innerText.replace(/\\s+/g,' ')`)
const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(path.join(tmpdir(), name), Buffer.from(r.result.data, 'base64')) }
const post = async (p, t, b, m = 'POST') => { const r = await fetch(A + p, { method: m, headers: { ...J, ...(t ? { Authorization: 'Bearer ' + t } : {}) }, body: b ? JSON.stringify(b) : undefined }); return { s: r.status, d: await r.json().catch(() => ({})) } }
const mk = async (p) => {
  const email = `${p}${Date.now()}${Math.floor(Math.random() * 999)}@example.com`
  await post('/auth/register', null, { name: p, email, password: 'Test@123456' })
  const { d } = await post('/auth/login', null, { email, password: 'Test@123456' })
  return { token: d.token, user: d.user }
}
const loginAs = async (u) => { await go(B + '/login', 800); await ev(`localStorage.clear();localStorage.setItem('authToken',${JSON.stringify(u.token)});localStorage.setItem('user',${JSON.stringify(JSON.stringify(u.user))})`) }

await send('Page.enable')
const seller = await mk('UiSeller'), buyer = await mk('UiBuyer'), buyer2 = await mk('UiBuyer2')
const phone = (await post('/phones', seller.token, { title: 'UI Offer Phone', brand: 'Samsung', model: 'S', price: 20000, condition: 'Good', storage: '128GB' })).d.phone
const phone2 = (await post('/phones', seller.token, { title: 'UI Offer Phone Two', brand: 'Apple', model: 'X', price: 30000, condition: 'Excellent', storage: '256GB' })).d.phone

// ---- buyer makes an offer in the browser
await loginAs(buyer)
await go(`${B}/phones/${phone._id}`, 2200)
ok('offer box appears on the phone page', (await ev("!!document.querySelector('.ofb')")))
const note = await text('.ofb-note')
ok('box states the allowed range', /14,000/.test(note || '') && /19,999/.test(note || ''), note)
ok('quick-pick chips shown', (await ev("document.querySelectorAll('.ofb-chips button').length")) >= 2)
ok('send disabled while empty', await ev("document.querySelector('.ofb button[type=submit]').disabled"))
await click('₹18,000'); await sleep(200)
ok('chip fills the input', (await ev("document.querySelector('.ofb-input input').value")) === '18000')
await typeInto('.ofb-input input', '5000')
await click('Send offer'); await sleep(1200)
ok('too-low offer is blocked by the form (min attribute)', await ev("document.querySelector('.ofb-input input').validity.rangeUnderflow"))
await typeInto('.ofb-input input', '15000')
await click('Send offer'); await sleep(1500)
ok('offer sent -> waiting for seller', /Waiting for the seller/i.test((await text('.ofb')) || ''), await text('.ofb'))
ok('shows the offered amount', /15,000/.test((await text('.ofb')) || ''))
await shot('offui-waiting.png')

// ---- seller counters through the UI
await loginAs(seller)
await go(B + '/offers', 2200)
ok('seller lands on "Offers on my phones" tab (needs attention)', await ev("document.querySelector('.off-tabs .is-on')?.innerText.includes('Offers on my phones')"), await text('.off-tabs'))
ok('card shows the buyer offer', /15,000/.test((await text('.off-card')) || ''))
ok('navbar red dot for seller', await ev("!!document.querySelector('.nav-dot')"))
await click('Counter'); await sleep(300)
ok('counter form shows allowed range', /15,001/.test((await text('.off-counter small')) || '') && /19,999/.test((await text('.off-counter small')) || ''), await text('.off-counter small'))
await typeInto('.off-counter input', '18000')
await click('Send'); await sleep(1500)
ok('counter recorded in ladder', /18,000/.test((await text('.off-ladder')) || ''), await text('.off-ladder'))
ok('seller now waits', /Waiting for the buyer/.test((await text('.off-card')) || ''))
await shot('offui-seller.png')

// ---- buyer accepts the counter on the phone page
await loginAs(buyer)
await go(`${B}/phones/${phone._id}`, 2200)
ok('buyer sees seller countered', /Seller countered/i.test((await text('.ofb')) || ''), await text('.ofb'))
ok('navbar red dot for buyer', await ev("!!document.querySelector('.nav-dot')"))
await click('Accept ₹18,000'); await sleep(1500)
ok('accepted -> buy button at agreed price', /Buy at ₹18,000/.test((await text('.ofb')) || ''), await text('.ofb'))
ok('states it is not a reservation', /not a reservation/.test((await text('.ofb')) || ''))
await shot('offui-accepted.png')
await click('Buy at'); await sleep(2500)
ok('goes to checkout', (await ev('location.pathname')) === '/checkout')
const co = (await text('.checkout-summary')) || ''
ok('checkout shows agreed price with old price struck', /18,000/.test(co) && /20,000/.test(co), co.slice(0, 250))
const cart = JSON.parse(await ev("localStorage.getItem('cart')"))
ok('cart item holds agreed price + listPrice + offerId', cart[0]?.price === 18000 && cart[0]?.listPrice === 20000 && !!cart[0]?.offerId)
await go(B + '/cart', 1500)
ok('cart shows "Your offer" tag', /Your offer/.test((await text('.cart-item-price')) || ''), await text('.cart-item-price'))
ok('cart total uses agreed price', /18,000/.test((await text('.cart-summary-total')) || ''))
// place the order for real (server decides price)
const ord = await post('/orders', buyer.token, { phoneIds: [phone._id], customer: { fullName: 'Ui Buyer', email: 'b@example.com', phone: '9876543210', address: '12 Test St', city: 'Mumbai', pincode: '400001' }, payment: { method: 'cod' } })
ok('server charges the agreed price', ord.s === 201 && ord.d.order.total === 18000, JSON.stringify(ord.d).slice(0, 150))
await go(B + `/orders/${ord.d.order._id}/receipt`, 2000)
ok('receipt notes the offer price', /offer price/.test((await text('.rc-table')) || ''), await text('.rc-table'))
await go(B + '/orders', 2000)
ok('orders page shows the old price struck', /20,000/.test((await text('.ord-items')) || ''), await text('.ord-items'))

// ---- decline flow + buyer withdraw through UI
await post('/offers', buyer2.token, { phoneId: phone2._id, amount: 25000 })
await loginAs(seller)
await go(B + '/offers', 2200)
ok('seller sees new offer needing action', /25,000/.test((await text('.off-card')) || ''))
await click('Decline'); await sleep(500)
ok('confirm dialog appears before declining', await ev("!!document.querySelector('.ask')"))
await ev("[...document.querySelectorAll('.ask button')].find(b=>/Decline/.test(b.innerText))?.click()"); await sleep(1500)
ok('offer shows Declined', /Declined/.test((await text('.off-card')) || ''), await text('.off-card'))
await loginAs(buyer2)
await go(`${B}/phones/${phone2._id}`, 2200)
ok('buyer can offer again after decline, and sees why the form is back', /declined/.test((await text('.ofb-note')) || ''), await text('.ofb-note'))
await typeInto('.ofb-input input', '26000'); await click('Send offer'); await sleep(1500)
await click('Withdraw'); await sleep(500)
ok('withdraw works from the phone page', /Make an offer/i.test((await text('.ofb')) || ''), await text('.ofb'))

// ---- owner does not see the box; empty states
await loginAs(seller)
await go(`${B}/phones/${phone2._id}`, 2200)
ok('owner of the phone sees no offer box', !(await ev("!!document.querySelector('.ofb')")))
const fresh = await mk('UiFresh')
await loginAs(fresh)
await go(B + '/offers', 2000)
ok('empty state for a new user', /No offers yet/.test((await text('.off-empty')) || ''))
await ev("document.querySelector('.nav-user-btn').click()"); await sleep(300)
ok('user menu has an Offers link', await ev("[...document.querySelectorAll('.nav-menu a')].some(a=>a.innerText.startsWith('Offers'))"))
// mobile layout
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 2, mobile: true })
await loginAs(buyer2)
await go(`${B}/phones/${phone2._id}`, 2200)
ok('no horizontal scroll on mobile phone page', await ev('document.documentElement.scrollWidth<=window.innerWidth+1'), await ev('document.documentElement.scrollWidth'))
await go(B + '/offers', 2000)
ok('no horizontal scroll on mobile offers page', await ev('document.documentElement.scrollWidth<=window.innerWidth+1'))
await shot('offui-mobile.png')

console.log(`\nOFFERS UI: ${pass}/${total} passed`)
proc.kill()
process.exit(pass === total ? 0 : 1)
