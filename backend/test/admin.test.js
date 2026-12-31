/**
 * Admin API tests, with in-memory stand-ins for Firestore and Auth (backend/admin/fakes.js).
 * Queries are checked against the project's firestore.indexes.json, so a query that would need
 * an index the project doesn't declare fails here as it would in production.
 *
 *   cd backend && node --test test/
 */
import { test, describe, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import express from 'express'
import { registerAdminRoutes, roleFromClaims, claimsForRole } from '../adminRoutes.js'
import { makeStaff } from '../scripts/make-admin.js'
import { FakeFirestore, FakeAuth, FakeFieldValue } from '../admin/fakes.js'

const PROJECT_INDEXES = JSON.parse(await readFile(new URL('../../firestore.indexes.json', import.meta.url), 'utf8'))
// The project's indexes without any collection-group ones: before `firebase deploy --only firestore:indexes`.
const NO_GROUP_INDEXES = {
  indexes: (PROJECT_INDEXES.indexes ?? []).filter(ix => ix.queryScope !== 'COLLECTION_GROUP'),
  fieldOverrides: [],
}
// The collection-group indexes the README asks for.
const CG = scope => ({ order: 'ASCENDING', queryScope: scope })
const WITH_GROUP_INDEXES = {
  ...PROJECT_INDEXES,
  fieldOverrides: [
    { collectionGroup: 'dreams', fieldPath: 'createdAt', indexes: [CG('COLLECTION'), { order: 'DESCENDING', queryScope: 'COLLECTION' }, CG('COLLECTION_GROUP')] },
    { collectionGroup: 'comments', fieldPath: 'userId', indexes: [CG('COLLECTION'), CG('COLLECTION_GROUP')] },
    { collectionGroup: 'circles', fieldPath: 'memberIds', indexes: [{ arrayConfig: 'CONTAINS', queryScope: 'COLLECTION' }, { arrayConfig: 'CONTAINS', queryScope: 'COLLECTION_GROUP' }] },
  ],
}

const DAY = 86_400_000
const NOW = Date.now()
const iso = msAgo => new Date(NOW - msAgo).toISOString()
const day = msAgo => iso(msAgo).slice(0, 10)
const SECRET = 'SECRET' // every bit of private text below contains it; no response may

// ── A small invented world ──────────────────────────────────

async function seed(db, auth) {
  auth
    .addUser({ uid: 'admin1', email: 'miki@example.com', displayName: 'Miki', createdAt: NOW - 90 * DAY, claims: { admin: true, role: 'admin' } })
    .addUser({ uid: 'mod1', email: 'mo@example.com', displayName: 'Mo Derator', createdAt: NOW - 60 * DAY, claims: { role: 'moderator' } })
    .addUser({ uid: 'u_ada', email: 'Ada@Example.com', displayName: 'Ada L', createdAt: NOW - 2 * DAY, lastActiveAt: NOW - DAY })
    .addUser({ uid: 'u_bo', email: 'bo@example.com', displayName: 'Bo', createdAt: NOW - 20 * DAY, lastActiveAt: NOW - 3 * DAY })
    .addUser({ uid: 'u_anon', providers: [], createdAt: NOW - DAY })
    .addUser({ uid: 'u_dis', email: 'gone@example.com', disabled: true, createdAt: NOW - 40 * DAY })

  const put = (path, data) => db.doc(path).set(data)
  await Promise.all([
    put('users/admin1', { name: 'Miki', username: 'miki', email: 'miki@example.com' }),
    put('users/u_ada', {
      name: 'Ada Lovelace', username: 'ada', email: 'ada@example.com', tier: 'premium',
      dob: '1990-01-01', fcmToken: `${SECRET}-fcm`, photoURL: 'data:image/png;base64,AAAA',
    }),
    put('users/u_ada/dreams/d1', { id: 'd1', title: `${SECRET} private title`, transcript: `${SECRET}-PRIVATE-DREAM about the sea`, visibility: 'private', createdAt: iso(DAY) }),
    put('users/u_ada/dreams/d2', { id: 'd2', title: 'Flying', transcript: 'A public dream about flying over Berlin', visibility: 'public', createdAt: iso(2 * DAY) }),
    put('users/u_ada/dreams/d3', { id: 'd3', title: 'The lake', transcript: 'A circle dream about a lake', visibility: 'circle', createdAt: iso(3 * DAY) }),
    put('users/u_ada/dreams/d4', { id: 'd4', title: 'Voice note', transcript: `${SECRET}-WHATSAPP-DREAM`, visibility: 'private', source: 'whatsapp', createdAt: iso(20 * DAY) }),
    put('users/u_ada/chatHistory/m1', { content: `${SECRET}-CHAT` }),
    put('users/u_ada/following/u_bo', { targetUid: 'u_bo' }),
    put('users/u_ada/followers/u_bo', { followerUid: 'u_bo' }),
    put('users/u_ada/circles/default', { memberIds: ['u_bo'] }),
    put('users/u_bo', { name: 'Bo', username: 'bo', email: 'bo@example.com' }),
    put('users/u_bo/followers/u_ada', { followerUid: 'u_ada' }),
    put('users/u_bo/following/u_ada', { targetUid: 'u_ada' }),
    put('users/u_bo/notifications/follow_from_u_ada', { type: 'follow', fromUserName: 'Ada' }),
    put('users/u_bo/circles/default', { memberIds: ['u_ada', 'u_x'] }),
    put('users/u_bo/dreams/b1', { id: 'b1', transcript: `${SECRET}-BO-PRIVATE`, visibility: 'private', createdAt: iso(5 * DAY) }),
    // Anonymous accounts can have journal entries without a profile document.
    put('users/u_anon/dreams/a1', { id: 'a1', transcript: `${SECRET}-ANON`, visibility: 'private', createdAt: iso(DAY) }),
    put('feed/d2', { id: 'd2', dreamId: 'd2', authorId: 'u_ada', authorName: 'Ada Lovelace', title: 'Flying', transcript: 'A public dream about flying over Berlin', mood: 'joyful', tags: ['flying'], visibility: 'public', inStory: true, createdAt: iso(2 * DAY), likeCount: 1, commentCount: 1 }),
    put('feed/d2/comments/c1', { id: 'c1', userId: 'u_bo', userName: 'Bo', text: 'Lovely' }),
    put('feed/d2/likes/u_bo', { createdAt: iso(DAY) }),
    put('feed/d3', { id: 'd3', dreamId: 'd3', authorId: 'u_ada', authorName: 'Ada Lovelace', title: 'The lake', transcript: 'A circle dream about a lake', mood: 'peaceful', tags: [], visibility: 'circle', inStory: false, createdAt: iso(3 * DAY) }),
    put('feed/pbo', { id: 'pbo', dreamId: 'pbo', authorId: 'u_bo', authorName: 'Bo', title: 'Trains', transcript: 'Trains in the night', mood: 'strange', tags: [], visibility: 'public', inStory: false, createdAt: iso(4 * DAY), commentCount: 1 }),
    put('feed/pbo/comments/c2', { id: 'c2', userId: 'u_ada', userName: 'Ada', text: 'Me too' }),
    put('feed/pbo/likes/u_ada', { createdAt: iso(DAY) }),
    // A stale feed document that isn't on the wall: its text must never be shown.
    put('feed/stale', { id: 'stale', authorId: 'u_bo', authorName: 'Bo', title: `${SECRET} stale`, transcript: `${SECRET}-STALE-FEED`, visibility: 'private', createdAt: iso(DAY) }),
    put('whatsapp_links/4915100000001', { uid: 'u_ada', linkedAt: iso(10 * DAY) }),
    put('whatsapp_inbox/i1', { id: 'i1', from: '4915100000001', transcript: `${SECRET}-INBOX` }),
    put('whatsapp_link_codes/ABC123', { uid: 'u_ada', expiresAt: NOW + 60_000 }),
    put(`analysis_usage/u_ada_${day(0)}`, { uid: 'u_ada', day: day(0), count: 2 }),
    put(`analysis_usage/u_ada_${day(DAY)}`, { uid: 'u_ada', day: day(DAY), count: 3 }),
    put(`analysis_usage/u_bo_${day(0)}`, { uid: 'u_bo', day: day(0), count: 1 }),
    put('dreams/legacy1', { id: 'legacy1', userId: 'u_ada', transcript: `${SECRET}-LEGACY` }),
  ])
}

async function world({ indexes = PROJECT_INDEXES, firebase = true, makePicture } = {}) {
  const db = new FakeFirestore({ indexes })
  const auth = new FakeAuth()
  await seed(db, auth)
  const app = express()
  registerAdminRoutes(app, firebase ? { db, adminAuth: auth, FieldValue: FakeFieldValue, makePicture } : { db: null, adminAuth: null, FieldValue: FakeFieldValue })
  const server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)) })
  const base = `http://127.0.0.1:${server.address().port}/admin/api`
  const call = async (method, path, { token, body } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
    const raw = await res.text()
    return { status: res.status, body: raw ? JSON.parse(raw) : null, raw }
  }
  const tokens = {
    admin: auth.tokenFor('admin1'),
    mod: auth.tokenFor('mod1'),
    member: auth.tokenFor('u_ada'),
    anon: auth.tokenFor('u_anon'),
  }
  return {
    db, auth, call, tokens,
    get: (path, token = tokens.admin) => call('GET', path, { token }),
    post: (path, body = {}, token = tokens.admin) => call('POST', path, { token, body }),
    close: () => new Promise(resolve => { server.closeAllConnections(); server.close(resolve) }),
  }
}

