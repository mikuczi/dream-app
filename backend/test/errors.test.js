/**
 * Errors: kept from the app and the server, grouped for the admin dashboard, and only for admins.
 *
 *   cd backend && node --test
 */
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import { registerAdminRoutes } from '../adminRoutes.js'
import { FakeFirestore, FakeAuth, FakeFieldValue } from '../admin/fakes.js'
import { browserOf, cleanPage, createErrors, fingerprint, normalize, summarize, watchAnswers } from '../errors.js'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'

async function serve(app) {
  const server = app.listen(0)
  await new Promise(r => server.once('listening', r))
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() }
}

describe('what is kept', () => {
  test('addresses lose their query, hash and ids', () => {
    assert.equal(cleanPage('https://speakwithdreams.com/u/abcdefghijklmnopqrstuv?dream=secret#x'), '/u/:id')
    assert.equal(cleanPage('/app?text=my%20dream'), '/app')
    assert.equal(cleanPage(''), null)
  })

  test('only the browser and the system from a user agent', () => {
    assert.deepEqual(browserOf(IPHONE), { browser: 'Safari 18', os: 'iOS' })
    assert.deepEqual(browserOf('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'), { browser: 'Chrome 131', os: 'macOS' })
    assert.deepEqual(browserOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'), { browser: 'iOS app', os: 'iOS' })
  })

  test('the same error from different people is one group', () => {
    assert.equal(normalize('Dream 123 not found at https://x.y/z'), 'Dream n not found at <url>')
    const a = fingerprint({ source: 'app', message: 'Dream 12 missing', stack: 'at load (https://a/assets/x-AbCdEf12.js:1:200)' })
    const b = fingerprint({ source: 'app', message: 'Dream 99 missing', stack: 'at load (https://a/assets/x-ZyXwVu98.js:1:999)' })
    assert.equal(a, b)
    assert.notEqual(a, fingerprint({ source: 'server', message: 'Dream 12 missing', route: '/analyze' }))
  })
})

describe('POST /errors', () => {
  test('keeps a report, with the account when signed in', async () => {
    const db = new FakeFirestore()
    const errors = createErrors({ db, verifyToken: async t => (t === 'good' ? { uid: 'u1' } : null) })
    const app = express().use(express.json()).post('/errors', errors.report)
    const s = await serve(app)
    try {
      const res = await fetch(`${s.url}/errors`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'user-agent': IPHONE, authorization: 'Bearer good' },
        body: JSON.stringify({ source: 'app', kind: 'promise', message: 'Failed to fetch', stack: 'TypeError: Failed to fetch', page: '/app?q=dream', version: '0.9', platform: 'ios' }),
      })
      assert.equal(res.status, 204)
      const [doc] = (await db.collection('app_errors').get()).docs.map(d => d.data())
      assert.equal(doc.uid, 'u1')
      assert.equal(doc.page, '/app')
      assert.equal(doc.browser, 'Safari 18')
      assert.equal(doc.platform, 'ios')
      assert.equal(doc.kind, 'promise')
      assert.ok(doc.fingerprint)

      const empty = await fetch(`${s.url}/errors`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
      assert.equal(empty.status, 400)
    } finally { s.close() }
  })

  test('too many from one address in a minute are refused', async () => {
    const db = new FakeFirestore()
    const errors = createErrors({ db })
    const app = express().use(express.json()).post('/errors', errors.report)
    const s = await serve(app)
    try {
      let last
      for (let i = 0; i < 31; i++) {
        last = await fetch(`${s.url}/errors`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: `e${i}` }) })
      }
      assert.equal(last.status, 429)
    } finally { s.close() }
  })
})

