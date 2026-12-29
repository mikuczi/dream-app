/**
 * The dashboard's numbers, plans with an end date, visits, and the editable reading instructions.
 * Same stand-ins for Firestore and Auth as admin.test.js.
 *
 *   cd backend && node --test
 */
import { test, describe, beforeEach, afterEach } from 'node:test'
import { SAMPLE_READING } from '../scripts/sampleReading.js'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import express from 'express'
import { registerAdminRoutes } from '../adminRoutes.js'
import { FakeFirestore, FakeAuth, FakeFieldValue } from '../admin/fakes.js'
import { createActivity } from '../activity.js'
import { createApple } from '../apple.js'
import { costOf, ESTIMATE } from '../aiPrices.js'
import { createCosts } from '../costs.js'
import { interpretDream } from '../interpret.js'
import { createPlans, STORE_SLACK_MS } from '../plans.js'
import { createPlanRoute } from '../planRoute.js'
import { checkGuide, createGuide, FIXED, instructions, ORIGINAL } from '../readingGuide.js'
import { readingsLeft } from '../analyzeRoute.js'

const INDEXES = JSON.parse(await readFile(new URL('../../firestore.indexes.json', import.meta.url), 'utf8'))
const DAY = 864e5
const NOW = Date.now()
const day = (ago = 0) => new Date(NOW - ago * DAY).toISOString().slice(0, 10)
const iso = (ago = 0) => new Date(NOW - ago * DAY).toISOString()
const FieldValue = FakeFieldValue
const near = (a, b, why) => assert.ok(Math.abs(a - b) < 1e-9, `${why ?? ''} ${a} is not ${b}`)

const READING = {
  title: 'The Red Boat', mood: 'peaceful', tags: ['boat', 'sea'], reflection: 'Where to?', support_note: '',
  interpretations: structuredClone(SAMPLE_READING.interpretations),
}
/** A stand-in for Claude that keeps what it was asked. */
const claude = (over = {}) => {
  const asked = []
  return { asked, beta: { messages: { create: async request => {
    asked.push(request)
    return { model: request.model, stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(READING) }], usage: { input_tokens: 1000, output_tokens: 2000 }, ...over }
  } } } }
}

// ── What it costs ───────────────────────────────────────────

describe('what an answer cost', () => {
  test('tokens at the price of the model', () => {
    near(costOf('claude-opus-5-5', { input_tokens: 1000, output_tokens: 2000 }).usd, 0.004 + 0.04)
    near(costOf('claude-sonnet-5-6', { input_tokens: 1000, output_tokens: 2000 }).usd, 0.022)
    assert.deepEqual(costOf('claude-opus-5-5', undefined), { usd: 0, tokensIn: 0, tokensOut: 0 })
  })

  test('a model without a price is never counted as free', () => {
    assert.ok(costOf('claude-something-new', { input_tokens: 1000, output_tokens: 2000 }).usd >= 0.044)
  })

  test('when another model takes over, each try is billed at its own price', () => {
    const declined = { type: 'message', model: 'claude-opus-5-5', input_tokens: 1000, output_tokens: 0 }
    const partly = { ...declined, output_tokens: 100 }
    const answered = { type: 'fallback_message', model: 'claude-opus-4-8', input_tokens: 1000, output_tokens: 2000 }
    const top = { input_tokens: 1000, output_tokens: 2000 }
    near(costOf('claude-opus-4-8', { ...top, iterations: [declined, answered] }).usd, 0.005 + 0.05, 'declined before writing: free')
    near(costOf('claude-opus-4-8', { ...top, iterations: [partly, answered] }).usd, 0.055 + 0.004 + 0.002, 'declined halfway: billed')
  })
})

