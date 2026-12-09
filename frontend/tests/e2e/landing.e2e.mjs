// Browser test for the landing page: short, no duplicate sections, real data, no script errors.
// Needs the backend, the frontend dev server and Google Chrome (set CHROME_PATH if it is not on the default Mac path).
import { spawn } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
const A = process.env.API_URL || 'http://localhost:5001/api', B = process.env.SITE_URL || 'http://localhost:5180', J = { 'Content-Type': 'application/json' }
let pass = 0, total = 0
const ok = (n, c, i = '') => { total++; if (c) pass++; console.log((c ? 'PASS ' : 'FAIL ') + n + (!c && i ? ' -> ' + String(i).slice(0, 200) : '')) }
const proc = spawn(process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--disable-gpu', '--window-size=1366,1000', '--remote-debugging-port=9722', `--user-data-dir=${mkdtempSync(path.join(tmpdir(), 'pp-e2e-'))}`, 'about:blank'], { stdio: 'ignore' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let tabs; for (let i = 0; i < 40; i++) { try { tabs = await (await fetch('http://localhost:9722/json')).json(); if (tabs.length) break } catch {} await sleep(250) }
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
await send('Runtime.enable')
const errors = []
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data)
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)
})
await go(B + '/login', 800)
await ev('localStorage.clear()')
await go(B + '/', 5000)
ok('home has 9 sections and is under 4500px', (await ev("document.querySelector('.page-fade').children.length")) === 9 && (await ev('document.documentElement.scrollHeight')) < 4500, await ev('document.documentElement.scrollHeight'))
ok('headline says sell and buy', /Sell your old phone/.test((await text('.hero')) || '') && /Buy a better one/.test((await text('.hero')) || ''))
ok('hero has the instant price widget with a worked example', /Get instant price/.test((await text('.hero')) || '') && /Every rupee explained/i.test((await text('.hero')) || ''))
ok('the example receipt adds up: 33000-1000-1300+500 = 31200', /31,200/.test((await text('.receipt')) || ''))
ok('no stats strip and no second quote section', !(await ev("!!document.querySelector('.stats, .value')")))
ok('price ticker is on the page', (await ev("document.querySelectorAll('.tick-item').length")) > 5)
await ev("document.querySelector('#popular-phones').scrollIntoView()"); await sleep(2500)
ok('fresh phones shows one row of 4 real cards', (await ev("document.querySelectorAll('#popular-phones .phone-card').length")) === 4)
ok('cards show real prices', /₹\s?[\d,]{4,}/.test((await text('#popular-phones')) || ''))
await ev("window.scrollTo(0, document.body.scrollHeight)"); await sleep(1500)
ok('footer has the main links', /Terms of use/.test((await text('.site-footer')) || '') && /Privacy policy/.test((await text('.site-footer')) || ''))
ok('no script errors while loading and scrolling the home page', errors.length === 0, errors.join(' | ').slice(0, 300))
await click('Sell'); await sleep(2000)
ok('Sell opens the quote page without a login', (await ev('location.pathname')) === '/sell-quote')
await go(B + '/phones', 2500)
ok('browse page asks logged-out visitors to log in', (await ev('location.pathname')) === '/login')
await go(B + '/does-not-exist', 2000)
ok('unknown page shows the not-found page', /not found|404|can.t find/i.test((await text('main')) || (await text('body')) || ''))
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 2, mobile: true })
await go(B + '/', 4000)
ok('no horizontal scroll on mobile home', await ev('document.documentElement.scrollWidth<=window.innerWidth+1'), await ev('document.documentElement.scrollWidth'))
console.log(`\nLANDING UI: ${pass}/${total} passed`)
proc.kill()
process.exit(pass === total ? 0 : 1)