const ADMIN_GETS = ['/overview', '/users', '/users/u_ada', '/access', '/log', '/subscriptions', '/analytics', '/readings', '/funnel']
const ADMIN_POSTS = ['/users/u_bo/tier', '/users/u_bo/role', '/users/u_bo/disable', '/users/u_bo/enable', '/users/u_bo/revoke-sessions', '/users/u_bo/delete', '/access', '/readings/try', '/readings/publish']

// ── Who may call ────────────────────────────────────────────

describe('access to the admin API', () => {
  let w
  before(async () => { w = await world() })
  after(() => w.close())

  test('no token, a bad token, members and anonymous accounts are refused', async () => {
    for (const path of [...ADMIN_GETS, '/me', '/wall']) {
      assert.equal((await w.call('GET', path)).status, 401, `no token ${path}`)
      assert.deepEqual((await w.call('GET', path)).body, { error: 'sign_in_required' })
      assert.equal((await w.get(path, 'not-a-token')).status, 401, `bad token ${path}`)
      assert.equal((await w.get(path, w.tokens.member)).status, 403, `member ${path}`)
      assert.equal((await w.get(path, w.tokens.anon)).status, 403, `anonymous ${path}`)
    }
    for (const path of [...ADMIN_POSTS, '/wall/d2/hide', '/wall/d2/remove']) {
      assert.equal((await w.call('POST', path, { body: {} })).status, 401, `no token POST ${path}`)
      const r = await w.post(path, { tier: 'ai', role: 'admin', confirm: true }, w.tokens.member)
      assert.equal(r.status, 403, `member POST ${path}`)
      assert.deepEqual(r.body, { error: 'not_staff' })
    }
    // Nothing changed.
    assert.equal(w.db.peek('users/u_bo').tier, undefined)
    assert.equal(w.db.peek('feed/d2').visibility, 'public')
  })

  test('moderators get the wall and nothing else', async () => {
    assert.equal((await w.get('/me', w.tokens.mod)).body.role, 'moderator')
    assert.equal((await w.get('/wall', w.tokens.mod)).status, 200)
    for (const path of ADMIN_GETS) {
      const r = await w.get(path, w.tokens.mod)
      assert.equal(r.status, 403, path)
      assert.deepEqual(r.body, { error: 'admins_only' })
    }
    for (const path of ADMIN_POSTS) assert.equal((await w.post(path, { tier: 'ai', role: 'admin' }, w.tokens.mod)).status, 403, path)
  })

  test('admins get everything', async () => {
    const me = await w.get('/me')
    assert.equal(me.status, 200)
    assert.deepEqual({ uid: me.body.uid, role: me.body.role, email: me.body.email }, { uid: 'admin1', role: 'admin', email: 'miki@example.com' })
    for (const path of ADMIN_GETS) assert.equal((await w.get(path)).status, 200, path)
    assert.equal((await w.get('/nope')).status, 404)
  })

  test('either claim form counts as admin', () => {
    assert.equal(roleFromClaims({ admin: true }), 'admin')
    assert.equal(roleFromClaims({ role: 'admin' }), 'admin')
    assert.equal(roleFromClaims({ role: 'moderator' }), 'moderator')
    assert.equal(roleFromClaims({ role: 'owner' }), 'user')
    assert.equal(roleFromClaims(undefined), 'user')
    assert.deepEqual(claimsForRole({ admin: true, role: 'admin', beta: 1 }, 'user'), { beta: 1 })
    assert.deepEqual(claimsForRole({ beta: 1 }, 'moderator'), { beta: 1, role: 'moderator' })
  })
})