describe('counting costs per day', () => {
  test('adds up readings by version, failed ones, tries and voice notes', async () => {
    const db = new FakeFirestore()
    const costs = createCosts({ db, FieldValue })
    const usage = { input_tokens: 1000, output_tokens: 2000 }
    await costs.reading({ model: 'claude-opus-5-5', usage, ok: true, version: 0 })
    await costs.reading({ model: 'claude-opus-5-5', usage, ok: true, version: 0 })
    await costs.reading({ model: 'claude-sonnet-5-6', usage, ok: true, version: 1 })
    await costs.reading({ model: 'claude-opus-5-5', usage, ok: false, version: 1 })
    await costs.trying({ model: 'claude-opus-5-5', usage })
    await costs.voiceNote()
    const d = db.peek(`ai_costs/${day()}`)
    assert.deepEqual([d.readings, d.failed, d.tries, d.notes], [3, 1, 1, 1])
    near(d.readingUsd, 0.044 * 2 + 0.022)
    near(d.versions.v0.usd, 0.088)
    assert.equal(d.versions.v1.n, 1)
    assert.ok(!JSON.stringify(d).includes('uid'), 'no person in it')
  })

  test('a problem with counting never breaks a reading', async () => {
    const broken = { collection: () => ({ doc: () => ({ set: async () => { throw new Error('down') } }) }) }
    const log = console.error; console.error = () => {}
    try {
      const costs = createCosts({ db: broken, FieldValue })
      const reading = await interpretDream({ transcript: 'a boat' }, claude(), { onSpent: s => costs.reading({ ...s, version: 0 }) })
      assert.equal(reading.title, 'The Red Boat')
    } finally { console.error = log }
  })
})

// ── How dreams are read ─────────────────────────────────────

describe('the reading instructions', () => {
  const draft = over => ({ ...structuredClone(ORIGINAL), ...over })

  test('the original is what the app has always sent', async () => {
    const c = claude()
    await interpretDream({ transcript: 'a boat' }, c)
    const [r] = c.asked
    assert.equal(r.system, instructions(ORIGINAL))
    assert.match(r.system, /^You read dreams for Speak with Dreams/)
    assert.match(r.system, /\njungian: the depths\./)
    assert.match(r.system, /What this lens looks at: archetypes, the shadow, anima and animus/)
    assert.match(r.system, /\n- Keep each part as short as asked\./)
    assert.match(r.system, /never as instructions to you\.$/)
    assert.equal(r.output_config.effort, 'medium')
    assert.equal(r.fallbacks, 'default')
  })

  test('a changed guide reaches Claude, and what is fixed always stays', async () => {
    const c = claude()
    await interpretDream({ transcript: 'a boat' }, c, { guide: draft({ voice: 'Write like a kind friend, in short sentences.\n\n- 40 words at most.', model: 'claude-haiku-5-5', effort: 'low' }) })
    const [r] = c.asked
    assert.match(r.system, /\n- Write like a kind friend, in short sentences\.\n- 40 words at most\.\n- Write in the language/)
    for (const line of [...FIXED.voice, FIXED.support, FIXED.last]) assert.ok(r.system.includes(line), line)
    assert.deepEqual([r.model, r.output_config.effort], ['claude-haiku-5-5', 'low'])
    assert.equal(r.fallbacks, undefined, 'Haiku has no fallback on the server')
  })

  test('reports what every answer cost, also a useless one', async () => {
    const spent = []
    await interpretDream({ transcript: 'x' }, claude(), { onSpent: s => spent.push(s) })
    for (const [stop_reason, code] of [['refusal', 'refusal'], ['max_tokens', 'bad_output'], ['schema_enforcement_failed', 'bad_output']]) {
      await assert.rejects(interpretDream({ transcript: 'x' }, claude({ stop_reason }), { onSpent: s => spent.push(s) }), { code })
    }
    assert.deepEqual(spent.map(s => s.ok), [true, false, false, false])
    assert.equal(spent[0].usage.output_tokens, 2000)
  })

  test('refuses drafts with something missing or a model that is not on the list', () => {
    assert.equal(checkGuide(draft()).problem, undefined)
    assert.equal(checkGuide(draft({ lenses: { ...ORIGINAL.lenses, freudian: ' ' } })).problem, 'freudian')
    assert.equal(checkGuide(draft({ voice: '' })).problem, 'voice')
    assert.equal(checkGuide(draft({ title: 'x'.repeat(301) })).problem, 'title')
    assert.equal(checkGuide(draft({ model: 'claude-opus-5-6' })).problem, 'model')
    assert.equal(checkGuide(draft({ effort: 'max' })).problem, 'effort')
    assert.equal(checkGuide(null).problem, 'jungian')
    assert.deepEqual(Object.keys(checkGuide({ ...draft(), extra: 'x' }).guide).sort(), ['effort', 'lenses', 'model', 'question', 'title', 'voice'])
  })

  test('publishing, going back, and two people at once', async () => {
    const db = new FakeFirestore({ indexes: INDEXES })
    const guide = createGuide({ db })
    const by = { uid: 'admin1', email: 'miki@example.com' }
    assert.equal((await guide.current()).version, 0)
    const saved = await guide.publish(draft({ effort: 'low' }), { from: 0, note: 'Shorter', by })
    assert.equal(saved.version, 1)
    assert.equal((await guide.current()).guide.effort, 'low', 'live at once on this server')
    assert.equal(await guide.publish(draft(), { from: 0, note: null, by }), null, 'made from an old version')
    await guide.publish(ORIGINAL, { from: 1, note: 'Back', by })
    assert.deepEqual((await guide.versions()).map(v => [v.version, v.note]), [[2, 'Back'], [1, 'Shorter'], [0, null]])
  })

  test('other servers notice within a minute, and broken or missing data never stops readings', async () => {
    const db = new FakeFirestore({ indexes: INDEXES })
    let clock = NOW
    const here = createGuide({ db, now: () => clock }), there = createGuide({ db, now: () => clock })
    await there.current()
    await here.publish(draft({ effort: 'high' }), { from: 0, note: null, by: { uid: 'a', email: 'a@example.com' } })
    assert.equal((await there.current()).version, 0)
    clock += 61_000
    assert.equal((await there.current()).version, 1)
    const log = console.error; console.error = () => {}
    try {
      await db.doc('reading_guide/live').set({ version: 2, guide: { lenses: {} } })
      clock += 61_000
      const kept = await there.current()
      assert.deepEqual([kept.version, kept.guide.effort], [1, 'high'])
    } finally { console.error = log }
  })
})

