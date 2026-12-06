// Browser test for: forgot password, compare, price history and drop badge, seller dashboard, database photos.
// Needs the backend, the frontend dev server and Google Chrome (set CHROME_PATH if it is not on the default Mac path).
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import { db, oid, cleanup, closeDb } from '../../../backend/tests/helpers.mjs'
const A = process.env.API_URL || 'http://localhost:5001/api', B = process.env.SITE_URL || 'http://localhost:5180', J = { 'Content-Type': 'application/json' }
let pass = 0, total = 0
const ok = (n, c, i = '') => { total++; if (c) pass++; console.log((c ? 'PASS ' : 'FAIL ') + n + (!c && i ? ' -> ' + String(i).slice(0, 200) : '')) }
const proc = spawn(process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--window-size=1366,1000', '--remote-debugging-port=9716', `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'pp-e2e-'))}`, 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch('http://localhost:9716/json')).json(); if (tabs.length) break } catch {} await sleep(250) }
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
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex')
const seller = await mk('NfSeller'), buyer = await mk('NfBuyer'), other = await mk('NfOther')
const mkp = async (t, price, images) => (await post('/phones', seller.token, { title: t, brand: 'Samsung', model: 'S', price, condition: 'Good', storage: '128GB', images })).d.phone
// a real photo, uploaded the way the app does it
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
const form = new FormData(); form.append('images', new Blob([png], { type: 'image/png' }), 'p.png')
const up = await (await fetch(A + '/uploads', { method: 'POST', headers: { Authorization: 'Bearer ' + seller.token }, body: form })).json()
const p1 = await mkp('Nf Phone One', 20000, up.urls), p2 = await mkp('Nf Phone Two', 24000), p3 = await mkp('Nf Phone Three', 18000)

// ---- forgot password
await go(B + '/login', 1500)
await ev("localStorage.clear()"); await go(B + '/login', 1500)
ok('login page has a Forgot password link', await ev("[...document.querySelectorAll('a')].some(a=>/Forgot password/.test(a.innerText))"))
await click('Forgot password'); await sleep(900)
ok('goes to /forgot-password', (await ev('location.pathname')) === '/forgot-password')
await typeInto('.as-field input', other.user.email); await click('Send reset link'); await sleep(1500)
ok('shows the same "if it has an account" message', /If .* has an account/.test((await text('.as-card')) || ''), await text('.as-card'))
const token = crypto.randomBytes(32).toString('hex')
await (await db()).collection('users').updateOne({ _id: oid(other.user._id) }, { $set: { resetTokenHash: sha(token), resetExpires: new Date(Date.now() + 3600000) } })
await go(`${B}/reset-password?token=${token}`, 1500)
await typeInto('.as-field:nth-of-type(1) input', 'Brandnew1'); await typeInto('.as-field:nth-of-type(2) input', 'Different1'); await click('Change password'); await sleep(600)
ok('mismatched passwords are caught', /do not match/.test((await text('.as-msg--bad')) || ''), await text('.as-card'))
await typeInto('.as-field:nth-of-type(2) input', 'Brandnew1'); await click('Change password'); await sleep(1500)
ok('password changed message', /Password changed/.test((await text('.as-msg--ok')) || ''), await text('.as-card'))
ok('the new password really works', (await post('/auth/login', null, { email: other.user.email, password: 'Brandnew1' })).s === 200)
await go(`${B}/reset-password?token=${token}`, 1500)
await typeInto('.as-field:nth-of-type(1) input', 'Third123'); await typeInto('.as-field:nth-of-type(2) input', 'Third123'); await click('Change password'); await sleep(1500)
ok('a used link is refused', /expired or was already used/.test((await text('.as-msg--bad')) || ''), await text('.as-card'))
await go(B + '/reset-password', 1200)
ok('link without a token explains itself', /missing its token/.test((await text('.as-card')) || ''))

// ---- photo from the database shows on the phone page
await loginAs(buyer)
await go(`${B}/phones/${p1._id}`, 2500)
ok('uploaded photo renders (stored in the database)', await ev("(()=>{const i=document.querySelector('.phone-details-image');return i&&i.complete&&i.naturalWidth>0&&/\\/uploads\\/.*\\.webp$/.test(i.src)})()"), await ev("document.querySelector('.phone-details-image')?.src"))

// ---- compare
await go(B + '/phones', 3000)
const picked = await ev(`(()=>{const cards=[...document.querySelectorAll('.phone-card')].filter(c=>/Nf Phone/.test(c.innerText));cards.slice(0,2).forEach(c=>c.querySelector('.cmp-btn').click());return cards.length})()`)
await sleep(500)
ok('compare buttons exist on phone cards', picked >= 2, picked)
ok('compare bar appears with 2 phones and a Compare button', /Compare 2/.test((await text('.cb')) || ''), await text('.cb'))
await ev(`(()=>{const c=[...document.querySelectorAll('.phone-card')].filter(c=>/Nf Phone/.test(c.innerText))[2];c?.querySelector('.cmp-btn').click()})()`); await sleep(400)
await ev(`document.querySelectorAll('.phone-card .cmp-btn:not(.is-on)')[0].click()`); await sleep(500)
ok('fourth pick is refused with a message', /up to 3/.test((await text('.toasts')) || '') && (await ev("document.querySelectorAll('.cb-list li').length")) === 3, await text('.toasts'))
await ev("location.reload()"); await sleep(2500)
ok('picked phones survive a refresh', (await ev("document.querySelectorAll('.cb-list li').length")) >= 2)
await go(`${B}/compare?ids=${p1._id},${p2._id},${p3._id}`, 3500)
const cmp = (await text('.cmpp-table')) || ''
ok('compare table lists all three phones', /Nf Phone One/.test(cmp) && /Nf Phone Two/.test(cmp) && /Nf Phone Three/.test(cmp), cmp.slice(0, 200))
ok('cheapest price is marked Best', await ev(`(()=>{const row=[...document.querySelectorAll('.cmpp-table tbody tr')].find(r=>/^Price/.test(r.innerText));const best=[...row.querySelectorAll('td.is-best')];return best.length===1&&/18,000/.test(best[0].innerText)})()`))
await shot('nf-compare.png')
await ev("document.querySelector('.cmpp-remove').click()"); await sleep(1500)
await ev("document.querySelector('.cmpp-remove').click()"); await sleep(1500)
ok('removing down to one phone asks for another', /at least 2 phones/.test((await text('.cmpp-empty')) || ''), await text('main'))
await go(`${B}/phones/${p1._id}`, 2200)
await click('Compare'); await sleep(400)
ok('phone page Compare button toggles', /Added to compare/.test((await text('.cmp-btn--text')) || ''))

// ---- price history + drop badge
await post('/wishlist/' + p2._id, buyer.token, null, 'PUT')
await post('/phones/' + p2._id, seller.token, { price: 21000 }, 'PUT')
await go(`${B}/phones/${p2._id}`, 3000)
const hist = (await text('.ph')) || ''
ok('phone page shows the price history with the drop', /Price history/.test(hist) && /Dropped ₹3,000/.test(hist), hist)
ok('step chart is drawn', await ev("!!document.querySelector('.ph-chart path')"))
await shot('nf-history.png')
await go(`${B}/phones/${p3._id}`, 2500)
ok('an unchanged price says so', /Price has not changed/.test((await text('.ph-note')) || ''), await text('main'))
await go(B + '/wishlist', 3000)
ok('saved phone card shows a "Dropped ₹3,000" chip', /Dropped ₹3,000/.test((await text('.phone-card')) || ''), await text('.saved-grid'))

// ---- seller dashboard
await loginAs(seller)
await go(B + '/seller', 3000)
const dash = (await text('.sd-grid')) || ''
ok('dashboard shows the live listings', /LIVE LISTINGS\s*3/i.test(dash), dash)
ok('dashboard has all six tiles', (await ev("document.querySelectorAll('.sd-tile').length")) === 6)
await shot('nf-dashboard.png')
await loginAs(buyer)
await go(B + '/seller', 2500)
ok('a user with no listings gets the empty state', /not listed a phone yet/.test((await text('.sd-empty')) || ''))
await ev("document.querySelector('.nav-user-btn').click()"); await sleep(300)
ok('user menu links to the seller dashboard', await ev("[...document.querySelectorAll('.nav-menu a')].some(a=>/Seller dashboard/.test(a.innerText))"))

// ---- mobile
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 2, mobile: true })
await loginAs(seller)
for (const url of ['/seller', `/compare?ids=${p1._id},${p2._id}`, `/phones/${p2._id}`, '/forgot-password']) {
  await go(B + url, 3000)
  ok(`no horizontal scroll on mobile ${url.split('?')[0]}`, await ev('document.documentElement.scrollWidth<=window.innerWidth+1'), await ev('document.documentElement.scrollWidth'))
}
await shot('nf-mobile.png')
await cleanup(); await closeDb()
console.log(`\nNEW FEATURES UI: ${pass}/${total} passed`)
proc.kill()
process.exit(pass === total ? 0 : 1)