describe('losing access takes effect at once', () => {
  test('a role taken away, a disabled account or revoked sessions stop old tokens', async () => {
    const w = await world()
    try {
      const old = w.auth.tokenFor('mod1')
      await w.auth.setCustomUserClaims('mod1', null) // token still carries role: moderator
      assert.deepEqual((await w.get('/wall', old)).body, { error: 'not_staff' })

      const before = w.auth.tokenFor('admin1')
      await w.auth.revokeRefreshTokens('admin1')
      assert.deepEqual((await w.get('/me', before)).body, { error: 'session_revoked' })
      const fresh = w.auth.tokenFor('admin1')
      assert.equal((await w.get('/me', fresh)).status, 200)
      await w.auth.updateUser('admin1', { disabled: true })
      assert.deepEqual((await w.get('/me', fresh)).body, { error: 'account_disabled' })
    } finally { await w.close() }
  })

  test('without Firebase the API says so', async () => {
    const w = await world({ firebase: false })
    try {
      assert.deepEqual((await w.get('/me')).body, { error: 'firebase_not_configured' })
      assert.equal((await w.get('/me')).status, 503)
    } finally { await w.close() }
  })
})

// ── Reading ─────────────────────────────────────────────────

describe('overview', () => {
  test('counts people, dreams, readings and WhatsApp links', async () => {
    const w = await world()
    try {
      const { status, body } = await w.get('/overview')
      assert.equal(status, 200)
      assert.equal(body.people.total, 6)
      assert.equal(body.people.anonymous, 1)
      assert.equal(body.people.signedIn, 5)
      assert.equal(body.people.newThisWeek, 2) // u_ada, u_anon
      assert.equal(body.people.disabled, 1)
      assert.equal(body.people.admins, 1)
      assert.equal(body.people.moderators, 1)
      assert.equal(body.people.byProvider.google, 5)
      assert.equal(body.people.signups.length, 30)
      assert.equal(body.people.signups.reduce((n, d) => n + d.signedIn + d.anonymous, 0), 3) // created in the last 30 days
      assert.equal(body.readings.today, 3)
      assert.equal(body.readings.last7.at(-2).count, 3)
      assert.equal(body.whatsapp.linkedAccounts, 1)
      assert.deepEqual(body.plans, { free: 5, premium: 1, ai: 0, tester: 0 })
      assert.deepEqual(body.wall, { public: 2, circle: 1, hidden: 0 })
      assert.deepEqual(body.access, { mode: 'open', listSize: 0 })
      assert.equal(body.dreams.total, 7) // includes the old top-level dreams collection
    } finally { await w.close() }
  })

  test('dreams this week needs a collection-group index, and appears once it exists', async () => {
    const without = await world({ indexes: NO_GROUP_INDEXES })
    try {
      assert.equal((await without.get('/overview')).body.dreams.thisWeek, null)
    } finally { await without.close() }
    const withIndex = await world({ indexes: WITH_GROUP_INDEXES })
    try {
      assert.equal((await withIndex.get('/overview')).body.dreams.thisWeek, 5) // d1, d2, d3, b1, a1
    } finally { await withIndex.close() }
  })
})

describe('the way people take (funnel)', () => {
  const steps = r => Object.fromEntries(r.body.steps.map(s => [s.key, s.people]))

  test('counts who got to each step, from the people who joined in these days', async () => {
    const w = await world({ indexes: WITH_GROUP_INDEXES })
    try {
      const put = (path, data) => w.db.doc(path).set(data)
      await put('users/u_ada/private/settings', { onboardedAt: iso(DAY), profile: { about: `${SECRET} about`, notes: [`${SECRET} note`], fits: { jungian: { yes: 3, no: 1, anybody: 2 }, freudian: { yes: 0, no: 2 } } } })
      await put('users/u_bo/private/settings', { profile: { fits: { jungian: { yes: 1, no: 1 } } } })
      await put(`chat_usage/u_ada_${day(DAY)}`, { uid: 'u_ada', day: day(DAY), count: 6 })
      await put(`chat_usage/u_bo_${day(DAY)}`, { uid: 'u_bo', day: day(DAY), count: 1 })
      const week = await w.call('GET', '/funnel?days=7', { token: w.tokens.admin })
      assert.equal(week.status, 200)
      // Ada and the anonymous account joined this week; Bo joined 20 days ago
      assert.deepEqual(steps(week), { joined: 2, met: 1, told: 2, answered: 1, read: 1, judged: 1, returned: 1, known: 0, pays: 1 })
      const month = await w.call('GET', '/funnel?days=30', { token: w.tokens.admin })
      assert.equal(steps(month).joined, 3)
      assert.equal(steps(month).answered, 1, 'one turn is only the reader’s own opening line')
      const jung = month.body.schools.find(s => s.id === 'jungian')
      assert.deepEqual([jung.yes, jung.no, jung.anybody, jung.people], [4, 2, 2, 2])
      assert.ok(!month.raw.includes(SECRET), 'nothing anybody said')
    } finally { await w.close() }
  })

  test('without the index for counting dreams it says unknown, not nobody', async () => {
    const w = await world({ indexes: NO_GROUP_INDEXES })
    try {
      const r = await w.call('GET', '/funnel', { token: w.tokens.admin })
      assert.equal(r.status, 200)
      assert.equal(steps(r).told, null)
      assert.equal(steps(r).joined, 3)
    } finally { await w.close() }
  })
})