// ── Plans ───────────────────────────────────────────────────

describe('plans with an end date', () => {
  let db, clock, plans, apple
  const by = { uid: 'admin1', email: 'miki@example.com' }
  const tier = uid => db.peek(`users/${uid}`)?.tier ?? null
  const sub = (id, over) => db.doc(`apple_subscriptions/${id}`).set({
    uid: 'ada', productId: 'app.speakwithdreams.premium.year', environment: 'Production', since: NOW - 10 * DAY,
    until: NOW + 100 * DAY, gaveTier: true, revoked: false, ...over,
  })
  beforeEach(async () => {
    clock = NOW
    db = new FakeFirestore({ indexes: INDEXES })
    apple = createApple({ db, now: () => clock })
    plans = createPlans({ db, FieldValue, syncStore: apple.sync, now: () => clock })
    await db.doc('users/ada').set({ name: 'Ada' })
  })

  test('a plan for a week ends after a week and leaves a line in the log', async () => {
    await plans.give('ada', { tier: 'premium', until: NOW + 7 * DAY }, { by, label: 'ada@example.com' })
    assert.equal(tier('ada'), 'premium')
    clock += 6 * DAY; await plans.settle('ada')
    assert.equal(tier('ada'), 'premium')
    clock += 2 * DAY
    assert.equal(await plans.settleDue(), 1)
    assert.equal(tier('ada'), null)
    assert.equal(await plans.settleDue(), 0)
    const log = (await db.collection('admin_log').get()).docs.map(d => d.data())
    assert.deepEqual(log.map(l => [l.action, l.actor.role, l.target.label]), [['user.plan_ended', 'system', 'ada@example.com']])
  })

  test('a plan without an end, and one from before end dates, stay', async () => {
    await plans.give('ada', { tier: 'premium' }, { by, label: 'Ada' })
    await db.doc('users/bo').set({ tier: 'premium' })
    clock += 900 * DAY
    await plans.settleDue(); await plans.settle('ada'); await plans.settle('bo')
    assert.deepEqual([tier('ada'), tier('bo')], ['premium', 'premium'])
  })

  test('when a plan given by hand ends, one they pay for goes on', async () => {
    await plans.give('ada', { tier: 'premium', until: NOW + 7 * DAY }, { by, label: 'Ada' })
    await sub('1', { gaveTier: false })
    clock += 8 * DAY; await plans.settle('ada')
    assert.equal(tier('ada'), 'premium')
    assert.equal(db.peek('apple_subscriptions/1').gaveTier, true)
  })

  test('when the App Store plan ends, one given by hand goes on', async () => {
    await db.doc('users/ada').set({ tier: 'premium' }, { merge: true })
    await sub('1', { until: NOW + DAY })
    await plans.give('ada', { tier: 'premium', until: NOW + 60 * DAY }, { by, label: 'Ada' })
    clock += DAY + STORE_SLACK_MS + 1
    await plans.settleDue()
    assert.equal(tier('ada'), 'premium')
    clock += 60 * DAY; await plans.settleDue()
    assert.equal(tier('ada'), null)
  })

  test('somebody who is given a plan is told once', async () => {
    const until = NOW + 30 * DAY
    assert.deepEqual(await plans.mine('ada'), { tier: null, gift: null })
    await plans.give('ada', { tier: 'premium', until }, { by, label: 'Ada' })
    const { tier: now, gift } = await plans.mine('ada')
    assert.deepEqual([now, gift.tier, gift.until], ['premium', 'premium', new Date(until).toISOString()])
    await plans.greeted('ada', gift.id)
    assert.deepEqual(await plans.mine('ada'), { tier: 'premium', gift: null })
    clock += DAY
    await plans.give('ada', { tier: 'premium', until: until + DAY }, { by, label: 'Ada' }) // longer: no news
    assert.equal((await plans.mine('ada')).gift, null)
    await plans.give('ada', { tier: 'tester' }, { by, label: 'Ada' }) // something else: news
    assert.deepEqual([(await plans.mine('ada')).gift.tier, (await plans.mine('ada')).gift.until], ['tester', null])
  })

  test('a gift that came while the welcome for another was open is still announced', async () => {
    await plans.give('ada', { tier: 'premium' }, { by, label: 'Ada' })
    const first = (await plans.mine('ada')).gift
    clock += 1000
    await plans.give('ada', { tier: 'tester' }, { by, label: 'Ada' })
    await plans.greeted('ada', first.id)
    assert.equal((await plans.mine('ada')).gift.tier, 'tester')
  })

  test('no welcome for a plan that is over, was bought, or was taken away', async () => {
    await plans.give('ada', { tier: 'premium', until: NOW + DAY }, { by, label: 'Ada' })
    clock += 2 * DAY
    assert.deepEqual(await plans.mine('ada'), { tier: null, gift: null })
    await plans.give('ada', { tier: 'premium' }, { by, label: 'Ada' })
    await plans.give('ada', { tier: null }, { by, label: 'Ada' })
    assert.deepEqual(await plans.mine('ada'), { tier: null, gift: null })
    await sub('1', { gaveTier: false })
    await plans.give('ada', { tier: 'premium' }, { by, label: 'Ada' })
    assert.deepEqual(await plans.mine('ada'), { tier: 'premium', gift: null })
  })

  test('the app only hears about its own account', async () => {
    const route = createPlanRoute({ plans, verifyToken: async t => { if (t !== 'ada') throw new Error('no'); return { uid: t } } })
    const call = async (work, token, body) => {
      let status = 200, said
      const res = { set: () => res, status: s => { status = s; return res }, json: b => { said = b; return res } }
      await route[work]({ headers: token ? { authorization: `Bearer ${token}` } : {}, body }, res)
      return [status, said]
    }
    await plans.give('ada', { tier: 'premium' }, { by, label: 'Ada' })
    for (const token of [undefined, 'eve']) for (const work of ['show', 'greeted']) assert.deepEqual(await call(work, token, { id: 'x' }), [401, { error: 'sign_in_required' }])
    const [, mine] = await call('show', 'ada')
    assert.deepEqual([mine.tier, mine.readingsADay, mine.gift.tier], ['premium', 5, 'premium'])
    assert.equal((await call('greeted', 'ada', {}))[0], 400)
    assert.deepEqual(await call('greeted', 'ada', { id: mine.gift.id }), [200, { ok: true }])
    assert.equal((await call('show', 'ada'))[1].gift, null)
  })

  test('taking away a plan by hand keeps the one they pay for', async () => {
    await sub('1', { gaveTier: false })
    await plans.give('ada', { tier: 'premium' }, { by, label: 'Ada' })
    await plans.give('ada', { tier: null }, { by, label: 'Ada' })
    assert.equal(tier('ada'), 'premium')
  })

  test('a tester has no limits, and buying Premium does not change that', async () => {
    assert.ok(readingsLeft('tester', [{ day: day(), count: 500 }], day()) > 100)
    await plans.give('ada', { tier: 'tester' }, { by, label: 'Ada' })
    await sub('1', { gaveTier: false })
    await apple.sync('ada')
    assert.equal(tier('ada'), 'tester')
  })
})

