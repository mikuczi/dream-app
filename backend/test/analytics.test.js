import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildReport, cleanEvent, createAnalytics, sourceName } from '../analytics.js'
import { FakeFirestore } from '../admin/fakes.js'

const T0 = Date.parse('2026-12-01T10:00:00Z')
const MIN = 60_000
const DAY = 86_400_000

function reply() {
  const res = { statusCode: 200, body: null }
  res.status = c => { res.statusCode = c; return res }
  res.json = b => { res.body = b; return res }
  res.end = () => res
  return res
}

const tokens = {
  'tok-user-1-long-enough-token': { uid: 'u1', firebase: { sign_in_provider: 'google.com' } },
  'tok-admin': { uid: 'boss', admin: true, role: 'admin', firebase: { sign_in_provider: 'google.com' } },
}
const verifyToken = async t => { if (!tokens[t]) throw new Error('bad'); return tokens[t] }
const adminAuth = { getUser: async uid => ({ customClaims: uid === 'boss' ? { admin: true, role: 'admin' } : {} }) }

test('events: only known names and fields are kept, the uid comes from the token', async () => {
  const db = new FakeFirestore()
  const a = createAnalytics({ db, verifyToken, adminAuth, now: () => T0 })
  const res = reply()
  await a.collect({ headers: {}, body: JSON.stringify({
    anon: 'anon-aaaaaaaa', token: 'tok-user-1-long-enough-token', platform: 'web', uid: 'someone-else',
    events: [
      { t: T0, n: 'screen', s: 'journal', sid: 'sess-11111111', p: { email: 'x@y.z', from: 'login', ms: 1200 } },
      { t: T0, n: 'hack' },
    ],
  }) }, res)
  assert.equal(res.statusCode, 204)
  const docs = (await db.collection('analytics_batches').get()).docs.map(d => d.data())
  assert.equal(docs.length, 1)
  assert.equal(docs[0].uid, 'u1')
  assert.equal(docs[0].staff, false)
  assert.deepEqual(docs[0].events, [{ t: T0, n: 'screen', s: 'journal', sid: 'sess-11111111', p: { from: 'login', ms: 1200 } }])
})

test('events: Do Not Track is respected, bad batches refused', async () => {
  const db = new FakeFirestore()
  const a = createAnalytics({ db, verifyToken, adminAuth, now: () => T0 })
  const dnt = reply()
  await a.collect({ headers: { dnt: '1' }, body: { anon: 'anon-aaaaaaaa', events: [{ n: 'screen' }] } }, dnt)
  assert.equal(dnt.statusCode, 204)
  const bad = reply()
  await a.collect({ headers: {}, body: { anon: 'x', events: [] } }, bad)
  assert.equal(bad.statusCode, 400)
  assert.equal((await db.collection('analytics_batches').get()).size, 0)
})

test('cleanEvent pulls in far-off times', () => {
  assert.equal(cleanEvent({ n: 'paid', t: 0 }, T0).t, T0)
  assert.equal(cleanEvent({ n: 'nope' }, T0), null)
})

test('report: admins only', async () => {
  const db = new FakeFirestore()
  const a = createAnalytics({ db, verifyToken, adminAuth, now: () => T0 })
  const none = reply(); await a.report({ headers: {}, query: {} }, none)
  assert.equal(none.statusCode, 401)
  const user = reply(); await a.report({ headers: { authorization: 'Bearer tok-user-1-long-enough-token' }, query: {} }, user)
  assert.equal(user.statusCode, 403)
  const boss = reply(); await a.report({ headers: { authorization: 'Bearer tok-admin' }, query: { from: '2026-11-20', to: '2026-12-01' } }, boss)
  assert.equal(boss.statusCode, 200)
  assert.equal(boss.body.funnel.length, 7)
})