describe('people', () => {
  let w
  before(async () => { w = await world() })
  after(() => w.close())

  test('lists every account with its profile, plan, role and WhatsApp link', async () => {
    const { body } = await w.get('/users')
    assert.equal(body.total, 6)
    assert.equal(body.people[0].uid, 'u_anon') // newest first
    const ada = body.people.find(p => p.uid === 'u_ada')
    assert.equal(ada.name, 'Ada Lovelace')
    assert.equal(ada.username, 'ada')
    assert.equal(ada.email, 'ada@example.com')
    assert.deepEqual(ada.providers, ['google'])
    assert.equal(ada.tier, 'premium')
    assert.equal(ada.role, 'user')
    assert.equal(ada.whatsapp, true)
    assert.equal(ada.photoURL, null) // data: URLs are left out
    assert.ok(ada.createdAt && ada.lastSignInAt && ada.lastActiveAt)
    const anon = body.people.find(p => p.uid === 'u_anon')
    assert.deepEqual([anon.anonymous, anon.providers], [true, ['anonymous']])
    assert.equal(body.people.find(p => p.uid === 'mod1').role, 'moderator')
    assert.equal(body.people.find(p => p.uid === 'u_dis').disabled, true)
    assert.ok(!JSON.stringify(body).includes('1990-01-01'), 'birth dates stay out')
    assert.deepEqual(body.counts, { all: 6, signed_in: 5, anonymous: 1, paid: 1, tester: 0, staff: 2, disabled: 1, whatsapp: 1, web: 0, iphone: 0 })
  })

  test('searches by email, name, @username, uid and WhatsApp number', async () => {
    const find = async q => (await w.get(`/users?q=${encodeURIComponent(q)}`)).body.people.map(p => p.uid)
    assert.deepEqual(await find('ADA@example'), ['u_ada'])
    assert.deepEqual(await find('lovelace'), ['u_ada'])
    assert.deepEqual(await find('@bo'), ['u_bo'])
    assert.deepEqual(await find('u_dis'), ['u_dis'])
    assert.deepEqual(await find('0000001'), ['u_ada'])
    assert.deepEqual(await find('nobody-here'), [])
  })

  test('filters, sorts and pages', async () => {
    const uids = async qs => (await w.get(`/users?${qs}`)).body.people.map(p => p.uid)
    assert.deepEqual(await uids('filter=anonymous'), ['u_anon'])
    assert.deepEqual(await uids('filter=paid'), ['u_ada'])
    assert.deepEqual(await uids('filter=whatsapp'), ['u_ada'])
    assert.deepEqual((await uids('filter=staff')).sort(), ['admin1', 'mod1'])
    assert.deepEqual(await uids('filter=disabled'), ['u_dis'])
    assert.equal((await uids('sort=oldest'))[0], 'admin1')
    const page = await w.get('/users?limit=2&offset=2')
    assert.equal(page.body.people.length, 2)
    assert.equal(page.body.total, 6)
  })

  test('one person: profile, dream counts by visibility, readings, WhatsApp, wall posts', async () => {
    const { status, body } = await w.get('/users/u_ada')
    assert.equal(status, 200)
    assert.equal(body.person.email, 'ada@example.com')
    assert.equal(body.person.tier, 'premium')
    assert.deepEqual(body.dreams, { total: 4, public: 1, circle: 1, private: 2, fromWhatsApp: 1, lastAt: iso(DAY) })
    assert.equal(body.readings.today, 2)
    assert.equal(body.readings.limit, 5) // premium plan limit
    assert.equal(body.readings.last7.length, 7)
    assert.deepEqual(body.whatsapp.map(l => l.phone), ['4915100000001'])
    assert.deepEqual(body.posts.map(p => [p.id, p.visibility]), [['d2', 'public'], ['d3', 'circle']])
    assert.equal(body.posts[0].text, 'A public dream about flying over Berlin')
  })

  test('anonymous accounts with no profile document still open', async () => {
    const { status, body } = await w.get('/users/u_anon')
    assert.equal(status, 200)
    assert.equal(body.person.anonymous, true)
    assert.equal(body.dreams.total, 1)
    assert.equal(body.readings.limit, null) // free: no daily limit, 3 readings and then 1 a month
  })

  test('unknown and malformed ids', async () => {
    assert.equal((await w.get('/users/nobody')).status, 404)
    assert.deepEqual((await w.get('/users/a%2Fb')).body, { error: 'bad_id' })
  })
})

// ── Changing things ─────────────────────────────────────────