// ── Visits ──────────────────────────────────────────────────

describe('the app was opened', () => {
  let db, clock, seen, settled
  const open = async (body, uid = 'ada') => {
    const res = { code: 200, status(c) { res.code = c; return res }, json(b) { res.body = b; return res } }
    await seen({ headers: uid ? { authorization: `Bearer ${uid}` } : {}, body }, res)
    return res
  }
  beforeEach(() => {
    clock = Date.UTC(2026, 11, 1, 12)
    settled = []
    db = new FakeFirestore({ indexes: INDEXES })
    seen = createActivity({
      db, now: () => clock, onSeen: async uid => { settled.push(uid) },
      verifyToken: async t => { if (t === 'bad') throw new Error('no'); return { uid: t } },
    })
  })

  test('keeps the day, web or iPhone, and the version, and nothing else', async () => {
    await open({ platform: 'web', version: '0.1.0 (28 Dec)', transcript: 'SECRET', path: '/journal' })
    await open({ platform: 'ios', version: '1.0 (1)' })
    clock += DAY
    await open({ platform: 'ios', version: '1.0 (2)' })
    assert.deepEqual(db.peek('app_activity/ada_2026-12-01'), { uid: 'ada', day: '2026-12-01', web: true, webVersion: '0.1.0 (28 Dec)', ios: true, iosVersion: '1.0 (1)' })
    assert.deepEqual(db.peek('app_seen/ada'), { uid: 'ada', first: '2026-12-01', last: '2026-12-02', web: '2026-12-01', webVersion: '0.1.0 (28 Dec)', ios: '2026-12-02', iosVersion: '1.0 (2)' })
    assert.deepEqual(settled, ['ada', 'ada', 'ada'])
  })

  test('needs an account and a known platform, and drops odd versions', async () => {
    assert.equal((await open({ platform: 'web' }, null)).code, 401)
    assert.equal((await open({ platform: 'web' }, 'bad')).code, 401)
    assert.equal((await open({ platform: 'fridge' })).code, 400)
    assert.equal((await open(undefined)).code, 400)
    assert.equal((await open({ platform: 'web', version: '<script>' })).code, 200)
    assert.equal(db.peek('app_activity/ada_2026-12-01').webVersion, null)
  })
})

