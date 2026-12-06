// Browser test (Chrome + the running backend and dev server). Set CHROME_PATH if Chrome is not at the default Mac path.
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { db, oid } from '../../../backend/tests/helpers.mjs'
import { tmpdir } from 'node:os'
import path from 'node:path'
const A = process.env.API_URL || 'http://localhost:5001/api', B = process.env.SITE_URL || 'http://localhost:5180', J = { 'Content-Type': 'application/json' }
let pass = 0, total = 0
const ok = (n, c, i = '') => { total++; if (c) pass++; console.log((c ? 'PASS ' : 'FAIL ') + n + (!c && i ? ' -> ' + String(i).slice(0, 200) : '')) }
const proc = spawn(process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--window-size=1366,1000', '--remote-debugging-port=9718', `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'pp-e2e-'))}`, 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch('http://localhost:9718/json')).json(); if (tabs.length) break } catch {} await sleep(250) }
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
const seller = await mk('RvSeller'), buyer = await mk('RvBuyer'), buyer2 = await mk('RvBuyer2')
const phone = (await post('/phones', seller.token, { title: 'Review Phone', brand: 'Samsung', model: 'S', price: 20000, condition: 'Good', storage: '128GB' })).d.phone
const phone2 = (await post('/phones', seller.token, { title: 'Review Phone Two', brand: 'Apple', model: 'X', price: 22000, condition: 'Good', storage: '128GB' })).d.phone
const CUST = { fullName: 'Rv Buyer', email: 'b@example.com', phone: '9876543210', address: '12 Test St', city: 'Mumbai', pincode: '400001' }
const o1 = (await post('/orders', buyer.token, { phoneIds: [phone._id], customer: CUST, payment: { method: 'cod' } })).d.order
const o2 = (await post('/orders', buyer2.token, { phoneIds: [phone2._id], customer: CUST, payment: { method: 'cod' } })).d.order

await loginAs(buyer)
await go(`${B}/phones/${phone._id}`, 2200)
ok('no reviews yet message', /No reviews yet/.test((await text('.phone-details-seller')) || ''), await text('.phone-details-seller'))
await go(B + '/orders', 2000)
ok('no rate button before delivery', !(await ev("!!document.querySelector('.ord-rate')")))
await (await db()).collection('orders').updateMany({ _id: { $in: [oid(o1._id), oid(o2._id)] } }, { $set: { status: 'delivered' } })
await go(B + '/orders', 2000)
ok('delivered order shows "Rate the seller"', /Rate the seller/.test((await text('.ord-rate')) || ''))
await click('★ Rate the seller'); await sleep(300)
await click('Post review'); await sleep(500)
ok('posting without a star asks for a rating', /Tap a star/.test((await text('.ord-rate-error')) || ''))
await ev("document.querySelectorAll('.star-input button')[3].click()"); await sleep(200)
ok('4 stars selected', (await ev("document.querySelectorAll('.star-input button.is-on').length")) === 4)
await ev(`(()=>{const el=document.querySelector('.ord-rate textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'Smooth deal, phone as described');el.dispatchEvent(new Event('input',{bubbles:true}))})()`)
await shot('revui-form.png')
await click('Post review'); await sleep(1800)
ok('review saved and shown in the order', /Your rating: "Smooth deal/.test((await text('.ord-rate')) || ''), await text('.ord-rate'))
ok('rating shown as stars', (await ev("document.querySelector('.ord-rate .stars-front').style.width")) === '80%')
ok('form is gone after rating', !(await ev("!!document.querySelector('.ord-rate-btn')")))
await go(`${B}/phones/${phone._id}`, 2200)
const sec = (await text('.phone-details-seller')) || ''
ok('phone page shows 4.0 average and 1 review', /4\.0/.test(sec) && /1 review/.test(sec), sec)
ok('review text + verified line shown', /Smooth deal/.test(sec) && /Bought Review Phone on PocketPhone/.test(sec), sec)
ok('only first name shown', /RvBuyer/.test(sec) && !/Kumar/.test(sec))
// a second review from another buyer
await loginAs(buyer2)
await go(B + '/orders', 2000)
await click('★ Rate the seller'); await sleep(300)
await ev("document.querySelectorAll('.star-input button')[1].click()")
await click('Post review'); await sleep(1800)
await go(`${B}/phones/${phone2._id}`, 2200)
const sec2 = (await text('.phone-details-seller')) || ''
ok('seller average now (4+2)/2 = 3.0 over 2 reviews (same seller, other phone)', /3\.0/.test(sec2) && /2 reviews/.test(sec2), sec2)
await shot('revui-phone.png')
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 2, mobile: true })
await go(B + '/orders', 2000)
ok('no horizontal scroll on mobile orders page', await ev('document.documentElement.scrollWidth<=window.innerWidth+1'), await ev('document.documentElement.scrollWidth'))
await go(`${B}/phones/${phone2._id}`, 2200)
ok('no horizontal scroll on mobile phone page', await ev('document.documentElement.scrollWidth<=window.innerWidth+1'), await ev('document.documentElement.scrollWidth'))
console.log(`\nREVIEWS UI: ${pass}/${total} passed`)
proc.kill()
process.exit(pass === total ? 0 : 1)
