import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nextReminderAt, zonedToUtc, cleanSubscription, cleanPrefs, createWebPush, subId } from '../webPush.js'

const W = 'Europe/Warsaw'
const at = s => Date.parse(s)

test('zonedToUtc follows the time zone, summer and winter', () => {
  assert.equal(new Date(zonedToUtc(2027, 1, 5, 7, 30, W)).toISOString(), '2027-01-05T06:30:00.000Z')
  assert.equal(new Date(zonedToUtc(2027, 7, 5, 7, 30, W)).toISOString(), '2027-07-05T05:30:00.000Z')
  assert.equal(new Date(zonedToUtc(2027, 1, 5, 7, 30, 'America/New_York')).toISOString(), '2027-01-05T12:30:00.000Z')
})

test('daily: the next chosen time after now', () => {
  const p = { frequency: 'daily', time: '07:30', tz: W }
  assert.equal(new Date(nextReminderAt(p, at('2027-01-05T05:00:00Z'))).toISOString(), '2027-01-05T06:30:00.000Z')
  assert.equal(new Date(nextReminderAt(p, at('2027-01-05T07:00:00Z'))).toISOString(), '2027-01-06T06:30:00.000Z')
})

test('no reminder on a day a dream was recorded', () => {
  const p = { frequency: 'daily', time: '07:30', tz: W, lastLoggedAt: at('2027-01-05T05:50:00Z') }
  assert.equal(new Date(nextReminderAt(p, at('2027-01-05T06:00:00Z'))).toISOString(), '2027-01-06T06:30:00.000Z')
})

test('every few days counts three days from the last dream', () => {
  const p = { frequency: 'few-days', time: '08:00', tz: W, lastLoggedAt: at('2027-01-05T09:00:00Z') }
  assert.equal(new Date(nextReminderAt(p, at('2027-01-05T10:00:00Z'))).toISOString(), '2027-01-08T07:00:00.000Z')
})

test('off means nothing is planned, and a bad zone falls back to UTC', () => {
  assert.equal(nextReminderAt({ frequency: 'off', time: '07:30', tz: W }, Date.now()), null)
  assert.equal(cleanPrefs({ tz: 'Mars/Base' }).tz, 'UTC')
})

test('only real push services are accepted', () => {
  const keys = { p256dh: 'a', auth: 'b' }
  assert.ok(cleanSubscription({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys }))
  assert.ok(cleanSubscription({ endpoint: 'https://web.push.apple.com/abc', keys }))
  assert.ok(cleanSubscription({ endpoint: 'https://updates.push.services.mozilla.com/wpush/v2/x', keys }))
  assert.equal(cleanSubscription({ endpoint: 'https://evil.example.com/x', keys }), null)
  assert.equal(cleanSubscription({ endpoint: 'http://fcm.googleapis.com/x', keys }), null)
  assert.equal(cleanSubscription({ endpoint: 'https://fcm.googleapis.com/x' }), null)
})

// ── A small Firestore stand-in ──
function fakeDb() {
  const docs = new Map()
  const ref = id => ({
    id,
    async get() { return snap(id) },
    async set(v, o) { docs.set(id, o?.merge ? { ...(docs.get(id) ?? {}), ...v } : v) },
    async update(v) { docs.set(id, { ...docs.get(id), ...v }) },
    async delete() { docs.delete(id) },
  })
  const snap = id => ({ id, exists: docs.has(id), data: () => docs.get(id), ref: ref(id) })
  const q = pred => ({ limit: () => q(pred), async get() { const d = [...docs.keys()].filter(k => pred(docs.get(k))).map(snap); return { docs: d, empty: !d.length, size: d.length } } })
  return {
    docs,
    collection: () => ({
      doc: ref,
      where: (f, op, v) => q(d => (op === '==' ? d[f] === v : d[f] != null && d[f] <= v)),
    }),
    async runTransaction(fn) { return fn({ get: r => r.get(), update: (r, v) => { docs.set(r.id, { ...docs.get(r.id), ...v }) } }) },
  }
}
const res = () => { const r = { code: 200 }; r.status = c => { r.code = c; return r }; r.json = b => { r.body = b; return r }; return r }
const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'p', auth: 'a' } }

test('subscribe, cron sends once and plans tomorrow, unsubscribe forgets', async () => {
  const db = fakeDb()
  const sent = []
  let clock = at('2027-01-05T05:00:00Z')
  const push = createWebPush({ db, verifyToken: async t => (t === 'good' ? { uid: 'u1' } : Promise.reject(new Error('x'))), send: async (s, p) => { sent.push(JSON.parse(p)) }, publicKey: 'PUB', cronSecret: 'sec', now: () => clock })

  const r1 = res(); await push.subscribe({ headers: { authorization: 'Bearer good' }, body: { subscription: sub, frequency: 'daily', time: '07:30', tz: W, lang: 'pl' } }, r1)
  assert.equal(r1.body.ok, true)
  assert.equal(new Date(db.docs.get(subId(sub.endpoint)).nextAt).toISOString(), '2027-01-05T06:30:00.000Z')

  const bad = res(); await push.cron({ headers: {} }, bad); assert.equal(bad.code, 401)

  clock = at('2027-01-05T06:40:00Z')
  const r2 = res(); await push.cron({ headers: { authorization: 'Bearer sec' } }, r2)
  assert.equal(r2.body.sent, 1)
  assert.equal(sent[0].url, '/?reminder=1')
  assert.match(sent[0].body, /[ąęśćżźół]|sen|noc|zdanie|urywek|głos/i)
  assert.equal(new Date(db.docs.get(subId(sub.endpoint)).nextAt).toISOString(), '2027-01-06T06:30:00.000Z')
  const r3 = res(); await push.cron({ headers: { authorization: 'Bearer sec' } }, r3)
  assert.equal(r3.body.sent, 0)

  const t = res(); await push.test({ headers: { authorization: 'Bearer good' }, body: {} }, t)
  assert.equal(t.body.sent, 1)

  const u = res(); await push.unsubscribe({ headers: { authorization: 'Bearer good' }, body: { endpoint: sub.endpoint } }, u)
  assert.equal(db.docs.size, 0)
})

test('a subscription the push service forgot is deleted', async () => {
  const db = fakeDb()
  const push = createWebPush({ db, verifyToken: async () => ({ uid: 'u1' }), send: async () => { throw Object.assign(new Error('gone'), { statusCode: 410 }) }, publicKey: 'P', cronSecret: 's', now: () => at('2027-01-05T05:00:00Z') })
  await push.subscribe({ headers: { authorization: 'Bearer x' }, body: { subscription: sub, frequency: 'daily', time: '07:30', tz: W } }, res())
  const t = res(); await push.test({ headers: { authorization: 'Bearer x' }, body: {} }, t)
  assert.equal(t.body.gone, 1)
  assert.equal(db.docs.size, 0)
})

test('signed out people cannot subscribe', async () => {
  const push = createWebPush({ db: fakeDb(), verifyToken: async () => { throw new Error('no') }, send: async () => {}, publicKey: 'P' })
  const r = res(); await push.subscribe({ headers: { authorization: 'Bearer x' }, body: { subscription: sub } }, r)
  assert.equal(r.code, 401)
})
