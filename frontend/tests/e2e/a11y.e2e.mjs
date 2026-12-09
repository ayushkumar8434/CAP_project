// Stripe's own card field (a third-party iframe) is left out of the check.
// Accessibility check with axe-core on the main pages (WCAG 2 A and AA rules). Fails on serious or critical problems.
// Needs the backend, the frontend dev server and Google Chrome (set CHROME_PATH if it is not on the default Mac path).
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { cleanup, closeDb } from '../../../backend/tests/helpers.mjs'
const A = process.env.API_URL || 'http://localhost:5001/api', B = process.env.SITE_URL || 'http://localhost:5180', J = { 'Content-Type': 'application/json' }
let pass = 0, total = 0
const ok = (n, c, i = '') => { total++; if (c) pass++; console.log((c ? 'PASS ' : 'FAIL ') + n + (!c && i ? ' -> ' + String(i).slice(0, 200) : '')) }
const proc = spawn(process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--window-size=1366,1000', '--remote-debugging-port=9720', `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'pp-e2e-'))}`, 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch('http://localhost:9720/json')).json(); if (tabs.length) break } catch {} await sleep(250) }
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
const axeSource = readFileSync(fileURLToPath(new URL('../../node_modules/axe-core/axe.min.js', import.meta.url)), 'utf8')
const seller = await mk('AxSeller'), buyer = await mk('AxBuyer')
const phone = (await post('/phones', seller.token, { title: 'Axe Phone', brand: 'Samsung', model: 'S', price: 20000, condition: 'Good', storage: '128GB' })).d.phone
const phone2 = (await post('/phones', seller.token, { title: 'Axe Phone Two', brand: 'Apple', model: 'X', price: 22000, condition: 'Good', storage: '128GB' })).d.phone
await post('/offers', buyer.token, { phoneId: phone._id, amount: 16000 })
const phone3 = (await post('/phones', seller.token, { title: 'Axe Phone Three', brand: 'Apple', model: 'X', price: 15000, condition: 'Good', storage: '128GB' })).d.phone
const CUST = { fullName: 'Ax Buyer', email: 'b@example.com', phone: '9876543210', address: '12 Test St', city: 'Mumbai', pincode: '400001' }
const order = (await post('/orders', buyer.token, { phoneIds: [phone3._id], customer: CUST, payment: { method: 'cod' } })).d.order
await post('/wishlist/' + phone._id, buyer.token, null, 'PUT')

const audit = async (label, url, { as, wait = 3000, before } = {}) => {
  await go(B + '/login', 600)
  await ev(as ? `localStorage.clear();localStorage.setItem('authToken',${JSON.stringify(as.token)});localStorage.setItem('user',${JSON.stringify(JSON.stringify(as.user))});localStorage.setItem('cart',${JSON.stringify(JSON.stringify([phone2]))})` : 'localStorage.clear()')
  await go(B + url, wait)
  ok(`${label}: the page really rendered`, await ev("document.querySelector('#root')?.innerText.trim().length>20"))
  // Sections fade in as they scroll into view. Wait until they are fully visible, or the colors are measured half-faded.
  await ev('window.scrollTo(0, document.body.scrollHeight)')
  await sleep(1200)
  await ev('window.scrollTo(0, 0)')
  await sleep(1200)
  if (before) await before()
  await ev(axeSource)
  const result = JSON.parse(await ev(`axe.run({exclude:[['[class*="__PrivateStripeElement"]'],['.StripeElement']]},{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}).then(r=>JSON.stringify(r.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,count:v.nodes.length,sample:v.nodes.slice(0,2).map(n=>n.target.join(' ')+' :: '+(n.any[0]?.message||n.all[0]?.message||n.none[0]?.message||'').slice(0,90))}))))`))
  const bad = result.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  ok(`${label}: no serious or critical accessibility problems`, bad.length === 0, bad.map((v) => `${v.id}(${v.count}) ${v.sample[0]}`).join(' | '))
  const minor = result.filter((v) => !bad.includes(v))
  if (minor.length) console.log(`      ${label}: also ${minor.map((v) => `${v.id}[${v.impact}] x${v.count}`).join(', ')}`)
}

await audit('Home (logged out)', '/', { wait: 4500 })
await audit('Login', '/login')
await audit('Forgot password', '/forgot-password')
await audit('FAQ', '/faq')
await audit('Sell quote', '/sell-quote', { wait: 3500 })
await audit('Browse phones', '/phones', { as: buyer, wait: 3500 })
await audit('Phone page', `/phones/${phone._id}`, { as: buyer, wait: 3500 })
await audit('Cart', '/cart', { as: buyer })
await audit('Offers', '/offers', { as: buyer })
await audit('Compare', `/compare?ids=${phone._id},${phone2._id}`, { as: buyer, wait: 3500 })
await audit('Seller dashboard', '/seller', { as: seller })
await audit('Saved searches', '/saved-searches', { as: buyer })
await audit('Your orders', '/orders', { as: buyer })
await audit('Receipt', `/orders/${order._id}/receipt`, { as: buyer })
await audit('Tracking page', `/track/${order.trackToken}`)
await audit('Checkout', '/checkout', { as: buyer })
await audit('Wishlist', '/wishlist', { as: buyer })
await audit('My listings', '/my-listings', { as: seller })
await audit('List a phone', '/sell', { as: seller })
await audit('Search suggestions open', '/phones', {
  as: buyer,
  before: async () => {
    await typeInto('.nb-search input', 'sam')
    await sleep(900)
  },
})
await cleanup(); await closeDb()
console.log(`\nACCESSIBILITY: ${pass}/${total} pages clean`)
proc.kill()
process.exit(pass === total ? 0 : 1)