describe('plans and roles', () => {
  let w
  before(async () => { w = await world() })
  after(() => w.close())

  test('changes the plan tier', async () => {
    const r = await w.post('/users/u_bo/tier', { tier: 'ai' })
    assert.equal(r.status, 200)
    assert.equal(r.body.person.tier, 'ai')
    assert.equal(w.db.peek('users/u_bo').tier, 'ai')
    await w.post('/users/u_bo/tier', { tier: null })
    assert.equal(w.db.peek('users/u_bo').tier, null)
    assert.deepEqual((await w.post('/users/u_bo/tier', { tier: 'gold' })).body, { error: 'bad_tier' })
    assert.deepEqual((await w.post('/users/u_bo/tier', {})).body, { error: 'bad_tier' })
    // An anonymous account without a profile gets one holding just the tier.
    assert.equal((await w.post('/users/u_anon/tier', { tier: 'premium' })).status, 200)
    assert.equal(w.db.peek('users/u_anon').tier, 'premium')
  })

  test('changes the role through custom claims, mirrored into the profile', async () => {
    let r = await w.post('/users/u_bo/role', { role: 'moderator' })
    assert.equal(r.status, 200)
    assert.equal(r.body.person.role, 'moderator')
    assert.deepEqual((await w.auth.getUser('u_bo')).customClaims, { role: 'moderator' })
    assert.equal(w.db.peek('users/u_bo').role, 'moderator')
    const boToken = w.auth.tokenFor('u_bo')
    assert.equal((await w.get('/wall', boToken)).status, 200)
    assert.equal((await w.get('/users', boToken)).status, 403)

    r = await w.post('/users/u_bo/role', { role: 'admin' })
    assert.deepEqual((await w.auth.getUser('u_bo')).customClaims, { admin: true, role: 'admin' })
    r = await w.post('/users/u_bo/role', { role: 'user' })
    assert.equal((await w.auth.getUser('u_bo')).customClaims, undefined)
    assert.equal(w.db.peek('users/u_bo').role, null)
    assert.equal((await w.get('/wall', boToken)).status, 403)
  })

  test('refuses bad roles, anonymous staff and changing yourself', async () => {
    assert.deepEqual((await w.post('/users/u_bo/role', { role: 'owner' })).body, { error: 'bad_role' })
    assert.deepEqual((await w.post('/users/u_anon/role', { role: 'moderator' })).body, { error: 'anonymous_account' })
    assert.deepEqual((await w.post('/users/admin1/role', { role: 'user' })).body, { error: 'not_on_yourself' })
    assert.deepEqual((await w.post('/users/admin1/disable')).body, { error: 'not_on_yourself' })
    assert.deepEqual((await w.post('/users/admin1/delete', { confirm: 'miki@example.com' })).body, { error: 'not_on_yourself' })
    assert.equal(roleFromClaims((await w.auth.getUser('admin1')).customClaims), 'admin')
  })
})

describe('accounts', () => {
  test('disable, enable and sign out everywhere', async () => {
    const w = await world()
    try {
      w.auth.addUser({ uid: 'u_staff', email: 'staff@example.com', claims: { role: 'moderator' } })
      const token = w.auth.tokenFor('u_staff')
      let r = await w.post('/users/u_staff/disable')
      assert.equal(r.body.person.disabled, true)
      assert.equal((await w.auth.getUser('u_staff')).disabled, true)
      assert.equal((await w.get('/wall', token)).status, 401)
      r = await w.post('/users/u_staff/enable')
      assert.equal(r.body.person.disabled, false)

      const token2 = w.auth.tokenFor('u_staff')
      assert.equal((await w.get('/wall', token2)).status, 200)
      r = await w.post('/users/u_staff/revoke-sessions')
      assert.equal(r.status, 200)
      assert.deepEqual((await w.get('/wall', token2)).body, { error: 'session_revoked' })
      assert.equal((await w.post('/users/nobody/disable')).status, 404)
    } finally { await w.close() }
  })

  test('unlinks a WhatsApp number', async () => {
    const w = await world()
    try {
      assert.deepEqual((await w.post('/users/u_bo/whatsapp/unlink', { phone: '4915100000001' })).body, { error: 'not_linked' })
      const r = await w.post('/users/u_ada/whatsapp/unlink', { phone: '4915100000001' })
      assert.equal(r.status, 200)
      assert.equal(r.body.person.whatsapp, false)
      assert.equal(w.db.peek('whatsapp_links/4915100000001'), undefined)
    } finally { await w.close() }
  })
})

describe('deleting an account', () => {
  const remainingFor = (db, uid) => db.paths().filter(p => p === `users/${uid}` || p.startsWith(`users/${uid}/`))

  test('needs the typed confirmation', async () => {
    const w = await world()
    try {
      for (const confirm of [undefined, '', 'DELETE', 'u_ada', 'bo@example.com']) {
        const r = await w.post('/users/u_ada/delete', { confirm })
        assert.equal(r.status, 400)
        assert.equal(r.body.error, 'confirmation_mismatch')
      }
      assert.ok(w.auth.has('u_ada'))
      assert.ok(remainingFor(w.db, 'u_ada').length > 0)
      assert.equal(w.db.peek('feed/d2').visibility, 'public')
    } finally { await w.close() }
  })

  test('removes the account and everything it owns, and nobody else\'s data', async () => {
    const w = await world({ indexes: NO_GROUP_INDEXES })
    try {
      const r = await w.post('/users/u_ada/delete', { confirm: '  ADA@example.com ' })
      assert.equal(r.status, 200)
      assert.equal(r.body.deleted.account, 'deleted')
      assert.equal(r.body.deleted.dreams, 4)
      assert.equal(r.body.deleted.wallPosts, 2)
      assert.equal(r.body.deleted.whatsappNumbers, 1)
      assert.equal(r.body.deleted.whatsappInbox, 1)
      assert.equal(r.body.deleted.readingDays, 2)
      assert.equal(r.body.deleted.legacyDreams, 1)
      // The project declares no collection-group indexes, so these two are reported, not guessed.
      assert.equal(r.body.deleted.comments, 'needs_index')
      assert.equal(r.body.deleted.circles, 'needs_index')

      const paths = w.db.paths()
      assert.equal(w.auth.has('u_ada'), false, 'Auth user')
      assert.deepEqual(remainingFor(w.db, 'u_ada'), [], 'users/{uid} and its subcollections')
      for (const p of ['feed/d2', 'feed/d2/comments/c1', 'feed/d2/likes/u_bo', 'feed/d3']) assert.ok(!paths.includes(p), p)
      assert.ok(!paths.includes('whatsapp_links/4915100000001'), 'WhatsApp link')
      assert.ok(!paths.includes('whatsapp_inbox/i1'), 'WhatsApp inbox')
      assert.ok(!paths.includes('whatsapp_link_codes/ABC123'), 'link code')
      assert.ok(!paths.some(p => p.startsWith('analysis_usage/u_ada_')), 'reading counters')
      assert.ok(!paths.includes('dreams/legacy1'), 'old WhatsApp dream')
      for (const p of ['users/u_bo/followers/u_ada', 'users/u_bo/following/u_ada', 'users/u_bo/notifications/follow_from_u_ada']) {
        assert.ok(!paths.includes(p), p)
      }

      // Everyone else keeps their data.
      for (const p of ['users/u_bo', 'users/u_bo/dreams/b1', 'feed/pbo', 'users/u_anon/dreams/a1', `analysis_usage/u_bo_${day(0)}`]) {
        assert.ok(paths.includes(p), p)
      }
      assert.ok(w.auth.has('u_bo'))

      const log = (await w.get('/log')).body.entries[0]
      assert.equal(log.action, 'user.delete')
      assert.equal(log.target.label, 'ad•••@example.com')
      assert.equal(log.targetUid, 'u_ada')
    } finally { await w.close() }
  })

  test('with collection-group indexes, also their comments and circle places elsewhere', async () => {
    const w = await world({ indexes: WITH_GROUP_INDEXES })
    try {
      const r = await w.post('/users/u_ada/delete', { confirm: 'ada@example.com' })
      assert.equal(r.body.deleted.comments, 1)
      assert.equal(r.body.deleted.circles, 1)
      assert.equal(w.db.peek('feed/pbo/comments/c2'), undefined)
      assert.equal(w.db.peek('feed/pbo').commentCount, 0)
      assert.deepEqual(w.db.peek('users/u_bo/circles/default').memberIds, ['u_x'])
    } finally { await w.close() }
  })

  test('an anonymous account is confirmed with its uid', async () => {
    const w = await world()
    try {
      assert.equal((await w.post('/users/u_anon/delete', { confirm: 'anything' })).body.expected, 'uid')
      const r = await w.post('/users/u_anon/delete', { confirm: 'u_anon' })
      assert.equal(r.status, 200)
      assert.equal(w.auth.has('u_anon'), false)
      assert.deepEqual(remainingFor(w.db, 'u_anon'), [])
    } finally { await w.close() }
  })
})