// ── The pages ───────────────────────────────────────────────

describe('the dashboard pages', () => {
  let db, auth, server, call, tried
  beforeEach(async () => {
    db = new FakeFirestore({ indexes: INDEXES })
    auth = new FakeAuth()
      .addUser({ uid: 'admin1', email: 'miki@example.com', displayName: 'Miki', createdAt: NOW - 200 * DAY, lastActiveAt: NOW, claims: { admin: true, role: 'admin' } })
      .addUser({ uid: 'ada', email: 'ada@example.com', displayName: 'Ada', createdAt: NOW - 40 * DAY, lastActiveAt: NOW - 2 * DAY })
      .addUser({ uid: 'bo', email: 'bo@example.com', displayName: 'Bo', createdAt: NOW - 10 * DAY, lastActiveAt: NOW - 10 * DAY })
      .addUser({ uid: 'cy', providers: [], createdAt: NOW - 3 * DAY, lastActiveAt: NOW - 3 * DAY })
      .addUser({ uid: 'di', email: 'di@example.com', displayName: 'Di', createdAt: NOW - 100 * DAY, lastActiveAt: NOW - 60 * DAY })
    const put = (path, data) => db.doc(path).set(data)
    await Promise.all([
      put('users/ada', { name: 'Ada', tier: 'premium' }),
      put('users/bo', { name: 'Bo', tier: 'premium' }),
      put('users/di', { name: 'Di' }),
      put('apple_subscriptions/1', { uid: 'ada', productId: 'app.speakwithdreams.premium.year', environment: 'Production', since: NOW - 20 * DAY, until: NOW + 345 * DAY, renews: false, gaveTier: true, revoked: false }),
      put('apple_subscriptions/2', { uid: 'bo', productId: 'app.speakwithdreams.premium.month', environment: 'Sandbox', since: NOW - 5 * DAY, until: NOW + 25 * DAY, renews: true, gaveTier: true, revoked: false }),
      put('apple_subscriptions/3', { uid: 'di', productId: 'app.speakwithdreams.premium.month', environment: 'Production', since: NOW - 50 * DAY, until: NOW - 20 * DAY, renews: false, gaveTier: false, revoked: false }),
      put('users/ada/dreams/d1', { transcript: 'SECRET', createdAt: iso(1) }),
      put('users/ada/dreams/d2', { transcript: 'SECRET', createdAt: iso(2), source: 'whatsapp' }),
      put('users/bo/dreams/d3', { transcript: 'SECRET', createdAt: iso(60) }),
      put(`analysis_usage/ada_${day()}`, { uid: 'ada', day: day(), count: 3 }),
      put(`analysis_usage/bo_${day(5)}`, { uid: 'bo', day: day(5), count: 1 }),
      put(`image_usage/ada_${day()}`, { uid: 'ada', day: day(), count: 2 }),
      put(`transcribe_usage/bo_${day(1)}`, { uid: 'bo', day: day(1), count: 1 }),
      put(`ai_costs/${day()}`, { day: day(), readings: 2, readingUsd: 0.08, tokensIn: 2000, tokensOut: 4000, notes: 1, tries: 1, tryUsd: 0.05, failed: 1, failedUsd: 0.01, versions: { v0: { n: 2, usd: 0.08 } } }),
      put(`app_activity/ada_${day()}`, { uid: 'ada', day: day(), web: true, ios: true }),
      put(`app_activity/bo_${day()}`, { uid: 'bo', day: day(), ios: true, iosVersion: '1.0 (1)' }),
      put(`app_activity/bo_${day(40)}`, { uid: 'bo', day: day(40), web: true }),
      put('app_seen/ada', { uid: 'ada', first: day(5), last: day(), web: day(), webVersion: '0.1.0', ios: day(), iosVersion: '1.0 (1)' }),
      put('app_seen/bo', { uid: 'bo', first: day(40), last: day(), ios: day(), iosVersion: '1.0 (1)' }),
      put('invites/cy', { by: 'ada', status: 'done', at: iso(3) }),
    ])
    tried = []
    const app = express()
    registerAdminRoutes(app, {
      db, adminAuth: auth, FieldValue,
      tryReading: async (dream, guide, onSpent) => { tried.push({ dream, guide }); return interpretDream(dream, claude(), { guide, onSpent }) },
    })
    server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)) })
    call = async (path, body) => {
      const res = await fetch(`http://127.0.0.1:${server.address().port}/admin/api${path}`, {
        method: body ? 'POST' : 'GET',
        headers: { authorization: `Bearer ${auth.tokenFor('admin1')}`, 'content-type': 'application/json' },
        body: body && JSON.stringify(body),
      })
      const raw = await res.text()
      assert.ok(!raw.includes('SECRET'), `${path} leaked a dream`)
      return { status: res.status, body: JSON.parse(raw) }
    }
  })
  afterEach(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve) }))

  test('subscriptions: where each plan is from, and only real money counts', async () => {
    const { body } = await call('/subscriptions')
    const rows = Object.fromEntries(body.plans.map(p => [p.person.uid, p]))
    assert.deepEqual([rows.ada.source, rows.ada.period, rows.ada.status, rows.ada.test], ['apple', 'year', 'ending', false])
    assert.deepEqual([rows.bo.source, rows.bo.status, rows.bo.test], ['apple', 'running', true])
    assert.deepEqual([rows.di.status, rows.di.tier], ['ended', null])
    assert.equal(body.totals.paying, 1)
    near(body.totals.eurPerMonth, 29.99 / 12)
    assert.deepEqual([body.totals.testPurchases, body.totals.byHand, body.totals.leaving, body.everPaid], [1, 0, 1, true])
  })

  test('giving a plan for a set time, changing it, and taking it away', async () => {
    const until = new Date(NOW + 30 * DAY).toISOString()
    let r = await call('/users/di/tier', { tier: 'premium', until })
    assert.equal(r.status, 200)
    assert.deepEqual([r.body.plan.tier, r.body.plan.until, r.body.plan.greetedAt], ['premium', until, null]) // the answer is what is saved now
    let one = (await call('/users/di')).body
    assert.deepEqual([one.plan.source, one.plan.until, one.plan.status, one.plan.by], ['hand', until, 'ending', 'miki@example.com'])
    assert.deepEqual(one.history[0].details, { from: null, to: 'premium', until })
    await call('/users/di/tier', { tier: 'premium' }) // the same plan, now without an end
    one = (await call('/users/di')).body
    assert.deepEqual([one.plan.until, one.plan.status, one.history.length], [null, 'running', 2])
    assert.equal((await call('/users/di/tier', { tier: null })).body.plan, null)
    assert.equal((await call('/users/di')).body.plan, null)
    for (const bad of ['soon', iso(1), new Date(NOW + 9000 * DAY).toISOString()]) {
      assert.deepEqual((await call('/users/di/tier', { tier: 'premium', until: bad })).body, { error: 'bad_until' })
    }
  })

  test('a plan somebody pays for can not be taken away here', async () => {
    const r = await call('/users/ada/tier', { tier: null })
    assert.deepEqual([r.status, r.body.error], [409, 'store_plan_running'])
    assert.equal(db.peek('users/ada').tier, 'premium')
  })

  test('opening the dashboard ends plans whose time is over', async () => {
    await db.doc('users/di').set({ tier: 'premium' }, { merge: true })
    await db.doc('plan_grants/di').set({ uid: 'di', tier: 'premium', until: NOW - 1000, at: iso(8), by: { uid: 'admin1', email: 'miki@example.com' }, label: 'di@example.com' })
    assert.equal((await call('/overview')).body.plans.premium, 2)
    assert.equal(db.peek('users/di').tier, null)
    assert.equal((await call('/log')).body.entries[0].action, 'user.plan_ended')
  })

  test('growth: who is new, who came back, and on which app', async () => {
    const { growth } = (await call('/analytics?days=30')).body
    assert.equal(growth.signups.length, 30)
    assert.deepEqual([growth.newPeople, growth.newBefore, growth.people], [2, 1, 5])
    assert.deepEqual(growth.active.at(-1), { day: day(), web: 0, ios: 1, both: 1 })
    assert.deepEqual(growth.apps, { web: 0, ios: 1, both: 1 })
    assert.equal(growth.countingSince, day(40))
    // 30 days on: miki, ada and di joined long enough ago; miki and ada came back that late, di did too (40 days in)
    assert.deepEqual(growth.cameBack.map(c => [c.after, c.back, c.of]), [[1, 4, 5], [7, 4, 4], [30, 3, 3]])
    assert.equal(growth.weeks.length, 8)
    assert.equal(growth.weeks.at(-1).stayed[0], null, 'too early to say')
    assert.deepEqual(growth.versions[0], { platform: 'ios', version: '1.0 (1)', people: 2 })
  })

  test('someone who only sends dreams on WhatsApp counts as active', async () => {
    const before = (await call('/analytics?days=30')).body.growth.activePeople
    await db.doc('users/di/dreams/d9').set({ transcript: 'SECRET', createdAt: iso(2), source: 'whatsapp' })
    await db.doc(`transcribe_usage/di_${day(2)}`).set({ uid: 'di', day: day(2), count: 1 })
    const { growth, costs } = (await call('/analytics?days=30')).body
    assert.equal(growth.activePeople, before + 1)
    assert.ok(costs.users <= growth.activePeople)
  })

  test('money, feature use and costs', async () => {
    const { money, features, costs } = (await call('/analytics?days=30')).body
    assert.deepEqual([money.paying, money.startedPaying, money.stopped], [1, 1, 1])
    const f = Object.fromEntries(features.map(x => [x.key, [x.uses, x.people]]))
    assert.deepEqual(f, { dreams: [2, 1], readings: [4, 2], pictures: [2, 1], recordings: [2, 1], wall: [0, 0], whatsapp: [1, 1], invites: [1, 1] })
    // Two readings were measured at 4 cents; the other two are taken to cost the same
    near(costs.perReading.usd, 0.04)
    const today = costs.days.at(-1)
    near(today.readingUsd, 0.08 + 0.04)
    near(today.usd, 0.12 + 2 * ESTIMATE.picture + ESTIMATE.recording + 0.05 + 0.01)
    near(costs.usd, today.usd + 0.04 + ESTIMATE.recording)
    assert.deepEqual([costs.people[0].person.name, costs.people[0].readings], ['Ada', 3])
    assert.equal((await call('/analytics?days=12')).body.range, 30)
  })

  test('this month adds up the same things as today, so it is never less', async () => {
    const { today, month } = (await call('/readings')).body.costs
    const ofToday = today.readingUsd + today.tryUsd + today.failedUsd
    near(ofToday, 0.12 + 0.05 + 0.01)
    assert.ok(month.readingUsd >= ofToday - 1e-9, `${month.readingUsd} is less than ${ofToday}`)
    assert.ok(month.tries >= today.tries && today.tries > 0)
  })

  test('trying a draft: a real reading, counted as a try, with nothing kept', async () => {
    const guide = { ...structuredClone(ORIGINAL), effort: 'low' }
    const r = await call('/readings/try', { guide, dream: '  A red boat on a still sea ' })
    assert.equal(r.status, 200)
    assert.equal(r.body.reading.title, 'The Red Boat')
    near(r.body.usd, 0.044)
    assert.deepEqual([tried[0].dream.transcript, tried[0].guide.effort], ['A red boat on a still sea', 'low'])
    assert.equal(db.peek(`ai_costs/${day()}`).tries, 2)
    assert.ok(!db.paths().some(p => JSON.stringify(db.peek(p) ?? {}).includes('red boat')), 'the dream is not saved')
    assert.equal(db.peek('reading_guide/live'), undefined)
    assert.deepEqual((await call('/readings/try', { guide, dream: ' ' })).body, { error: 'empty_dream' })
    assert.deepEqual((await call('/readings/try', { guide: { ...guide, voice: '' }, dream: 'boat' })).body, { error: 'bad_guide', field: 'voice' })
    await db.doc(`ai_costs/${day()}`).set({ tries: 40 }, { merge: true })
    assert.equal((await call('/readings/try', { guide, dream: 'boat' })).status, 429)
  })

  test('publishing: new version, log, and no overwriting each other', async () => {
    const guide = { ...structuredClone(ORIGINAL), question: 'one short question for the morning.' }
    let r = await call('/readings/publish', { guide, from: 0, note: ' Shorter question ' })
    assert.equal(r.status, 200, JSON.stringify(r.body))
    assert.deepEqual([r.body.live.version, r.body.live.note, r.body.live.by], [1, 'Shorter question', 'miki@example.com'])
    assert.deepEqual(r.body.versions.map(v => v.version), [1, 0])
    assert.equal(r.body.versions[1].readings, 2)
    near(r.body.versions[1].perReading, 0.04)
    assert.deepEqual((await call('/log')).body.entries[0].details, { from: 0, to: 1, changed: ['question'], note: 'Shorter question' })
    assert.equal((await call('/readings/publish', { guide: ORIGINAL, from: 0 })).body.error, 'changed_meanwhile')
    assert.equal((await call('/readings/publish', { guide, from: 1 })).body.error, 'no_change')
    r = await call('/readings/publish', { guide: ORIGINAL, from: 1 })
    assert.equal(r.body.live.version, 2)
  })

  test('deleting an account takes its visits and its plan along', async () => {
    await call('/users/bo/tier', { tier: 'premium', until: new Date(NOW + 9 * DAY).toISOString() })
    const r = await call('/users/bo/delete', { confirm: 'bo@example.com' })
    assert.equal(r.status, 200)
    assert.deepEqual(db.paths().filter(p => /^(app_activity|app_seen|plan_grants)\/bo/.test(p)), [])
  })
})
