// Browser test for: email banner and confirm page, saved searches, review reply and report, admin overview, tracking page, search suggestions, recently viewed, offline support.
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
const proc = spawn(process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--window-size=1366,1000', '--remote-debugging-port=9721', `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'pp-e2e-'))}`, 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch('http://localhost:9721/json')).json(); if (tabs.length) break } catch {} await sleep(250) }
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
const seller = await mk('ExSeller'), buyer = await mk('ExBuyer'), reporter = await mk('ExReporter'), adminU = await mk('ExAdmin')
const mkp = async (t, price, brand = 'Samsung') => (await post('/phones', seller.token, { title: t, brand, model: t, price, condition: 'Good', storage: '128GB' })).d.phone
const p1 = await mkp('Ex Phone One', 12000), p2 = await mkp('Ex Phone Two', 14000, 'Apple')
const CUST = { fullName: 'Ex Buyer', email: 'b@example.com', phone: '9876543210', address: '12 Test St', city: 'Mumbai', pincode: '400001' }

// ---- email confirmation banner and page
await loginAs(buyer)
await go(B + '/phones', 2500)
ok('unverified user sees the confirm-email banner', /confirm your email/i.test((await text('.eb')) || ''), await text('body'))
await click('Resend link'); await sleep(1200)
ok('resend link shows a message', /new link|sent/i.test((await text('.toasts')) || ''), await text('.toasts'))
const vt = crypto.randomBytes(32).toString('hex')
await (await db()).collection('users').updateOne({ _id: oid(buyer.user._id) }, { $set: { verifyTokenHash: sha(vt), verifyExpires: new Date(Date.now() + 3600000) } })
await go(`${B}/verify-email?token=${vt}`, 2500)
ok('confirm page says the email is confirmed', /is confirmed/.test((await text('.as-msg--ok')) || ''), await text('.as-card'))
await go(B + '/phones', 2500)
ok('banner is gone after confirming', !(await ev("!!document.querySelector('.eb')")))
await go(`${B}/verify-email?token=${vt}`, 2000)
ok('a used link is refused', /expired or was already used/.test((await text('.as-msg--bad')) || ''))

// ---- saved searches
await go(`${B}/phones?brand=Apple&maxPrice=15000`, 3000)
ok('browse page offers to save the filters', /Alert me about new matches/.test((await text('.ssb')) || ''))
await click('🔔'); await sleep(1500)
ok('saving shows a confirmation', /Saved/.test((await text('.toasts')) || ''), await text('.toasts'))
await go(B + '/phones', 2500)
ok('no save button without filters', !(await ev("!!document.querySelector('.ssb')")))
await mkp('Ex Phone Three', 9000, 'Apple')
await go(B + '/saved-searches', 3000)
const ss = (await text('.sv-card')) || ''
ok('saved search lists with its readable name and a new match', /Apple · up to ₹15,000/.test(ss) && /1 new/.test(ss), ss)
await click('View phones'); await sleep(2500)
ok('View phones opens the browse page with those filters', /brand=Apple/.test(await ev('location.search')) && /maxPrice=15000/.test(await ev('location.search')))
await go(B + '/saved-searches', 2500)
ok('after opening, the new count resets', !/new/.test((await text('.sv-card')) || ''), await text('.sv-card'))
await click('Delete'); await sleep(500)
await ev("[...document.querySelectorAll('.ask button')].find(b=>/Delete/.test(b.innerText))?.click()"); await sleep(1500)
ok('delete removes it (with a confirm)', /No saved searches yet/.test((await text('.sv-empty')) || ''), await text('main'))

// ---- review reply and report through the UI
await post('/orders', buyer.token, { phoneIds: [p1._id], customer: CUST, payment: { method: 'cod' } })
const orders = (await (await fetch(A + '/orders/mine', { headers: { Authorization: 'Bearer ' + buyer.token } })).json()).orders
await (await db()).collection('orders').updateOne({ _id: oid(orders[0]._id) }, { $set: { status: 'delivered' } })
await post('/reviews', buyer.token, { orderId: orders[0]._id, phoneId: p1._id, rating: 3, comment: 'Took a while to ship' })
await loginAs(reporter)
await go(`${B}/phones/${p2._id}`, 3000)
ok('a stranger sees a Report link and no Reply', /Report/.test((await text('.srv-list')) || '') && !/Reply/.test((await text('.srv-list')) || ''), await text('.srv-list'))
await click('Report'); await sleep(300)
await click('Send report'); await sleep(1500)
ok('reporting confirms with a toast', /take a look/.test((await text('.toasts')) || ''), await text('.toasts'))
await loginAs(seller)
await go(B + '/seller', 3500)
ok('seller sees the review with a Reply button on the dashboard', /Took a while to ship/.test((await text('.sd-reviews')) || '') && /Reply/.test((await text('.sd-reviews')) || ''), await text('.sd-reviews'))
await click('Reply'); await sleep(300)
await ev(`(()=>{const el=document.querySelector('.srv-form textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'Sorry, it was a holiday week. Thank you for the honest review.');el.dispatchEvent(new Event('input',{bubbles:true}))})()`)
await sleep(200)
await click('Post reply'); await sleep(1800)
ok('the reply appears under the review', /Reply from the seller/.test((await text('.srv-reply')) || '') && /holiday week/.test((await text('.srv-reply')) || ''), await text('.sd-reviews'))
ok('the Reply button is gone after replying', !/^Reply$/.test((await ev("[...document.querySelectorAll('.srv-link')].map(b=>b.innerText.trim()).join('|')")) || ''))
await shot('ex-reviews.png')

// ---- admin overview and reported reviews
await (await db()).collection('users').updateOne({ _id: oid(adminU.user._id) }, { $set: { role: 'admin' } })
const adminLogin = await post('/auth/login', null, { email: adminU.user.email, password: 'Test@123456' })
await loginAs({ token: adminLogin.d.token, user: adminLogin.d.user })
await go(B + '/admin', 3500)
ok('admin opens on the Overview tab', /Overview/.test((await text('.adm-tabs .is-on')) || ''))
ok('overview has stat tiles and a 14-bar chart', (await ev("document.querySelectorAll('.ao-tiles > div').length")) === 5 && (await ev("document.querySelectorAll('.ao-chart rect').length")) === 14)
ok("today's bar is not empty", await ev("[...document.querySelectorAll('.ao-chart rect')].pop().getAttribute('fill')==='#16a34a'"))
await shot('ex-admin.png')
await click('Reported reviews'); await sleep(1500)
ok('reported review is listed with its count', /Took a while to ship/.test((await text('.adm-table')) || '') && /Not a real buyer|Other/.test((await text('.adm-table')) || ''), await text('.adm-table'))
await click('Hide review'); await sleep(1500)
ok('hiding marks it HIDDEN', /HIDDEN/.test((await text('.adm-table')) || ''))
await go(`${B}/phones/${p2._id}`, 3000)
ok('hidden review is gone from the public page', /No reviews yet/.test((await text('.phone-details-seller')) || ''), await text('.phone-details-seller'))

// ---- tracking page
const trackToken = orders[0].trackToken
await ev("localStorage.clear()")
await go(`${B}/track/${trackToken}`, 3000)
const trk = (await text('.trk-card')) || ''
ok('tracking page opens with no login and shows the phone and city', /Ex Phone One/.test(trk) && /Mumbai/.test(trk), trk)
ok('tracking page shows no price, name, phone number or address', !/12,000|Ex Buyer|9876543210|12 Test St|b@example/.test(trk), trk)
ok('tracking page shows the progress steps', (await ev("document.querySelectorAll('.trk-steps li').length")) === 3)
await go(`${B}/track/${'0'.repeat(32)}`, 2500)
ok('unknown tracking link says not found', /Not found/.test((await text('.trk-card')) || ''))
await loginAs(buyer)
await go(B + '/orders', 3000)
ok('orders page has a Share tracking button', await ev("[...document.querySelectorAll('button')].some(b=>/Share tracking/.test(b.innerText))"))

// ---- search suggestions
await go(B + '/', 2500)
await ev("document.querySelector('.nb-search input').focus()")
await typeInto('.nb-search input', 'app'); await sleep(1000)
ok('typing shows suggestions with the brand first', /Apple/.test((await text('.nb-suggest li')) || '') && (await ev("document.querySelectorAll('.nb-suggest li').length")) >= 1, await text('.nb-suggest'))
ok('search box announces itself as a combobox', (await ev("document.querySelector('.nb-search input').getAttribute('role')")) === 'combobox' && (await ev("document.querySelector('.nb-search input').getAttribute('aria-expanded')")) === 'true')
await ev("document.querySelector('.nb-search input').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}))"); await sleep(200)
ok('arrow down highlights the first suggestion', await ev("document.querySelector('.nb-suggest li').getAttribute('aria-selected')==='true'"))
await ev("document.querySelector('.nb-suggest li').dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true}))"); await sleep(1500)
ok('choosing a brand opens the browse page for it', /brand=Apple/.test(await ev('location.search')), await ev('location.href'))
await typeInto('.nb-search input', 'x'); await sleep(700)
ok('one letter shows no suggestions', !(await ev("!!document.querySelector('.nb-suggest')")))

// ---- recently viewed
await go(`${B}/phones/${p1._id}`, 2500)
await go(`${B}/phones/${p2._id}`, 2500)
await go(B + '/phones', 3000)
const rv = (await text('.rv')) || ''
ok('recently viewed lists the phones just opened, newest first', /Recently viewed/.test(rv) && rv.indexOf('Ex Phone Two') < rv.indexOf('Ex Phone One') && rv.indexOf('Ex Phone Two') > -1, rv)
await go(`${B}/phones?brand=Apple`, 2500)
ok('recently viewed is hidden while filters are on', !(await ev("!!document.querySelector('.rv')")))

// ---- installable app and offline
const manifest = await (await fetch(B + '/manifest.webmanifest')).json()
ok('manifest has name, start url and 3 icons', manifest.name === 'PocketPhone' && manifest.start_url === '/' && manifest.icons.length === 3)
const icon = await fetch(B + '/icon-192.png')
ok('icons exist and are images', icon.status === 200 && /image\/png/.test(icon.headers.get('content-type')))
const sw = await fetch(B + '/sw.js')
ok('service worker file is served as javascript', sw.status === 200 && /javascript/.test(sw.headers.get('content-type')))
await send('Network.enable')
await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 })
await ev("window.dispatchEvent(new Event('offline'))"); await sleep(500)
ok('offline banner appears when the connection drops', /You are offline/.test((await text('.ob')) || ''), await text('body'))
await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 })
await ev("window.dispatchEvent(new Event('online'))"); await sleep(500)
ok('banner disappears when back online', !(await ev("!!document.querySelector('.ob')")))

// ---- mobile
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 2, mobile: true })
await loginAs(seller)
for (const url of ['/saved-searches', '/seller', `/track/${trackToken}`, '/phones']) {
  await go(B + url, 3000)
  ok(`no horizontal scroll on mobile ${url.split('?')[0].replace(trackToken, ':token')}`, await ev('document.documentElement.scrollWidth<=window.innerWidth+1'), await ev('document.documentElement.scrollWidth'))
}
await cleanup(); await closeDb()
console.log(`\nEXTRAS UI: ${pass}/${total} passed`)
proc.kill()
process.exit(pass === total ? 0 : 1)