test('funnel, exits, sources, retention, staff left out', () => {
  const ev = (anon, uid, events, extra = {}) => ({ anon, uid, staff: false, platform: 'web', events, ...extra })
  const batches = [
    // A: website from Instagram, opens the app, signs up, records, gets a picture, sees plans, pays. Back 8 days later.
    ev('site-A0000001', null, [
      { t: T0, n: 'landing', p: { src: 'instagram' } },
    ], { platform: 'site' }),
    ev('app-A0000001', null, [
      { t: T0 + MIN, n: 'alias', p: { aid: 'site-A0000001' } },
      { t: T0 + MIN, n: 'session_start', sid: 'sA1-0000', p: { src: 'instagram' } },
      { t: T0 + MIN, n: 'open_app', sid: 'sA1-0000' },
      { t: T0 + MIN, n: 'screen', s: 'login', sid: 'sA1-0000' },
    ]),
    ev('app-A0000001', 'A', [
      { t: T0 + 2 * MIN, n: 'sign_in', sid: 'sA1-0000', p: { new: true } },
      { t: T0 + 2 * MIN, n: 'screen', s: 'me', sid: 'sA1-0000' },
      { t: T0 + 3 * MIN, n: 'dream_saved', sid: 'sA1-0000' },
      { t: T0 + 4 * MIN, n: 'picture_made', sid: 'sA1-0000' },
      { t: T0 + 5 * MIN, n: 'paywall_view', sid: 'sA1-0000' },
      { t: T0 + 5 * MIN, n: 'screen', s: 'paywall', sid: 'sA1-0000' },
      { t: T0 + 6 * MIN, n: 'checkout_start', sid: 'sA1-0000' },
      { t: T0 + 9 * MIN, n: 'paid', sid: 'sA1-0000' },
      { t: T0 + 10 * MIN, n: 'session_end', s: 'paywall', sid: 'sA1-0000', p: { ms: 5 * MIN } },
      { t: T0 + 8 * DAY, n: 'screen', s: 'me', sid: 'sA2-0000' },
    ]),
    // B: opens the app directly and leaves on the login screen after 40 s.
    ev('app-B0000001', null, [
      { t: T0, n: 'session_start', sid: 'sB1-0000', p: {} },
      { t: T0, n: 'open_app', sid: 'sB1-0000' },
      { t: T0, n: 'screen', s: 'login', sid: 'sB1-0000' },
      { t: T0 + 40_000, n: 'session_end', s: 'login', sid: 'sB1-0000', p: { ms: 40_000 } },
    ]),
    // Staff: never counted.
    ev('app-S0000001', 'boss', [{ t: T0, n: 'screen', s: 'me', sid: 'sS1-0000' }], { staff: true }),
  ]
  const r = buildReport(batches, { from: '2026-12-01', to: '2026-12-01', now: T0 + 20 * DAY })
  assert.equal(r.totals.persons, 2)
  assert.deepEqual(r.funnel.map(s => s.persons), [2, 1, 1, 1, 1, 1, 1])
  assert.equal(r.funnel[1].dropped, 1)
  assert.equal(r.funnel[1].pctOfPrevious, 50)
  assert.equal(r.totalConversion, 50)
  assert.deepEqual(r.website, { persons: 1, openedApp: 1, pct: 100 })
  const login = r.screens.find(s => s.screen === 'login')
  assert.equal(login.exits, 1)
  assert.equal(login.medianTimeBeforeLeavingMs, 40_000)
  assert.equal(r.screens.find(s => s.screen === 'paywall').medianTimeBeforeLeavingMs, 5 * MIN)
  assert.deepEqual(r.sources.map(s => [s.source, s.persons, s.paid]), [['instagram', 1, 1], ['direct', 1, 0]])
  assert.deepEqual(r.signupsToPaid, { signUps: 1, paid: 1, pct: 100 })
  assert.deepEqual(r.retention.map(x => [x.day, x.eligible, x.returned]), [[1, 2, 1], [7, 2, 1], [30, 0, 0]])
})

test('source names are tidied', () => {
  assert.equal(sourceName({ ref: 'l.instagram.com' }), 'instagram')
  assert.equal(sourceName({ src: 'IG' }), 'instagram')
  assert.equal(sourceName({}), 'direct')
  assert.equal(sourceName({ ref: 'www.google.de' }), 'google')
})