// ── Access ──────────────────────────────────────────────────

// What src/lib/firestore.ts checkWhitelisted decides, for the same document.
const appLetsIn = (doc, email) => {
  const emails = doc?.emails ?? []
  if (!doc || emails.length === 0) return true
  return emails.map(e => e.toLowerCase().trim()).includes(email.toLowerCase().trim())
}

describe('access mode', () => {
  test('switches between open and invite-only on the document the app checks', async () => {
    const w = await world()
    try {
      let r = await w.get('/access')
      assert.deepEqual(r.body.mode, 'open')
      assert.deepEqual(r.body.emails, [])

      assert.deepEqual((await w.post('/access', { mode: 'invite' })).body, { error: 'empty_list' })
      assert.deepEqual((await w.post('/access', { add: ['not an email'] })).body, { error: 'invalid_emails', invalid: ['not an email'] })

      r = await w.post('/access', { mode: 'invite', add: ['Ada@Example.com', 'new@example.com', 'ada@example.com'] })
      assert.equal(r.status, 200)
      assert.equal(r.body.mode, 'invite')
      assert.deepEqual(r.body.emails, [{ email: 'ada@example.com', uid: 'u_ada' }, { email: 'new@example.com', uid: null }])
      let doc = w.db.peek('config/whitelist')
      assert.equal(appLetsIn(doc, 'ada@example.com'), true)
      assert.equal(appLetsIn(doc, 'bo@example.com'), false)

      r = await w.post('/access', { mode: 'open' })
      doc = w.db.peek('config/whitelist')
      assert.equal(r.body.mode, 'open')
      assert.equal(r.body.emails.length, 2, 'the list is kept aside')
      assert.equal(appLetsIn(doc, 'bo@example.com'), true)

      r = await w.post('/access', { mode: 'invite', remove: ['new@example.com'] })
      assert.deepEqual(r.body.emails.map(e => e.email), ['ada@example.com'])
      assert.equal(appLetsIn(w.db.peek('config/whitelist'), 'new@example.com'), false)
      assert.deepEqual((await w.post('/access', { remove: ['ada@example.com'] })).body, { error: 'empty_list' })

      const actions = (await w.get('/log')).body.entries.filter(e => e.action === 'access.update')
      assert.equal(actions.length, 3)
      assert.deepEqual(actions.at(-1).details.mode, { from: 'open', to: 'invite' })
    } finally { await w.close() }
  })

  test('reads a list someone wrote by hand', async () => {
    const w = await world()
    try {
      await w.db.doc('config/whitelist').set({ emails: [' Bo@example.com '] })
      const r = await w.get('/access')
      assert.equal(r.body.mode, 'invite')
      assert.deepEqual(r.body.emails, [{ email: 'bo@example.com', uid: 'u_bo' }])
    } finally { await w.close() }
  })
})

// ── Wall ────────────────────────────────────────────────────

