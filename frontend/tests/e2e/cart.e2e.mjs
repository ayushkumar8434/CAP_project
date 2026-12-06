// Browser test (Chrome + the running backend and dev server). Set CHROME_PATH if Chrome is not at the default Mac path.
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
const A = process.env.API_URL || 'http://localhost:5001/api', B = process.env.SITE_URL || 'http://localhost:5180', J = { 'Content-Type': 'application/json' }
let pass = 0, total = 0
const ok = (n, c, i = '') => { total++; if (c) pass++; console.log((c ? 'PASS ' : 'FAIL ') + n + (!c && i ? ' -> ' + String(i).slice(0, 200) : '')) }
const proc = spawn(process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--window-size=1366,1000', '--remote-debugging-port=9719', `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'pp-e2e-'))}`, 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch('http://localhost:9719/json')).json(); if (tabs.length) break } catch {} await sleep(250) }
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
const seller = await mk('CtSeller'), buyer = await mk('CtBuyer'), rival = await mk('CtRival')
const mkp = async (t, price) => (await post('/phones', seller.token, { title: t, brand: 'Samsung', model: 'S', price, condition: 'Good', storage: '128GB' })).d.phone
const pA = await mkp('Cart Phone A', 10000), pB = await mkp('Cart Phone B', 12000), pC = await mkp('Cart Phone C', 14000), pD = await mkp('Cart Phone D', 16000)
const CUST = { fullName: 'Ct Buyer', email: 'b@example.com', phone: '9876543210', address: '12 Test St', city: 'Mumbai', pincode: '400001' }
const setCart = (items) => ev(`localStorage.setItem('cart',${JSON.stringify(JSON.stringify(items))})`)
const cartIds = async () => JSON.parse(await ev("localStorage.getItem('cart')||'[]'")).map((i) => i.title.replace('Cart Phone ', ''))
const wishIds = async () => (await (await fetch(A + '/wishlist/ids', { headers: { Authorization: 'Bearer ' + buyer.token } })).json()).ids
const toastText = async () => (await text('.toasts')) || ''
const toastClick = (label) => ev(`[...document.querySelectorAll('.toast-action')].find(b=>b.innerText.trim()===${JSON.stringify(label)})?.click()`)

await loginAs(buyer)
await go(B + '/cart', 800)
// ---- A is fine, B is sold to a rival, C got cheaper, D unchanged
await post('/orders', rival.token, { phoneIds: [pB._id], customer: CUST, payment: { method: 'cod' } })
await post(`/phones/${pC._id}`, seller.token, { price: 13000 }, 'PUT')
await setCart([pA, pB, { ...pC, price: 14000 }, pD])
await go(B + '/cart', 2500)
ok('sold phone is flagged', /No longer available/.test((await text('.cart-item.is-gone')) || ''), await text('.cart-items'))
ok('only the sold phone is flagged', (await ev("document.querySelectorAll('.cart-item.is-gone').length")) === 1)
ok('repriced phone shows the change', /Price dropped from ₹14,000/.test((await text('.cart-items')) || ''), await text('.cart-items'))
ok('cart now holds the new price for C', JSON.parse(await ev("localStorage.getItem('cart')")).find((i) => i.title.endsWith('C')).price === 13000)
ok('checkout button is disabled while a sold phone is in the cart', await ev("document.querySelector('.checkout-btn').disabled"))
ok('total leaves out the sold phone: 10000+13000+16000', /39,000/.test((await text('.cart-summary-total')) || ''), await text('.cart-summary-total'))
ok('sold phone has no "Move to wishlist"', (await ev("document.querySelectorAll('.wish-item-btn').length")) === 3)
await shot('cartui-flags.png')

// ---- remove sold phone -> undo / save actions in the toast
await ev("[...document.querySelectorAll('.cart-item.is-gone .remove-item-btn')][0].click()"); await sleep(600)
ok('removing shows a toast with Undo and Save to wishlist', /Undo/.test(await toastText()) && /Save to wishlist/.test(await toastText()), await toastText())
ok('sold phone left the cart', !(await cartIds()).includes('B'))
await sleep(300)
ok('checkout enabled again', !(await ev("document.querySelector('.checkout-btn').disabled")))
await toastClick('Undo'); await sleep(600)
ok('Undo puts it back at its old position', (await cartIds()).join('') === 'ABCD', (await cartIds()).join(''))
// remove A, then save it to wishlist from the toast
await ev("document.querySelectorAll('.cart-item')[0].querySelector('.remove-item-btn').click()"); await sleep(500)
await toastClick('Save to wishlist'); await sleep(1200)
ok('toast action saves the phone to the wishlist', (await wishIds()).includes(pA._id), JSON.stringify(await wishIds()))
ok('it is not in the cart any more', !(await cartIds()).includes('A'))

// ---- move to wishlist button
await ev("[...document.querySelectorAll('.cart-item')].find(e=>/Cart Phone C/.test(e.innerText)).querySelector('.wish-item-btn').click()"); await sleep(1200)
ok('Move to wishlist: saved on the server', (await wishIds()).includes(pC._id))
ok('Move to wishlist: gone from the cart', !(await cartIds()).includes('C'))
ok('toast offers Undo and View wishlist', /Undo/.test(await toastText()) && /View wishlist/.test(await toastText()))
await toastClick('Undo'); await sleep(600)
ok('Undo brings it back to the cart', (await cartIds()).includes('C'))
await shot('cartui-toast.png')

// ---- cancel an order from the confirmation page
const ord = (await post('/orders', buyer.token, { phoneIds: [pD._id], customer: CUST, payment: { method: 'cod' } })).d.order
await go(B + '/orders', 2000)
await ev(`history.pushState({usr:{order:${JSON.stringify(ord)}},key:'k1',idx:5},'','/order-confirmation');dispatchEvent(new PopStateEvent('popstate',{state:history.state}))`); await sleep(1500)
ok('confirmation page shows the cancel line', /cancel for free until the order ships/.test((await text('.oc-cancel-line')) || ''), await text('main'))
await click('Cancel this order'); await sleep(500)
ok('dialog asks for a reason', /Why are you cancelling/.test((await text('.cod')) || ''))
ok('five reasons listed', (await ev("document.querySelectorAll('.cod-reasons label').length")) === 5)
await shot('cartui-dialog.png')
await click('Keep my order'); await sleep(300)
ok('Keep my order closes the dialog', !(await ev("!!document.querySelector('.cod')")))
await click('Cancel this order'); await sleep(300)
await ev("document.querySelectorAll('.cod-reasons input')[1].click()"); await sleep(200)
await click('Cancel order'); await sleep(1800)
ok('page switches to Order cancelled', /Order cancelled/.test((await text('.oc-hero h1')) || ''), await text('.oc-hero'))
ok('cancel line is replaced by the cancelled note', /back on sale/.test((await text('.oc-note--ok')) || ''))
ok('phone really is back on sale', (await (await fetch(A + '/phones/' + pD._id)).json()).phone.status === 'available')

// ---- cancel from the orders page, reason shown after
const ord2 = (await post('/orders', buyer.token, { phoneIds: [pD._id], customer: CUST, payment: { method: 'cod' } })).d.order
await go(B + '/orders', 2200)
ok('orders page lists a Cancel order button for the new order', await ev("[...document.querySelectorAll('.ord-cancel')].length===1"))
await ev("document.querySelector('.ord-cancel').click()"); await sleep(400)
await ev("document.querySelectorAll('.cod-reasons input')[2].click()"); await sleep(200)
await ev("document.querySelector('.cod-go').click()"); await sleep(1800)
const cancelledText = (await text('.ord-page')) || ''
ok('orders page shows the cancel reason', /Reason: Ordered by mistake/.test(cancelledText), cancelledText.slice(0, 300))
ok('orders page links back to the phone', await ev("!!document.querySelector('.ord-back a')"))
ok('no cancel button left on cancelled orders', (await ev("document.querySelectorAll('.ord-cancel').length")) === 0)
await shot('cartui-orders.png')
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 2, mobile: true })
await setCart([pA, pB])
await go(B + '/cart', 2500)
ok('no horizontal scroll on mobile cart', await ev('document.documentElement.scrollWidth<=window.innerWidth+1'), await ev('document.documentElement.scrollWidth'))
await shot('cartui-mobile.png')
console.log(`\nCART+CANCEL UI: ${pass}/${total} passed`)
proc.kill()
process.exit(pass === total ? 0 : 1)