describe('server errors', () => {
  test('a 500 answer and a thrown error are both kept, the thrown one once', async () => {
    const db = new FakeFirestore()
    const errors = createErrors({ db })
    const app = express()
    app.use(watchAnswers(errors))
    app.post('/analyze', (_req, res) => res.status(502).json({ error: 'reading_upstream' }))
    app.get('/boom', () => { throw new Error('kaboom') })
    app.get('/fine', (_req, res) => res.status(404).json({ error: 'not_found' }))
    app.use((err, req, res, _next) => {
      res.locals.errorKept = true
      errors.server(err, { route: req.path, method: req.method })
      res.status(500).json({ error: 'server_error' })
    })
    const s = await serve(app)
    try {
      await fetch(`${s.url}/analyze`, { method: 'POST' })
      await fetch(`${s.url}/boom`)
      await fetch(`${s.url}/fine`)
      await new Promise(r => setTimeout(r, 30))
      const docs = (await db.collection('app_errors').get()).docs.map(d => d.data())
      assert.equal(docs.length, 2)
      const answer = docs.find(d => d.kind === 'http')
      assert.equal(answer.message, 'reading_upstream')
      assert.equal(answer.page, '/analyze')
      assert.equal(answer.status, 502)
      const thrown = docs.find(d => d.kind === 'server')
      assert.equal(thrown.message, 'kaboom')
      assert.match(thrown.stack, /kaboom/)
    } finally { s.close() }
  })
})

describe('the dashboard', () => {
  test('counts, trend and groups', () => {
    const now = Date.parse('2026-12-29T12:00:00Z')
    const row = (hoursAgo, over = {}) => {
      const at = new Date(now - hoursAgo * 3600_000).toISOString()
      const r = { id: `e${hoursAgo}`, at, day: at.slice(0, 10), source: 'app', kind: 'error', message: 'Oops', page: '/app', browser: 'Safari 18', os: 'iOS', uid: 'u1', ...over }
      return { ...r, fingerprint: fingerprint(r) }
    }
    const rows = [row(1), row(2, { uid: 'u2' }), row(30), row(50, { source: 'server', message: 'reading_upstream', page: '/analyze', method: 'POST', status: 502, uid: null }), row(24 * 9)]
    const s = summarize(rows, { days: 7, now })
    assert.equal(s.counts.last24, 2)
    assert.equal(s.counts.prev24, 1)
    assert.equal(s.counts.last7, 4)
    assert.equal(s.counts.prev7, 1)
    assert.equal(s.counts.people24, 2)
    assert.equal(s.trend.length, 7)
    assert.equal(s.trend.at(-1).app, 2)
    assert.equal(s.groups[0].message, 'Oops')
    assert.equal(s.groups[0].count, 3)
    assert.equal(s.groups[0].people, 2)
    assert.deepEqual(s.pages[0], { name: '/app', count: 3 })
    assert.equal(s.recent.length, 4)
    assert.equal(s.recent[0].signedIn, true)
    assert.equal('uid' in s.recent[0], false)
  })

  test('GET /admin/api/errors is for admins only', async () => {
    const db = new FakeFirestore()
    const auth = new FakeAuth()
    auth.addUser({ uid: 'a', email: 'a@x.y', claims: { admin: true, role: 'admin' } })
    auth.addUser({ uid: 'm', email: 'm@x.y', claims: { role: 'moderator' } })
    const errors = createErrors({ db })
    await errors.save({ source: 'app', kind: 'error', message: 'Oops', page: '/app' })
    const app = express()
    registerAdminRoutes(app, { db, adminAuth: auth, FieldValue: FakeFieldValue, errors })
    const s = await serve(app)
    try {
      const get = token => fetch(`${s.url}/admin/api/errors?days=7`, { headers: { authorization: `Bearer ${token}` } })
      const res = await get(auth.tokenFor('a'))
      const body = await res.json()
      assert.equal(res.status, 200)
      assert.equal(body.counts.last24, 1)
      assert.equal(body.groups[0].message, 'Oops')
      assert.equal((await get(auth.tokenFor('m'))).status, 403)
    } finally { s.close() }
  })
})