describe('wall moderation', () => {
  test('lists public and circle posts, hides, restores and removes', async () => {
    const w = await world()
    try {
      let r = await w.get('/wall', w.tokens.mod)
      assert.deepEqual(r.body.posts.map(p => p.id), ['d2', 'd3', 'pbo'])
      assert.deepEqual((await w.get('/wall?visibility=circle', w.tokens.mod)).body.posts.map(p => p.id), ['d3'])

      r = await w.post('/wall/d2/hide', { reason: 'Shares a full name' }, w.tokens.mod)
      assert.equal(r.status, 200)
      assert.equal(r.body.post.hidden, true)
      assert.equal(r.body.post.moderation.reason, 'Shares a full name')
      assert.equal(w.db.peek('feed/d2').visibility, 'hidden') // so the app's public and story queries skip it
      assert.deepEqual((await w.get('/wall', w.tokens.mod)).body.posts.map(p => p.id), ['d3', 'pbo'])
      assert.deepEqual((await w.get('/wall?status=hidden', w.tokens.mod)).body.posts.map(p => p.id), ['d2'])

      r = await w.post('/wall/d2/restore', {}, w.tokens.mod)
      assert.equal(r.body.post.visibility, 'public')
      assert.equal(w.db.peek('feed/d2').moderation, undefined)

      assert.deepEqual((await w.post('/wall/d2/remove', {}, w.tokens.mod)).body, { error: 'confirmation_required' })
      r = await w.post('/wall/d2/remove', { confirm: true }, w.tokens.mod)
      assert.deepEqual(r.body, { ok: true, removed: { comments: 1, likes: 1 }, dreamMadePrivate: true })
      assert.ok(!w.db.paths().some(p => p.startsWith('feed/d2')))
      assert.equal(w.db.peek('users/u_ada/dreams/d2').visibility, 'private')
      assert.equal(w.db.peek('users/u_ada/dreams/d2').transcript, 'A public dream about flying over Berlin', 'the dream stays in the journal')

      assert.equal((await w.post('/wall/stale/hide', {}, w.tokens.mod)).status, 409)
      assert.equal((await w.post('/wall/missing/hide', {}, w.tokens.mod)).status, 404)

      const actions = (await w.get('/log')).body.entries.map(e => [e.action, e.actor.email, e.target.label])
      assert.deepEqual(actions, [
        ['wall.remove', 'mo@example.com', 'Flying'],
        ['wall.restore', 'mo@example.com', 'Flying'],
        ['wall.hide', 'mo@example.com', 'Flying'],
      ])
    } finally { await w.close() }
  })

  test('adds pictures to a shared dream, from the shared words only', async () => {
    const asked = []
    const w = await world({ makePicture: async (dream, uid, id) => { asked.push({ ...dream, uid, id }); return `https://pictures.example/${id}.big.webp` } })
    try {
      const shared = 'I stood in a kitchen that was full of water up to my knees and it was warm. Then my grandmother opened the door and the water ran down the stairs. At the end I was outside and the whole house was floating away over the fields.'
      await w.db.doc('feed/d3').update({ transcript: shared, imageUrl: 'https://pictures.example/first.webp' })
      await w.db.doc('users/u_ada/private/settings').set({ imageStyle: 'collage', dob: `${SECRET}-dob` })
      assert.equal((await w.post('/wall/d3/pictures', { count: 2 }, w.tokens.mod)).status, 403)
      const r = await w.post('/wall/d3/pictures', { count: 2 })
      assert.equal(r.status, 200)
      assert.equal(r.body.added, 2)
      const all = ['https://pictures.example/first.webp', 'https://pictures.example/d3-2.big.webp', 'https://pictures.example/d3-3.big.webp']
      assert.deepEqual(r.body.post.pictures, all)
      for (const path of ['feed/d3', 'users/u_ada/dreams/d3']) {
        assert.equal(w.db.peek(path).imageUrl, all[0])
        assert.deepEqual(w.db.peek(path).moreImages, all.slice(1))
      }
      assert.equal(asked.length, 2)
      assert.ok(asked.every(a => shared.includes(a.transcript) && a.transcript.length < shared.length), 'each picture gets its own part')
      assert.notEqual(asked[0].transcript, asked[1].transcript)
      assert.ok(!JSON.stringify(asked).includes(SECRET) && !r.raw.includes(SECRET))
      // Three is the most, and a post that isn't on the wall gets none
      assert.equal((await w.post('/wall/d3/pictures', { count: 2 })).body.added, 0)
      assert.equal((await w.post('/wall/stale/pictures', {})).status, 409)
      assert.equal(asked.length, 2)
      assert.equal((await w.get('/log')).body.entries[0].action, 'wall.pictures')
    } finally { await w.close() }
  })

  test('pages with a cursor', async () => {
    const w = await world()
    try {
      const first = (await w.get('/wall?limit=2')).body
      assert.deepEqual(first.posts.map(p => p.id), ['d2', 'd3'])
      assert.ok(first.nextBefore)
      const next = (await w.get(`/wall?limit=2&before=${encodeURIComponent(first.nextBefore)}`)).body
      assert.deepEqual(next.posts.map(p => p.id), ['pbo'])
      assert.equal(next.nextBefore, null)
    } finally { await w.close() }
  })
})

// ── Activity log ────────────────────────────────────────────

describe('reports from the app', () => {
  let w
  before(async () => {
    w = await world()
    const report = (id, data) => w.db.doc(`reports/${id}`).set({ status: 'open', postId: null, createdAt: iso(DAY), ...data })
    await report('pbo_u_ada', { reporterId: 'u_ada', authorId: 'u_bo', postId: 'pbo', reason: 'hate' })
    await report('pbo_mod1', { reporterId: 'mod1', authorId: 'u_bo', postId: 'pbo', reason: 'spam' })
    await report('d2_u_bo', { reporterId: 'u_bo', authorId: 'u_ada', postId: 'd2', reason: '<b>made up</b>' })
    await report('gone_u_bo', { reporterId: 'u_bo', authorId: 'u_ada', postId: 'gone', reason: 'spam' })
    await report('stale_u_ada', { reporterId: 'u_ada', authorId: 'u_bo', postId: 'stale', reason: 'spam' })
    await report('u_bo_u_ada', { reporterId: 'u_ada', authorId: 'u_bo', reason: 'harassment' })
  })
  after(() => w.close())

  test('moderators see what was reported, most reported first, and never who did it', async () => {
    const r = await w.get('/wall?status=reported', w.tokens.mod)
    assert.equal(r.status, 200)
    assert.deepEqual(r.body.posts.map(p => [p.id, p.reports.count]), [['pbo', 2], ['d2', 1]])
    assert.deepEqual(r.body.posts[0].reports.reasons.sort(), ['hate', 'spam'])
    assert.deepEqual(r.body.posts[1].reports.reasons, [])
    assert.deepEqual(r.body.people.map(p => [p.uid, p.name, p.reports.reasons]), [['u_bo', 'Bo', ['harassment']]])
    assert.ok(!r.raw.includes('reporterId') && !r.raw.includes(SECRET))
    assert.equal((await w.get('/wall?status=reported', w.tokens.member)).status, 403)
    assert.equal((await w.post('/wall/pbo/keep', {}, w.tokens.member)).status, 403)
  })

  test('leaving a post up closes its reports, and only those', async () => {
    assert.deepEqual((await w.post('/wall/d2/keep', {}, w.tokens.mod)).body, { ok: true, closed: 1 })
    assert.equal(w.db.peek('feed/d2').visibility, 'public')
    const r = await w.get('/wall?status=reported')
    assert.deepEqual(r.body.posts.map(p => p.id), ['pbo'])
    assert.equal((await w.get('/log')).body.entries[0].action, 'wall.keep')
  })

  test('hiding a post closes its reports; the one about the person stays until it is closed', async () => {
    await w.post('/wall/pbo/hide', { reason: 'Hate' }, w.tokens.mod)
    const r = await w.get('/wall?status=reported')
    assert.deepEqual([r.body.posts, r.body.people.length], [[], 1])
    assert.deepEqual((await w.post('/reports/people/u_bo/close', {}, w.tokens.mod)).body, { ok: true, closed: 1 })
    assert.deepEqual((await w.get('/wall?status=reported')).body.people, [])
  })

  test('deleting an account takes its reports along and lets go of an App Store plan', async () => {
    await w.db.doc('apple_subscriptions/1000').set({ uid: 'u_bo', gaveTier: true, until: NOW + DAY })
    const r = await w.post('/users/u_bo/delete', { confirm: 'bo@example.com' })
    assert.equal(r.status, 200, r.raw)
    assert.deepEqual(w.db.paths().filter(p => p.startsWith('reports/') && p.includes('u_bo')), [])
    assert.equal(w.db.peek('apple_subscriptions/1000').uid, null)
  })
})

describe('activity log', () => {
  test('records who did what to whom, newest first, in pages', async () => {
    const w = await world()
    try {
      await w.post('/users/u_bo/tier', { tier: 'premium' })
      await w.post('/users/u_bo/role', { role: 'moderator' })
      await w.post('/users/u_bo/disable')
      await w.post('/users/u_bo/tier', { tier: 'premium' }) // no change, so no entry
      const { body } = await w.get('/log')
      assert.deepEqual(body.entries.map(e => e.action), ['user.disable', 'user.role', 'user.tier'])
      const tier = body.entries[2]
      assert.deepEqual(tier.actor, { uid: 'admin1', email: 'miki@example.com', role: 'admin' })
      assert.deepEqual(tier.target, { type: 'user', id: 'u_bo', label: 'bo@example.com' })
      assert.deepEqual(tier.details, { from: null, to: 'premium' })
      assert.ok(Date.parse(tier.at) <= Date.now())

      const page1 = (await w.get('/log?limit=2')).body
      assert.equal(page1.entries.length, 2)
      const page2 = (await w.get(`/log?limit=2&before=${encodeURIComponent(page1.nextBefore)}`)).body
      assert.deepEqual(page2.entries.map(e => e.action), ['user.tier'])

      const person = (await w.get('/users/u_bo')).body
      assert.deepEqual(person.history.map(e => e.action), ['user.disable', 'user.role', 'user.tier'])
    } finally { await w.close() }
  })
})

// ── Privacy ─────────────────────────────────────────────────

describe('private dream text', () => {
  test('never appears in any response', async () => {
    const w = await world({ indexes: WITH_GROUP_INDEXES })
    try {
      const reads = [
        '/me', '/overview', '/users', '/users?q=ada', '/users/u_ada', '/users/u_bo', '/users/u_anon',
        '/access', '/wall', '/wall?status=all', '/wall?status=hidden', '/log',
        '/subscriptions', '/analytics', '/analytics?days=90', '/readings',
      ]
      for (const path of reads) {
        const r = await w.get(path)
        assert.equal(r.status, 200, path)
        assert.ok(!r.raw.includes(SECRET), `${path} leaked private text`)
      }
      // Moderation and changes don't leak it either.
      const writes = [
        ['/wall/d2/hide', { reason: 'test' }], ['/wall/d2/restore', {}], ['/users/u_ada/tier', { tier: 'ai' }],
        ['/users/u_ada/role', { role: 'moderator' }], ['/wall/d3/remove', { confirm: true }],
      ]
      for (const [path, body] of writes) {
        const r = await w.post(path, body)
        assert.equal(r.status, 200, path)
        assert.ok(!r.raw.includes(SECRET), `${path} leaked private text`)
      }
      assert.ok(!(await w.get('/log')).raw.includes(SECRET))
    } finally { await w.close() }
  })
})

// ── make-admin script ───────────────────────────────────────

describe('make-admin script', () => {
  test('grants the admin claim by email, then moderator, then takes it away', async () => {
    const db = new FakeFirestore({ indexes: PROJECT_INDEXES })
    const adminAuth = new FakeAuth().addUser({ uid: 'first', email: 'owner@example.com' })
    const deps = { db, adminAuth, FieldValue: FakeFieldValue }

    let r = await makeStaff(deps, 'Owner@Example.com')
    assert.deepEqual(r, { uid: 'first', email: 'owner@example.com', from: 'user', to: 'admin' })
    assert.deepEqual((await adminAuth.getUser('first')).customClaims, { admin: true, role: 'admin' })
    assert.equal(db.peek('users/first').role, 'admin')
    const [entry] = (await db.collection('admin_log').get()).docs.map(d => d.data())
    assert.equal(entry.action, 'user.role')
    assert.equal(entry.actor.role, 'script')

    r = await makeStaff(deps, 'owner@example.com', 'moderator')
    assert.deepEqual((await adminAuth.getUser('first')).customClaims, { role: 'moderator' })
    r = await makeStaff(deps, 'owner@example.com', 'user')
    assert.equal((await adminAuth.getUser('first')).customClaims, undefined)

    await assert.rejects(makeStaff(deps, 'nobody@example.com'), /Sign in once/)
  })
})
